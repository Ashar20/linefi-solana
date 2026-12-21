"use client";
import { useEffect, useState } from "react";
import { PageHero } from "@/components/PageHero";
import { ProofPanel } from "@/components/ProofPanel";
import { HowItWorks } from "@/components/site/HowItWorks";
import { Faq } from "@/components/site/Faq";
import type { SigEntry } from "@/hooks/useRound";
import { ER_VALIDATOR, HOUSE_PDA, HYDRA_PROGRAM, PRICE_FEED, PROGRAM_ID, VRF_QUEUE } from "@/lib/config";
import { addrUrl, short } from "@/lib/explorer";

const ACCOUNTS: [string, string, "base" | "er", string][] = [
  ["LineFi program", PROGRAM_ID.toBase58(), "base", "lilac"],
  ["House vault (PDA)", HOUSE_PDA.toBase58(), "base", "lilac"],
  ["SOL/USD oracle on the rollup", PRICE_FEED.toBase58(), "er", "sky"],
  ["Rollup VRF queue", VRF_QUEUE.toBase58(), "er", "sky"],
  ["Hydra crank program", HYDRA_PROGRAM.toBase58(), "er", "butter"],
  ["Rollup validator", ER_VALIDATOR.toBase58(), "base", "mint"],
];

export default function Proof() {
  const [last, setLast] = useState<{ sigs: SigEntry[]; position: string } | null>(null);
  useEffect(() => {
    const raw = localStorage.getItem("linefi.lastRound");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncs from localStorage
    if (raw) setLast(JSON.parse(raw));
  }, []);

  return (
    <main style={{ padding: 0 }}>
      <div style={{ padding: "var(--s-7) var(--gutter) 0" }}>
        <PageHero eyebrow="§ How it works · on-chain proof" title="Sixty trades a minute, each one on chain." scene="proof" tone="lilac">
          <p>
            Each round is 60 one-second calls scored by the program inside a MagicBlock Ephemeral Rollup, then settled back
            to Solana where your SOL lives. Every step below is a transaction you can open.
          </p>
        </PageHero>
      </div>
      <HowItWorks eyebrow="§ 01" />
      <section className="section" aria-label="Your last round">
        <p className="eyebrow">
          <b>§ 02</b> · Your last round
        </p>
        <ProofPanel sigs={last?.sigs ?? []} position={last?.position ?? null} title="The transactions, in order" />
      </section>
      <section className="section" aria-labelledby="acct-title">
        <p className="eyebrow">
          <b>§ 03</b> · Accounts
        </p>
        <h2 id="acct-title" className="section-title">
          What the game touches.
        </h2>
        <ul className="cells cols-3" style={{ paddingLeft: 0 }}>
          {ACCOUNTS.map(([label, addr, layer, tone]) => (
            <li key={label} className="cell" data-tone={tone}>
              <h3>{label}</h3>
              <a href={addrUrl(addr, layer)} target="_blank" rel="noreferrer" className="mono" style={{ overflowWrap: "anywhere" }}>
                {short(addr, 8)} ↗
              </a>
            </li>
          ))}
        </ul>
      </section>
      <Faq eyebrow="§ 04" />
    </main>
  );
}
