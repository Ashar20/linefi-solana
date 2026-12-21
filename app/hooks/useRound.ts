"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Keypair, type PublicKey } from "@solana/web3.js";
import { DELEGATION_PROGRAM, OPEN_TIMEOUT, PROGRAM_ID, STATUS, positionPda } from "@/lib/config";
import {
  Player, Position, base, claimTx, decodePosition, er, errMsg, fetchPosition,
  openAndDelegateTx, sendBase, sendEr, settleTx, startRoundTx, abortOpenTx, refundOpenTx, closePositionTx,
} from "@/lib/chain";
import { loadBurner } from "@/lib/keys";
import type { Layer } from "@/lib/explorer";

/** 59 one-second ticks after a one-second start delay, plus a little slack. */
const ROUND_END_SECS = 62;

export type Phase =
  | "loading" | "idle" | "opening" | "delegating" | "starting" | "live"
  | "revealing" | "refunding" | "settling" | "committing" | "claimable" | "claiming" | "claimed" | "stalled";
export type SigEntry = { label: string; sig: string; layer: Layer };

async function findCrankTick(position: PublicKey, since: number) {
  try {
    const list = await er.getSignaturesForAddress(position, { limit: 20 });
    for (const x of list.filter((l) => !l.err && (l.blockTime ?? 0) >= since).slice(0, 4)) {
      const tx = await er.getTransaction(x.signature, { maxSupportedTransactionVersion: 0 });
      if (tx?.meta?.logMessages?.some((l) => l.includes("Instruction: Tick"))) return x.signature;
    }
  } catch {}
  return null;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function useRound(player: Player | null, onError: (m: string) => void) {
  const [phase, setPhase] = useState<Phase>("loading");
  const [pos, setPos] = useState<Position | null>(null);
  const [sigs, setSigs] = useState<SigEntry[]>([]);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [card, setCard] = useState<string | null>(null);
  const [exists, setExists] = useState(false);
  const [closing, setClosing] = useState(false);
  const run = useRef(0);
  const burner = useRef<Keypair | null>(null);

  const add = (label: string, sig: string, layer: Layer) => setSigs((s) => [...s, { label, sig, layer }]);
  const sigKey = (u: Player) => `linefi.round.${u.publicKey.toBase58()}`;

  useEffect(() => {
    if (player && sigs.length) localStorage.setItem(sigKey(player), JSON.stringify(sigs));
  }, [player, sigs]);

  const waitClaimable = useCallback(async (id: number, user: Player) => {
    setPhase("committing");
    for (let i = 0; i < 120 && id === run.current; i++) {
      const r = await fetchPosition(base, user.publicKey).catch(() => null);
      if (r && r.owner.equals(PROGRAM_ID) && r.pos.status === STATUS.settled) {
        setPos(r.pos);
        setPhase("claimable");
        return;
      }
      await sleep(1000);
    }
  }, []);

  const driveEr = useCallback(async (id: number, user: Player) => {
    const position = positionPda(user.publicKey);
    const b = (burner.current ??= loadBurner());
    const live = () => id === run.current;
    const refresh = async () => {
      const a = await er.getAccountInfo(position, "confirmed").catch(() => null);
      if (!a) return null;
      const p = decodePosition(a.data);
      if (live()) setPos(p);
      return p;
    };
    const sub = er.onAccountChange(position, (a) => live() && setPos(decodePosition(a.data)), { commitment: "confirmed" });
    try {
      const games = (await fetchPosition(base, user.publicKey))?.pos.games ?? 0;
      const stale = (x: Position | null) => !x || x.status === STATUS.idle || x.games < games;
      let p = await refresh();
      for (let i = 0; i < 40 && live() && stale(p); i++) {
        await sleep(500);
        p = await refresh();
      }
      if (!p || stale(p)) throw new Error("Position has not reached the Ephemeral Rollup yet");
      if (p.status === STATUS.open && (p.starter.equals(b.publicKey) || p.owner.equals(b.publicKey))) {
        setPhase("starting");
        let started = false;
        let last: unknown = null;
        for (let i = 0; i < 3 && live() && !started; i++) {
          try {
            add("start_round + VRF + Hydra crank", await sendEr(await startRoundTx(b.publicKey, position, p.openedTs), b), "er");
            started = true;
          } catch (e) {
            last = e;
            console.error("start_round failed", e);
            await sleep(1500);
            p = (await refresh()) ?? p;
            if (p.status !== STATUS.open) started = true;
          }
        }
        if (!started) onError(`Round could not start (${errMsg(last)}) · refunding your stake`);
        p = (await refresh()) ?? p;
      }
      if (p.status === STATUS.open) {
        setPhase("refunding");
        const wait = (p.openedTs + OPEN_TIMEOUT + 2) * 1000 - Date.now();
        if (wait > 0) await sleep(wait);
        if (!live()) return;
        let sig: string | null = null;
        for (let i = 0; i < 10 && live() && !sig; i++) {
          try {
            sig = await sendEr(await abortOpenTx(b.publicKey, position), b);
          } catch {
            await sleep(2000);
          }
        }
        if (!sig) throw new Error("Could not refund the unstarted round");
        add("abort_open (refund)", sig, "er");
        return await waitClaimable(id, user);
      }
      if (p.startTs) setStartedAt(p.startTs * 1000);
      if (p.status === STATUS.live) setPhase("live");
      // The round ends at its last scheduled second; settle then works even if a crank fire was skipped.
      const endAt = p.startTs + ROUND_END_SECS;
      const ended = () => Date.now() / 1000 >= endAt;
      while (live() && p.status === STATUS.live && !ended()) {
        await sleep(1000);
        p = (await refresh()) ?? p;
      }
      if (!live()) return;
      findCrankTick(position, p.startTs).then((sig) => sig && live() && add("tick (signed by Hydra crank)", sig, "er"));
      if (p.status !== STATUS.settled) {
        setPhase(p.status === STATUS.done ? "revealing" : "settling");
        for (let i = 0; i < 90 && live() && !((p.status === STATUS.done || ended()) && p.wild); i++) {
          if (Date.now() / 1000 >= p.startTs + 180) break;
          await sleep(500);
          p = (await refresh()) ?? p;
        }
        if (!live()) return;
        setPhase("settling");
        let sig: string | null = null;
        let last: unknown = null;
        for (let i = 0; i < 20 && live() && !sig; i++) {
          try {
            sig = await sendEr(await settleTx(b.publicKey, position), b);
          } catch (e) {
            last = e;
            await sleep(1500);
          }
        }
        if (!live()) return;
        if (!sig) throw last ?? new Error("Settlement is still pending");
        add("settle + commit & undelegate", sig, "er");
      }
      await waitClaimable(id, user);
    } finally {
      er.removeAccountChangeListener(sub).catch(() => {});
    }
  }, [waitClaimable, onError]);

  const refundBase = useCallback(async (id: number, user: Player, p: Position) => {
    setPhase("refunding");
    const wait = (p.openedTs + OPEN_TIMEOUT + 2) * 1000 - Date.now();
    if (wait > 0) await sleep(wait);
    if (id !== run.current) return;
    let sig: string | null = null;
    let last: unknown = null;
    for (let i = 0; i < 6 && id === run.current && !sig; i++) {
      try {
        sig = await sendBase(await refundOpenTx(user.publicKey), user);
      } catch (e) {
        last = e;
        await sleep(3000);
      }
    }
    if (!sig) throw last ?? new Error("Could not refund the unstarted round");
    add("refund_open (stake back)", sig, "base");
    const r = await fetchPosition(base, user.publicKey);
    if (r) setPos(r.pos);
    setPhase("idle");
  }, []);

  const resume = useCallback(async (user: Player) => {
    const id = ++run.current;
    setSigs([]);
    setStartedAt(null);
    setPhase("loading");
    try {
      const r = await fetchPosition(base, user.publicKey);
      if (id !== run.current) return;
      setExists(!!r);
      if (!r) return setPhase("idle"), setPos(null);
      setPos(r.pos);
      if (r.owner.equals(PROGRAM_ID) && r.pos.status === STATUS.open) return await refundBase(id, user, r.pos);
      const midRound = r.owner.equals(DELEGATION_PROGRAM) || r.pos.status === STATUS.settled;
      if (midRound) setSigs(JSON.parse(localStorage.getItem(sigKey(user)) ?? "[]"));
      if (r.owner.equals(DELEGATION_PROGRAM)) return await driveEr(id, user);
      setPhase(r.pos.status === STATUS.settled ? "claimable" : "idle");
    } catch (e) {
      if (id !== run.current) return;
      onError(errMsg(e));
      const r = await fetchPosition(base, user.publicKey).catch(() => null);
      setPhase(r?.owner.equals(DELEGATION_PROGRAM) ? "stalled" : r?.pos.status === STATUS.settled ? "claimable" : "idle");
    }
  }, [driveEr, refundBase, onError]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncs from localStorage / chain
    if (player) resume(player);
    else {
      run.current++;
      setPhase("idle");
      setPos(null);
      setExists(false);
    }
  }, [player, resume]);

  const lock = useCallback(async (line: number[], stakeLamports: number) => {
    const user = player;
    if (!user) return;
    const id = ++run.current;
    setSigs([]);
    localStorage.removeItem(sigKey(user));
    setStartedAt(Date.now());
    try {
      setPhase("opening");
      add("open_position + delegate", await sendBase(await openAndDelegateTx(user.publicKey, stakeLamports, line, (burner.current ??= loadBurner()).publicKey), user), "base");
      setExists(true);
      setPhase("delegating");
      for (let i = 0; i < 80 && id === run.current; i++) {
        const a = await er.getAccountInfo(positionPda(user.publicKey)).catch(() => null);
        if (a && decodePosition(a.data).status === STATUS.open) break;
        await sleep(500);
      }
      await driveEr(id, user);
    } catch (e) {
      if (id !== run.current) return;
      onError(errMsg(e));
      const r = await fetchPosition(base, user.publicKey).catch(() => null);
      setPhase(r?.owner.equals(DELEGATION_PROGRAM) ? "stalled" : r?.pos.status === STATUS.settled ? "claimable" : "idle");
    }
  }, [player, driveEr, onError]);

  const claim = useCallback(async () => {
    const user = player;
    if (!user) return;
    setPhase("claiming");
    try {
      const kp = Keypair.generate();
      add("claim + mint Line Card", await sendBase(await claimTx(user.publicKey, kp.publicKey), user, [kp]), "base");
      if (await base.getAccountInfo(kp.publicKey).catch(() => null)) setCard(kp.publicKey.toBase58());
      const r = await fetchPosition(base, user.publicKey);
      if (r) setPos(r.pos);
      setPhase("claimed");
    } catch (e) {
      onError(errMsg(e));
      setPhase("claimable");
    }
  }, [player, onError]);

  const close = useCallback(async () => {
    const user = player;
    if (!user) return;
    setClosing(true);
    try {
      add("close_position (rent back)", await sendBase(await closePositionTx(user.publicKey), user), "base");
      setExists(false);
    } catch (e) {
      onError(errMsg(e));
    } finally {
      setClosing(false);
    }
  }, [player, onError]);

  const retry = useCallback(() => player && resume(player), [player, resume]);
  const reset = useCallback(() => {
    setCard(null);
    setPhase("idle");
    setSigs([]);
    setStartedAt(null);
  }, []);

  return { phase, pos, sigs, startedAt, card, exists, closing, lock, claim, close, reset, retry };
}
