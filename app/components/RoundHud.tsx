import { wildOutcome, type Position } from "@/lib/chain";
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
  refunding: "This round never started · refunding your stake once the 2-minute window passes…",
  settling: "Settling on the rollup · committing the result back to Solana…",
  committing: "Undelegating · your position is landing on Solana…",
  claiming: "Claiming your payout and minting your Line Card…",
  stalled: "Round paused. Resume to carry on.",
};

type Props = {
  phase: Phase;
  pos: Position | null;
  exists: boolean;
  closing: boolean;
  onClaim: () => void;
  onAgain: () => void;
  onRetry: () => void;
  onClose: () => void;
};

const WILD_WORD = (o: boolean | null | undefined) => (o ? "hit" : o === false ? "miss" : o === null ? "skipped" : null);

const sol = (l: number) => (l / LAMPORTS).toFixed(4);

export function RoundHud({ phase, pos, exists, closing, onClaim, onAgain, onRetry, onClose }: Props) {
  const showStats = pos && pos.tick > 0 && phase !== "loading";
  const done = phase === "claimable" || phase === "claiming" || phase === "claimed";
  const wild = pos ? wildOutcome(pos) : undefined;
  const raw = pos && pos.counted ? (pos.correct / pos.counted) * 100 : null;
  return (
    <div className={styles.bar}>
      {showStats && (
        <div className={styles.stats}>
          <Stat label="second" value={`${Math.min(pos.tick, 60)}/60`} />
          <Stat label="hits" value={`${pos.correct}/${pos.counted}`} tone={styles.good} />
          <Stat label="hit-rate" value={pos.counted ? `${Math.round((pos.correct / pos.counted) * 100)}%` : "—"} />
          <div className={`${styles.stat} ${styles.wild} ${pos.wild ? "reveal" : ""}`} data-on={pos.wild ? "" : undefined}>
            <span className={styles.statLabel}>VRF Wild Second</span>
            <span className={styles.statValue}>
              {pos.wild ? `#${pos.wild} · ${WILD_WORD(wild) ? `${WILD_WORD(wild)} ` : ""}5×` : <span className="blink">rolling…</span>}
            </span>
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
              <div className={styles.statLabel} title="Score counts the Wild Second five times; hit-rate counts every second once">
                {raw != null ? `${raw.toFixed(0)}% raw → ${(pos.scoreBps / 100).toFixed(1)}% with the Wild Second` : "score · payout"}
              </div>
              <div className={styles.statValue}>
                <span className={pos.payout >= pos.stake ? styles.good : styles.bad}>{(pos.scoreBps / 100).toFixed(1)}%</span> · {sol(pos.payout)} SOL
              </div>
            </div>
            {phase === "claimed" ? (
              <>
                {exists && (
                  <button type="button" className="btn-quiet" onClick={onClose} disabled={closing} title="Closes your idle position account and returns its rent">
                    {closing ? "Closing…" : "Close position · reclaim rent"}
                  </button>
                )}
                <button type="button" className={styles.primary} onClick={onAgain}>
                  Draw again
                </button>
              </>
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
