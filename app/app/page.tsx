"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { GameChart } from "@/components/GameChart";
import { StakePanel } from "@/components/StakePanel";
import { RoundHud } from "@/components/RoundHud";
import { ProofPanel } from "@/components/ProofPanel";
import { LineCard } from "@/components/LineCard";
import { RollupFeed } from "@/components/RollupFeed";
import { WildBanner } from "@/components/WildBanner";
import { base } from "@/lib/chain";
import { PixelArt } from "@/components/PixelArt";
import { Ticker } from "@/components/site/Ticker";
import { HowItWorks } from "@/components/site/HowItWorks";
import { usePlayer } from "@/components/PlayerProvider";
import { useOraclePrice } from "@/components/OracleProvider";
import { useToast } from "@/components/Toasts";
import { useRound } from "@/hooks/useRound";
import { LAMPORTS, POSITION_SPACE, STATUS, positionPda } from "@/lib/config";
import styles from "@/components/Game.module.css";

export default function Home() {
  const { mode, player, balance, funding, startGuest, refreshBalance } = usePlayer();
  const { samples } = useOraclePrice();
  const toast = useToast();
  const onError = useCallback((m: string) => toast("error", m), [toast]);
  const round = useRound(player, onError);
  const [line, setLine] = useState<number[] | null>(null);
  const [stake, setStake] = useState(0.01);
  const [rent, setRent] = useState<number | null>(null);
  const result = useRef<HTMLElement>(null);

  useEffect(() => {
    base.getMinimumBalanceForRentExemption(POSITION_SPACE).then(setRent).catch(() => {});
  }, []);

  const drawing = round.phase === "idle";
  const positionKey = player ? positionPda(player.publicKey) : null;
  const position = positionKey?.toBase58() ?? null;
  const feedOn = ["starting", "live", "revealing", "settling", "committing"].includes(round.phase);
  const idleOpen = round.exists && (round.phase === "claimed" || round.pos?.status === STATUS.idle);
  const anchor = round.startedAt ?? (round.pos?.startTs ? round.pos.startTs * 1000 : null);
  const claimSig = round.sigs.find((s) => s.label.startsWith("claim"));

  useEffect(() => {
    if (round.sigs.length && position) localStorage.setItem("linefi.lastRound", JSON.stringify({ sigs: round.sigs, position }));
  }, [round.sigs, position]);

  useEffect(() => {
    if (round.phase !== "claimed") return;
    refreshBalance();
    const t = setTimeout(() => result.current?.scrollIntoView({ behavior: "smooth", block: "center" }), 150);
    return () => clearTimeout(t);
  }, [round.phase, refreshBalance]);

  useEffect(() => {
    if (!round.closing) refreshBalance();
  }, [round.closing, refreshBalance]);

  const lock = () => {
    if (!player) return void startGuest();
    if (line) round.lock(line, Math.round(stake * LAMPORTS));
  };

  const again = () => {
    setLine(null);
    round.reset();
  };

  return (
    <main className="page" style={{ padding: 0 }}>
      <section className={`band page-hero ${styles.hero}`}>
        <div>
          <p className="eyebrow">
            <b>§ 01</b> · Play the market on Solana
          </p>
          <h1>Draw the next 60 seconds of&nbsp;SOL.</h1>
          <p className={`muted ${styles.long}`}>
            Sketch your call and stake devnet SOL. Every second is scored on chain inside a MagicBlock Ephemeral Rollup, and a
            VRF-picked Wild Second counts five times.
          </p>
          <p className={`muted ${styles.brief}`}>Each second scored on a MagicBlock rollup. One VRF second counts 5×.</p>
        </div>
        <div className="hero-art">
          <PixelArt name="chart" tone="sky" />
        </div>
      </section>

      <section className="band" aria-label="Game" style={{ paddingTop: 0 }}>
        <div className={styles.panel}>
          <div className={styles.stage}>
          <GameChart
            samples={samples}
            drawing={drawing}
            line={line}
            pos={drawing ? null : round.pos}
            anchor={anchor}
            onLine={setLine}
            onReject={(m) => toast("info", m)}
          />
          {!drawing && <WildBanner pos={round.pos} />}
          </div>
          {drawing ? (
            <StakePanel
              stake={stake}
              setStake={setStake}
              balance={balance}
              rent={rent}
              hasLine={!!line}
              connected={!!player}
              guest={mode === "guest"}
              funding={funding}
              exists={round.exists}
              closing={round.closing}
              onLock={lock}
              onClear={() => setLine(null)}
              onTopUp={startGuest}
              onClose={round.close}
            />
          ) : (
            <RoundHud
              phase={round.phase}
              pos={round.pos}
              exists={idleOpen}
              closing={round.closing}
              onClaim={round.claim}
              onAgain={again}
              onRetry={round.retry}
              onClose={round.close}
            />
          )}
          {!drawing && <RollupFeed position={positionKey} pos={round.pos} active={feedOn} />}
        </div>
      </section>

      {round.phase === "claimed" && round.pos && <LineCard ref={result} onClose={idleOpen ? round.close : undefined} closing={round.closing} card={round.card} pos={round.pos} claimSig={claimSig?.sig} />}

      <Ticker />

      <section className="section" aria-label="On-chain proof">
        <p className="eyebrow">
          <b>§ 02</b> · Proof
        </p>
        <ProofPanel sigs={round.sigs} position={round.sigs.length ? position : null} />
      </section>

      <HowItWorks />
    </main>
  );
}
