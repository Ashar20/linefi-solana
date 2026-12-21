"use client";
import { useCallback, useEffect, useState } from "react";
import { GameChart } from "@/components/GameChart";
import { StakePanel } from "@/components/StakePanel";
import { RoundHud } from "@/components/RoundHud";
import { ProofPanel } from "@/components/ProofPanel";
import { LineCard } from "@/components/LineCard";
import { PixelArt } from "@/components/PixelArt";
import { Ticker } from "@/components/site/Ticker";
import { HowItWorks } from "@/components/site/HowItWorks";
import { usePlayer } from "@/components/PlayerProvider";
import { useOraclePrice } from "@/components/OracleProvider";
import { useToast } from "@/components/Toasts";
import { useRound } from "@/hooks/useRound";
import { LAMPORTS, positionPda } from "@/lib/config";
import styles from "@/components/Game.module.css";

export default function Home() {
  const { mode, player, balance, startGuest, refreshBalance } = usePlayer();
  const { samples } = useOraclePrice();
  const toast = useToast();
  const onError = useCallback((m: string) => toast("error", m), [toast]);
  const round = useRound(player, onError);
  const [line, setLine] = useState<number[] | null>(null);
  const [stake, setStake] = useState(0.01);

  const drawing = round.phase === "idle";
  const position = player ? positionPda(player.publicKey).toBase58() : null;
  const anchor = round.startedAt ?? (round.pos?.startTs ? round.pos.startTs * 1000 : null);
  const claimSig = round.sigs.find((s) => s.label.startsWith("claim"));

  useEffect(() => {
    if (round.sigs.length && position) localStorage.setItem("linefi.lastRound", JSON.stringify({ sigs: round.sigs, position }));
  }, [round.sigs, position]);

  useEffect(() => {
    if (round.phase === "claimed") refreshBalance();
  }, [round.phase, refreshBalance]);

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
      <section className="band page-hero" style={{ marginBottom: 0, paddingTop: "var(--s-6)", paddingBottom: "var(--s-5)" }}>
        <div>
          <p className="eyebrow">
            <b>§ 01</b> · Play the market on Solana
          </p>
          <h1>Draw the next 60 seconds of&nbsp;SOL.</h1>
          <p className="muted" style={{ fontSize: "var(--step-1)", lineHeight: 1.5 }}>
            Sketch your call, stake devnet SOL and watch the real price stream in. Every second is scored on chain inside a
            MagicBlock Ephemeral Rollup, and a VRF-picked Wild Second counts five times.
          </p>
          {mode === "guest" && balance != null && balance < 0.02 * LAMPORTS && drawing && (
            <button type="button" onClick={startGuest}>
              Top up the guest wallet
            </button>
          )}
        </div>
        <div className="hero-art">
          <PixelArt name="chart" tone="sky" />
        </div>
      </section>

      <section className="band" aria-label="Game" style={{ paddingTop: 0 }}>
        <div className={styles.panel}>
          <GameChart
            samples={samples}
            drawing={drawing}
            line={line}
            pos={drawing ? null : round.pos}
            anchor={anchor}
            onLine={setLine}
            onReject={(m) => toast("info", m)}
          />
          {drawing ? (
            <StakePanel
              stake={stake}
              setStake={setStake}
              balance={balance}
              hasLine={!!line}
              connected={!!player}
              onLock={lock}
              onClear={() => setLine(null)}
            />
          ) : (
            <RoundHud phase={round.phase} pos={round.pos} onClaim={round.claim} onAgain={again} onRetry={round.retry} />
          )}
        </div>
      </section>

      {round.phase === "claimed" && round.pos && <LineCard card={round.card} pos={round.pos} claimSig={claimSig?.sig} />}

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
