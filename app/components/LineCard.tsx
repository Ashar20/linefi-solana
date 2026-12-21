"use client";
import { useToast } from "./Toasts";
import { addrUrl, txUrl } from "@/lib/explorer";
import { LAMPORTS } from "@/lib/config";
import type { Position } from "@/lib/chain";
import styles from "./Game.module.css";

type Props = { card: string | null; pos: Position; claimSig?: string };

export function LineCard({ card, pos, claimSig }: Props) {
  const toast = useToast();
  const won = pos.payout > pos.stake;
  const score = (pos.scoreBps / 100).toFixed(1);
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const image = card ? `${origin}/api/card/${card}/image` : null;
  const tweet = `I drew the next 60 seconds of SOL on LineFi and called ${score}% of the moves, scored second by second on a MagicBlock Ephemeral Rollup.`;

  return (
    <section className={`${styles.result} reveal`} data-tone={won ? "mint" : pos.payout > 0 ? "butter" : "rose"} aria-live="polite">
      {card && (
        <a href={addrUrl(card)} target="_blank" rel="noreferrer" className={styles.cardLink}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/card/${card}/image`} alt="Your LineFi Line Card" className={styles.cardImg} width={800} height={1000} />
        </a>
      )}
      <div>
        <p className="eyebrow">
          <b>Round closed</b> · score {score}%
        </p>
        <h2 className={styles.resultTitle}>{won ? "You beat the market." : pos.payout > 0 ? "Most of it back." : "The market took this one."}</h2>
        <p>
          {(pos.payout / LAMPORTS).toFixed(4)} SOL paid out on Solana for a {(pos.stake / LAMPORTS).toFixed(3)} SOL stake.
          {claimSig && (
            <>
              {" "}
              <a href={txUrl(claimSig, "base")} target="_blank" rel="noreferrer">
                Claim transaction ↗
              </a>
            </>
          )}
        </p>
        {card && image && (
          <>
            <p>
              <b>Your Line Card is in your wallet.</b> A Metaplex Core NFT of your line against the market, minted by the claim.
            </p>
            <div className="button-row">
              <a className="btn btn-primary" href={addrUrl(card)} target="_blank" rel="noreferrer">
                View the asset on Solana ↗
              </a>
              <button type="button" onClick={() => navigator.clipboard.writeText(image).then(() => toast("ok", "Card link copied"))}>
                Copy card link
              </button>
              <a
                className="btn"
                href={`https://x.com/intent/post?text=${encodeURIComponent(tweet)}&url=${encodeURIComponent(image)}`}
                target="_blank"
                rel="noreferrer"
              >
                Share on X
              </a>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
