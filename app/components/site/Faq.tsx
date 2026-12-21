import styles from "./Faq.module.css";

const QA = [
  { q: "Is this real money?", a: "No. LineFi runs on Solana devnet and stakes are devnet SOL. “Play instantly” funds a guest wallet in this browser from a small faucet." },
  { q: "What exactly is scored?", a: "Direction only. For each second the program compares your line's step with the oracle's step: same direction is a hit, opposite is a miss, a flat market second is skipped and a second with no recorded price counts as a miss." },
  { q: "Who decides when a second ends?", a: "A MagicBlock Hydra crank created by start_round fires tick on the rollup about once a second, and tick rejects anyone else. Neither you nor the app can time the ticks." },
  { q: "How is the Wild Second chosen?", a: "start_round asks MagicBlock's VRF for randomness; the callback writes one second from 1 to 59, and settle weights it five times." },
  { q: "How much can I win?", a: "Payout is stake × 2 × weighted hit-rate, less a 3% house edge: a perfect call pays 1.94×, and you break even at about 52%." },
  { q: "What if a round gets stuck?", a: "Rounds resume when you come back. A round that was opened but never started can be refunded with abort_open after two minutes." },
];

export function Faq({ eyebrow = "§ 05" }: { eyebrow?: string }) {
  return (
    <section id="faq" aria-labelledby="faq-title" className="section">
      <p className="eyebrow">
        <b>{eyebrow}</b> · Questions
      </p>
      <h2 id="faq-title" className="section-title">
        Things people ask first.
      </h2>
      <div className={styles.list}>
        {QA.map((x) => (
          <details key={x.q} className={styles.item}>
            <summary>{x.q}</summary>
            <p>{x.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
