import type { Position } from "@/lib/chain";
import type { Phase } from "@/hooks/useRound";
import { LAMPORTS } from "@/lib/config";
import styles from "./Game.module.css";

const STEPS: Partial<Record<Phase, string>> = {
  loading: "Reading your position…",
  opening: "Locking your line and stake on Solana…",
  delegating: "Delegating your position to the MagicBlock Ephemeral Rollup…",
  starting: "Starting the round · VRF request · scheduling the Hydra crank…",
  live: "Live · each second is scored on chain",
  revealing: "60/60 recorded · waiting for the VRF Wild Second…",
  refunding: "This round was opened from another browser · refunding your stake after the 2-minute window…",
  settling: "Settling on the rollup · committing the result back to Solana…",
  committing: "Undelegating · your position is landing on Solana…",
  claiming: "Claiming your payout and minting your Line Card…",
  stalled: "Round paused. Resume to carry on.",
};

type Props = { phase: Phase; pos: Position | null; onClaim: () => void; onAgain: () => void; onRetry: () => void };

const sol = (l: number) => (l / LAMPORTS).toFixed(4);

export function RoundHud({ phase, pos, onClaim, onAgain, onRetry }: Props) {
  const showStats = pos && pos.tick > 0 && phase !== "loading";
  const done = phase === "claimable" || phase === "claiming" || phase === "claimed";
  return (
    <div className={styles.bar}>
      {showStats && (
        <div className={styles.stats}>
          <Stat label="second" value={`${Math.min(pos.tick, 60)}/60`} />
          <Stat label="hits" value={`${pos.correct}/${pos.counted}`} tone={styles.good} />
          <Stat label="hit-rate" value={pos.counted ? `${Math.round((pos.correct / pos.counted) * 100)}%` : "—"} />
          <div className={`${styles.stat} ${styles.wild} ${pos.wild ? "reveal" : ""}`} data-on={pos.wild ? "" : undefined}>
            <span className={styles.statLabel}>VRF Wild Second</span>
            <span className={styles.statValue}>{pos.wild ? `#${pos.wild} · 5×` : <span className="blink">rolling…</span>}</span>
          </div>
        </div>
      )}
      <div className={styles.end}>
        {STEPS[phase] && !done && (
          <span className={styles.status} role="status">
            {phase !== "stalled" && <span className={`${styles.pip} blink`} />}
            {STEPS[phase]}
          </span>
        )}
        {phase === "stalled" && (
          <button type="button" className={styles.primary} onClick={onRetry}>
            Resume round
          </button>
        )}
        {done && pos && (
          <>
            <div className={styles.score}>
              <div className={styles.statLabel}>score · payout</div>
              <div className={styles.statValue}>
                <span className={pos.payout >= pos.stake ? styles.good : styles.bad}>{(pos.scoreBps / 100).toFixed(1)}%</span> · {sol(pos.payout)} SOL
              </div>
            </div>
            {phase === "claimed" ? (
              <button type="button" className={styles.primary} onClick={onAgain}>
                Draw again
              </button>
            ) : (
              <button type="button" className={styles.primary} onClick={onClaim} disabled={phase === "claiming"}>
                {phase === "claiming" ? "Claiming…" : pos.payout > 0 ? `Claim ${sol(pos.payout)} SOL` : "Close round"}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function Stat({ label, value, tone = "" }: { label: string; value: string; tone?: string }) {
  return (
    <div className={styles.stat}>
      <span className={styles.statLabel}>{label}</span>
      <span className={`${styles.statValue} ${tone}`}>{value}</span>
    </div>
  );
}
