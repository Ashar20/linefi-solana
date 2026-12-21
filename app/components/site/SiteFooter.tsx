import { LogoAscii } from "./LogoAscii";
import { programUrl } from "@/lib/explorer";
import styles from "./SiteFooter.module.css";

const COLS = [
  { head: "Play", links: [["/", "Draw a round"], ["/leaderboard", "Leaderboard"], ["/how-it-works", "How it works"]] },
  { head: "On chain", links: [[programUrl(), "Program on devnet"], ["https://docs.magicblock.gg", "MagicBlock Ephemeral Rollups"], ["https://faucet.solana.com", "Devnet faucet"]] },
];

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className="dither-rule" aria-hidden="true" />
      <div className={styles.inner}>
        <div>
          <p className={styles.name}>LineFi</p>
          <p className={styles.notice}>
            LineFi runs on Solana devnet. Stakes are devnet SOL with no value; every second of every round is scored by
            the program inside a MagicBlock Ephemeral Rollup.
          </p>
        </div>
        {COLS.map((c) => (
          <nav key={c.head} aria-label={c.head} className={styles.col}>
            <h2 className={styles.head}>{c.head}</h2>
            {c.links.map(([href, label]) => (
              <a key={href} href={href} {...(href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>
                {label}
              </a>
            ))}
          </nav>
        ))}
      </div>
      <div className={styles.mark}>
        <LogoAscii />
      </div>
      <div className={styles.legal}>
        <span>LineFi · devnet build</span>
        <span>Draw the line. The chain keeps score.</span>
      </div>
    </footer>
  );
}
