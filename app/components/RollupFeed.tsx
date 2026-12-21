"use client";
import { useEffect, useRef, useState } from "react";
import type { PublicKey } from "@solana/web3.js";
import { er, type Position } from "@/lib/chain";
import { POINTS, TICK_SLOTS } from "@/lib/config";
import { short, txUrl } from "@/lib/explorer";
import styles from "./Game.module.css";

type Kind = "tick" | "start" | "vrf" | "settle" | "other";
type Entry = { sig: string; kind: Kind; label: string; slot: number; fee: number; at: number };

const KINDS: [string, Kind][] = [
  ["Instruction: Tick", "tick"],
  ["Instruction: StartRound", "start"],
  ["Instruction: RevealWild", "vrf"],
  ["Instruction: Settle", "settle"],
];

function classify(logs: string[], slot: number, pos: Position): Omit<Entry, "sig" | "slot" | "fee" | "at"> | null {
  const kind = KINDS.find(([k]) => logs.some((l) => l.includes(k)))?.[1] ?? "other";
  if (kind === "tick") {
    const t = pos.startSlot ? 1 + Math.floor((slot - pos.startSlot) / TICK_SLOTS) : null;
    if (t != null && t >= POINTS) return null;
    return { kind, label: t && t > 0 ? `tick ${t} · second scored` : "tick · second scored" };
  }
  if (kind === "start") return { kind, label: "start_round · VRF requested · crank scheduled" };
  if (kind === "vrf") return { kind, label: pos.wild ? `VRF callback · Wild Second #${pos.wild}` : "VRF callback · Wild Second picked" };
  if (kind === "settle") return { kind, label: "settle · commit & undelegate to Solana" };
  if (!logs.some((l) => l.includes("Instruction:"))) return null;
  return { kind, label: logs.find((l) => l.includes("Instruction:"))?.replace(/^.*Instruction: /, "") ?? "rollup tx" };
}

/** Every rollup transaction that touches the position, as it lands: the crank's ticks, the VRF callback, settle. */
export function RollupFeed({ position, pos, active }: { position: PublicKey | null; pos: Position | null; active: boolean }) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const seen = useRef(new Set<string>());
  const posRef = useRef(pos);
  useEffect(() => {
    posRef.current = pos;
  });
  const round = pos?.startTs ?? 0;

  useEffect(() => {
    seen.current = new Set();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- new round, new feed
    setEntries([]);
  }, [round]);

  const positionId = position?.toBase58();
  const positionRef = useRef(position);
  useEffect(() => {
    positionRef.current = position;
  });
  useEffect(() => {
    const position = positionRef.current;
    if (!positionId || !position || !active || !round) return;
    let alive = true;
    let busy = false;
    const poll = async () => {
      if (busy) return;
      busy = true;
      try {
        const list = await er.getSignaturesForAddress(position, { limit: 60 }, "confirmed");
        const fresh = list.filter((x) => !x.err && !seen.current.has(x.signature) && (x.blockTime ?? round) >= round - 5).slice(0, 6);
        const got = await Promise.all(
          fresh.map(async (x) => {
            let tx;
            try {
              tx = await er.getTransaction(x.signature, { maxSupportedTransactionVersion: 0, commitment: "confirmed" });
            } catch {
              return null; // rate-limited or not indexed yet: retry on the next poll
            }
            if (!tx || !posRef.current) return null;
            const c = classify(tx.meta?.logMessages ?? [], x.slot, posRef.current);
            return { sig: x.signature, entry: c && { sig: x.signature, slot: x.slot, fee: tx.meta?.fee ?? 0, at: (x.blockTime ?? Date.now() / 1000) - round, ...c } };
          }),
        );
        // Only mark signatures seen once their result is kept, so a restarted poll never drops them.
        if (!alive) return;
        const add: Entry[] = [];
        for (const g of got) {
          if (!g || seen.current.has(g.sig)) continue;
          seen.current.add(g.sig);
          if (g.entry) add.push(g.entry);
        }
        if (add.length) setEntries((e) => [...e, ...add].sort((a, b) => b.slot - a.slot));
      } catch {}
      busy = false;
    };
    poll();
    const i = setInterval(poll, 1500);
    return () => {
      alive = false;
      clearInterval(i);
    };
  }, [positionId, active, round]);

  if (!round || (!active && !entries.length)) return null;
  const ticks = entries.filter((e) => e.kind === "tick").length;
  const fees = entries.reduce((s, e) => s + e.fee, 0);

  return (
    <section className={styles.feed} aria-label="Rollup feed">
      <div className={styles.feedHead}>
        <span className={styles.label}>
          <span className={`${styles.pip} ${active ? "blink" : ""}`} data-live={active || undefined} /> Rollup feed · MagicBlock ER
        </span>
        <span className={styles.label}>
          {entries.length} txs · {ticks} crank ticks · {fees ? `${fees} lamports` : "0"} fees
        </span>
      </div>
      <ol className={styles.feedList}>
        {entries.map((e) => (
          <li key={e.sig} data-kind={e.kind} className="reveal">
            <span className={styles.feedAt}>+{Math.max(0, Math.round(e.at))}s</span>
            <span className={styles.feedLabel}>{e.label}</span>
            <a href={txUrl(e.sig, "er")} target="_blank" rel="noreferrer" className={styles.feedSig}>
              ER tx {short(e.sig, 4)} ↗
            </a>
            <span className={styles.feedFee}>{e.fee ? `${e.fee} fee` : "0 fee"}</span>
          </li>
        ))}
        {!entries.length && <li className={styles.feedEmpty}>Waiting for the first rollup transaction…</li>}
      </ol>
    </section>
  );
}
