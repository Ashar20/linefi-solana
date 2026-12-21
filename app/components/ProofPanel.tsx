import { PROGRAM_ID } from "@/lib/config";
import { addrUrl, programUrl, short, txUrl } from "@/lib/explorer";
import type { SigEntry } from "@/hooks/useRound";
import styles from "./Game.module.css";

const LAYER = { base: "Solana", er: "Ephemeral Rollup" } as const;

export function ProofPanel({ sigs, position, title = "This round, on chain" }: { sigs: SigEntry[]; position: string | null; title?: string }) {
  return (
    <div>
      <div className={styles.head}>
        <h2>{title}</h2>
        <a href={programUrl()} target="_blank" rel="noreferrer" className="mono">
          program {short(PROGRAM_ID.toBase58(), 6)} ↗
        </a>
      </div>
      {sigs.length === 0 && !position ? (
        <p className={styles.empty}>Lock a line and every transaction of your round appears here, each linked to the explorer.</p>
      ) : (
        <ol className={styles.txs}>
          {sigs.map((s) => (
            <li key={s.sig} data-layer={s.layer}>
              <span className="chip">{LAYER[s.layer]}</span>
              <span className={styles.txLabel}>{s.label}</span>
              <a href={txUrl(s.sig, s.layer)} target="_blank" rel="noreferrer" className={styles.txHash}>
                {short(s.sig, 10)} ↗
              </a>
            </li>
          ))}
          {position && (
            <li data-layer="crank">
              <span className="chip">Hydra crank</span>
              <span className={styles.txLabel}>Ticks fired by a MagicBlock Hydra crank. Nobody, including you, controls the timing.</span>
              <a href={addrUrl(position, "er")} target="_blank" rel="noreferrer" className={styles.txHash}>
                position tick history ↗
              </a>
            </li>
          )}
        </ol>
      )}
    </div>
  );
}
