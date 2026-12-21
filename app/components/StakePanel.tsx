import { FAUCET_BELOW, FEE_HEADROOM, HOUSE_EDGE, LAMPORTS, STAKES } from "@/lib/config";
import styles from "./Game.module.css";

type Props = {
  stake: number;
  setStake: (s: number) => void;
  balance: number | null;
  rent: number | null;
  hasLine: boolean;
  connected: boolean;
  guest: boolean;
  funding: boolean;
  exists: boolean;
  closing: boolean;
  onLock: () => void;
  onClear: () => void;
  onTopUp: () => void;
  onClose: () => void;
};

const MAX_X = (2 * (1 - HOUSE_EDGE)).toFixed(2);
const f = (n: number) => n.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");

export function StakePanel(p: Props) {
  const bal = p.balance == null ? null : p.balance / LAMPORTS;
  const rentSol = p.exists ? 0 : (p.rent ?? 0) / LAMPORTS;
  const need = (s: number) => s + rentSol + FEE_HEADROOM;
  const affordable = (s: number) => bal == null || bal >= need(s);
  const why = (s: number) =>
    affordable(s) ? `Stake ${s} SOL` : `Needs ${f(need(s))} SOL (stake + ${rentSol ? "position rent + " : ""}fees) · you have ${f(bal ?? 0)} SOL`;
  const canTopUp = bal != null && bal < FAUCET_BELOW;

  return (
    <div className={`${styles.bar} ${styles.sticky}`}>
      <div className={styles.group} role="group" aria-label="Stake">
        <span className={styles.label}>Stake · SOL</span>
        {STAKES.map((s) => (
          <button
            key={s}
            type="button"
            className={styles.stake}
            aria-pressed={p.stake === s}
            aria-disabled={!affordable(s) || undefined}
            title={why(s)}
            onClick={() => affordable(s) && p.setStake(s)}
          >
            {s}
          </button>
        ))}
      </div>
      <div className={styles.end}>
        <span
          className={styles.hint}
          title={rentSol ? "Position rent is kept in your position account and comes back when you close it with “Close position”" : undefined}
        >
          {p.connected ? (
            <>
              Cost <b>{p.stake}</b> stake{rentSol ? <> + <b>{f(rentSol)}</b> rent (back on close)</> : ""} · max <b>{MAX_X}×</b>
            </>
          ) : (
            <>
              Call every move = <b>{MAX_X}×</b> · break-even ≈ 52%
            </>
          )}
        </span>
        {p.guest && (
          <button
            type="button"
            className="btn-quiet"
            onClick={p.onTopUp}
            disabled={p.funding || !canTopUp}
            title={canTopUp ? "Send 0.05 devnet SOL to your guest wallet" : `The devnet faucet tops up wallets below ${FAUCET_BELOW} SOL`}
          >
            {p.funding ? "Topping up…" : "Top up (devnet)"}
          </button>
        )}
        {p.exists && p.connected && (
          <button type="button" className="btn-quiet" onClick={p.onClose} disabled={p.closing} title="Close your idle position account and take its rent back">
            {p.closing ? "Closing…" : "Close position · reclaim rent"}
          </button>
        )}
        {p.hasLine && (
          <button type="button" className="btn-quiet" onClick={p.onClear}>
            Redraw
          </button>
        )}
        <button type="button" className={styles.primary} onClick={p.onLock} disabled={p.connected && (!p.hasLine || !affordable(p.stake))}>
          {!p.connected ? "Play instantly" : p.hasLine ? `Lock line · ${p.stake} SOL` : "Draw your line first"}
        </button>
      </div>
    </div>
  );
}
