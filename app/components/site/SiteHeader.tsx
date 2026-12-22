"use client";
import Link from "next/link";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { usePlayer } from "../PlayerProvider";
import { useOraclePrice } from "../OracleProvider";
import { addrUrl, short } from "@/lib/explorer";
import { LAMPORTS } from "@/lib/config";
import styles from "./SiteHeader.module.css";

const WalletButton = dynamic(() => import("@solana/wallet-adapter-react-ui").then((m) => m.WalletMultiButton), { ssr: false });

const LINKS = [
  ["/", "Play", "Play"],
  ["/leaderboard", "Leaderboard", "Board"],
  ["/how-it-works", "How it works", "How"],
  ["/pitch", "Pitch", "Pitch"],
] as const;

export function Mark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <rect x="0.5" y="0.5" width="31" height="31" rx="3.5" fill="var(--mint)" stroke="var(--rule-strong)" />
      <polyline points="5,21 10,15 14,18 19,9 23,13 27,7" fill="none" stroke="var(--parchment)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
      <rect x="5" y="24" width="3" height="3" fill="var(--gilt)" />
      <rect x="10" y="24" width="3" height="3" fill="var(--gilt)" />
      <rect x="15" y="24" width="3" height="3" fill="var(--seal)" />
      <rect x="20" y="24" width="3" height="3" fill="var(--gilt)" />
    </svg>
  );
}

export function SiteHeader() {
  const { mode, player, balance, funding, startGuest, exitGuest } = usePlayer();
  const { price } = useOraclePrice();
  const path = usePathname();
  const sol = (l: number) => `${(l / LAMPORTS).toFixed(3)} SOL`;

  return (
    <header className={styles.header}>
      <div className={styles.inner}>
        <Link href="/" className={styles.mark} aria-label="LineFi home">
          <Mark />
          <span className={styles.brand}>LineFi</span>
        </Link>
        <nav aria-label="Main" className={styles.nav}>
          <ul className={styles.links}>
            {LINKS.map(([href, label, brief]) => (
              <li key={href}>
                <Link href={href} className={styles.link} aria-current={path === href ? "page" : undefined}>
                  <span className={styles.full}>{label}</span>
                  <span className={styles.brief}>{brief}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className={styles.right}>
          <span className={`chip ${styles.price}`} data-tone="info" title="SOL/USD from the MagicBlock oracle on the Ephemeral Rollup">
            <span className={`${styles.dot} blink`} />
            SOL/USD <span className="num">{price ? price.toFixed(3) : "—"}</span>
          </span>
          {mode === "guest" && player ? (
            <span className={styles.guest}>
              <a href={addrUrl(player.publicKey.toBase58())} target="_blank" rel="noreferrer">
                <span className={styles.addr}>guest {short(player.publicKey.toBase58())}</span>
              </a>
              <span>{funding ? "funding…" : balance != null ? sol(balance) : ""}</span>
              <button type="button" onClick={exitGuest} className={styles.close} aria-label="Leave guest mode">
                ×
              </button>
            </span>
          ) : (
            <button type="button" onClick={startGuest} className={styles.instant}>
              Play instantly
            </button>
          )}
          {mode === "wallet" && balance != null && <span className="chip num">{sol(balance)}</span>}
          <span className={mode === "guest" ? styles.walletGuest : undefined}>
            <WalletButton />
          </span>
        </div>
      </div>
    </header>
  );
}
