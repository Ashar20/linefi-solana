import { HOUSE_EDGE, LAMPORTS, STAKES } from "@/lib/config";
import styles from "./Game.module.css";

type Props = {
  stake: number;
  setStake: (s: number) => void;
  balance: number | null;
  hasLine: boolean;
  connected: boolean;
  onLock: () => void;
  onClear: () => void;
};

const HEADROOM = 0.015;
const MAX_X = (2 * (1 - HOUSE_EDGE)).toFixed(2);

export function StakePanel({ stake, setStake, balance, hasLine, connected, onLock, onClear }: Props) {
  const bal = balance == null ? null : balance / LAMPORTS;
  const affordable = (s: number) => bal == null || bal >= s + HEADROOM;
  return (
    <div className={styles.bar}>
      <div className={styles.group} role="group" aria-label="Stake">
        <span className={styles.label}>Stake · SOL</span>
        {STAKES.map((s) => (
          <button key={s} type="button" className={styles.stake} aria-pressed={stake === s} onClick={() => setStake(s)} disabled={!affordable(s)}>
            {s}
          </button>
        ))}
      </div>
      <div className={styles.end}>
        <span className={styles.hint}>
          Call every move = <b>{MAX_X}×</b> · break-even ≈ 52%
        </span>
        {hasLine && (
          <button type="button" className="btn-quiet" onClick={onClear}>
            Redraw
          </button>
        )}
        <button
          type="button"
          className={styles.primary}
          onClick={onLock}
          disabled={connected && (!hasLine || !affordable(stake))}
        >
          {!connected ? "Play instantly" : hasLine ? `Lock line · ${stake} SOL` : "Draw your line first"}
        </button>
      </div>
    </div>
  );
}
