import { PixelArt } from "../PixelArt";
import type { PixelSceneName } from "@/lib/pixel";

const STEPS: { n: string; title: string; body: string; tag: string; scene: PixelSceneName; tone: string }[] = [
  { n: "01", title: "Draw", body: "Sketch where SOL goes over the next minute. Only the direction of each second counts.", tag: "you", scene: "draw", tone: "sky" },
  { n: "02", title: "Lock", body: "Your 60-point line and stake lock on Solana and the position moves to the Ephemeral Rollup in the same transaction.", tag: "solana", scene: "lock", tone: "lilac" },
  { n: "03", title: "Scored every second", body: "A Hydra crank fires tick once a second. The program reads the oracle and stamps a hit or a miss.", tag: "rollup", scene: "crank", tone: "mint" },
  { n: "04", title: "Wild Second", body: "Verifiable randomness picks one second. It counts five times, so one move can swing the round.", tag: "vrf", scene: "wild", tone: "butter" },
  { n: "05", title: "Settle", body: "The rollup weights the score, fixes the payout and commits the position back to Solana.", tag: "rollup → solana", scene: "chart", tone: "peach" },
  { n: "06", title: "Claim your card", body: "Claim pays stake × 2 × hit-rate (3% house edge) and mints your Line Card NFT.", tag: "solana", scene: "card", tone: "rose" },
];

export function HowItWorks({ eyebrow = "§ 03" }: { eyebrow?: string }) {
  return (
    <section id="how" aria-labelledby="how-title" className="section">
      <p className="eyebrow">
        <b>{eyebrow}</b> · How a round runs
      </p>
      <h2 id="how-title" className="section-title">
        From a freehand line to a minted card in about two minutes.
      </h2>
      <ol className="cells cols-3" style={{ paddingLeft: 0 }}>
        {STEPS.map((s) => (
          <li key={s.n} className="cell">
            <PixelArt name={s.scene} tone={s.tone} />
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "var(--s-3)" }}>
              <span className="num">{s.n}</span>
              <span className="chip">{s.tag}</span>
            </div>
            <h3>{s.title}</h3>
            <p>{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
