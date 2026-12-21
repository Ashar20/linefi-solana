const ITEMS = [
  "LineFi · draw the next 60 seconds",
  "SOL/USD from the MagicBlock oracle",
  "Scored on an Ephemeral Rollup",
  "Ticks fired by a Hydra crank",
  "VRF Wild Second counts 5×",
  "Every claim mints a Line Card",
  "Solana devnet",
];

export function Ticker() {
  const half = ITEMS.map((t) => <span key={t}>{t} ·</span>);
  return (
    <div className="ticker" aria-hidden="true">
      <div className="ticker-track">
        {half}
        {half}
      </div>
    </div>
  );
}
