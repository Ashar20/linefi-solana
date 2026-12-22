"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { PixelArt } from "@/components/PixelArt";
import { HOUSE_PDA, PROGRAM_ID } from "@/lib/config";
import { addrUrl, short } from "@/lib/explorer";
import s from "./pitch.module.css";

const REPO = "https://github.com/Ashar20/linefi-solana";
const VERIFY = `${REPO}#verify-in-6-calls-agent-or-human-judge`;
const CARD = "2zHHhMpc69pmA9uuRWfxzULsLoNqz2YnzJAT6cUygyZF";
const VIDEO = "https://youtu.be/auD9Ab2b6wo";

function embedUrl(u: string): string {
  const yt = u.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([\w-]{11})/);
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}?rel=0`;
  const loom = u.match(/loom\.com\/(?:share|embed)\/([\w-]+)/);
  if (loom) return `https://www.loom.com/embed/${loom[1]}`;
  return u;
}

type Slide = { id: string; nav: string; tone: string; body: ReactNode };

const Eyebrow = ({ n, children }: { n: string; children: ReactNode }) => (
  <p className={s.eyebrow}>
    {n} · {children}
  </p>
);

const SLIDES: Slide[] = [
  {
    id: "title",
    nav: "Title",
    tone: "baize",
    body: (
      <div className={s.split}>
        <div>
          <p className={s.eyebrow}>Solana Blitz v11 · Play the Market</p>
          <h1 className={s.mega}>LineFi</h1>
          <p className={s.lede}>
            Draw the next 60 seconds of SOL. Every second is scored <b>on chain</b>, one VRF-picked Wild Second counts
            five times, and every claim mints your call as an NFT.
          </p>
          <ul className={s.chips}>
            <li data-tone="sky">MagicBlock Ephemeral Rollup</li>
            <li data-tone="butter">Hydra crank</li>
            <li data-tone="lilac">MagicBlock VRF</li>
            <li data-tone="mint">Metaplex Core</li>
            <li data-tone="peach">Solana devnet</li>
          </ul>
          <div className={s.cta}>
            <a href={VIDEO} target="_blank" rel="noreferrer" className={s.primary}>
              ▶ Watch the 3-min demo
            </a>
          </div>
        </div>
        <div className={s.art}>
          <PixelArt name="draw" tone="sky" />
        </div>
      </div>
    ),
  },
  {
    id: "demo",
    nav: "Demo video",
    tone: "sky",
    body: (
      <>
        <p className={s.eyebrow}>Pitch &amp; demo · 3 min</p>
        <div className={s.video}>
          <iframe
            src={embedUrl(VIDEO)}
            title="LineFi pitch and demo"
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        </div>
        <p className={s.foot}>
          <a href={VIDEO} target="_blank" rel="noreferrer">Open the video ↗</a>
        </p>
      </>
    ),
  },
  {
    id: "problem",
    nav: "The problem",
    tone: "rose",
    body: (
      <>
        <Eyebrow n="01">The problem</Eyebrow>
        <h2 className={s.big}>People can call the market. The tools won&rsquo;t let them say it.</h2>
        <div className={s.grid3}>
          <article className={s.card}>
            <h3>Perps are for quant desks</h3>
            <p>Order books, leverage, funding, liquidation math. The signal is clear; the execution is not.</p>
          </article>
          <article className={s.card}>
            <h3>Prediction markets are binary</h3>
            <p>Up or down, yes or no. Simple, but a coin flip with a spread. Nobody trades in coin flips.</p>
          </article>
          <article className={s.card}>
            <h3>Traders think in shapes</h3>
            <p>&ldquo;Dip, then rip.&rdquo; &ldquo;Chop, then break out.&rdquo; Nothing on chain lets you stake on the shape of a move.</p>
          </article>
        </div>
      </>
    ),
  },
  {
    id: "hard",
    nav: "Why it was hard",
    tone: "peach",
    body: (
      <>
        <Eyebrow n="02">Why nobody built it</Eyebrow>
        <h2 className={s.big}>
          60 seconds <span className={s.muted}>=</span> 60 transactions.
        </h2>
        <p className={s.lede}>
          Scoring a call second by second, honestly, means a write every second for every player. On a base layer
          that&rsquo;s sixty fees a minute, and somebody&rsquo;s server deciding when each second ends.
        </p>
        <div className={s.grid3}>
          <Stat k="60" v="writes per player per minute" />
          <Stat k="60×" v="the fees of a single bet" />
          <Stat k="1" v="trusted server deciding when each second ends" />
        </div>
      </>
    ),
  },
  {
    id: "now",
    nav: "Why MagicBlock",
    tone: "sky",
    body: (
      <>
        <Eyebrow n="03">Why now</Eyebrow>
        <h2 className={s.big}>MagicBlock makes every second a real transaction.</h2>
        <div className={s.grid3}>
          <article className={s.card} data-tone="sky">
            <h3>Ephemeral Rollup</h3>
            <p>The position is delegated to the rollup for one minute. Writes there are free and land every slot.</p>
          </article>
          <article className={s.card} data-tone="butter">
            <h3>Hydra crank</h3>
            <p>An on-chain scheduler fires the tick every 100 slots. Nobody, not even us, can skip or time a second.</p>
          </article>
          <article className={s.card} data-tone="lilac">
            <h3>VRF</h3>
            <p>Verifiable randomness picks the Wild Second after you lock, so nobody can draw around it.</p>
          </article>
        </div>
        <p className={s.foot}>Solana holds the money and the result: stake, house vault, payout and the Line Card all live on the base layer.</p>
      </>
    ),
  },
  {
    id: "product",
    nav: "Product",
    tone: "mint",
    body: (
      <>
        <Eyebrow n="04">The product</Eyebrow>
        <h2 className={s.big}>Draw. Lock. Watch. Claim.</h2>
        <div className={s.grid4}>
          <Step n="1" title="Draw" art="draw" tone="sky">Sketch where SOL goes for the next 60 seconds on the live chart.</Step>
          <Step n="2" title="Lock" art="lock" tone="lilac">Pick a stake from 0.005 SOL. One transaction locks the line and hands it to the rollup.</Step>
          <Step n="3" title="Watch" art="crank" tone="butter">Every second is scored live against MagicBlock&rsquo;s SOL oracle. ✓ or ✗, on chain.</Step>
          <Step n="4" title="Claim" art="card" tone="mint">Get paid from the house and mint a Line Card: your line against the real market.</Step>
        </div>
      </>
    ),
  },
  {
    id: "scoring",
    nav: "Scoring",
    tone: "butter",
    body: (
      <div className={s.split}>
        <div>
          <Eyebrow n="05">Scoring</Eyebrow>
          <h2 className={s.big}>Call the direction of every second.</h2>
          <ul className={s.list}>
            <li>
              <b>Hit</b> when your line and the price move the same way in that second. Flat seconds are skipped, never
              held against you.
            </li>
            <li>
              <b>Wild Second</b>: one second picked by VRF counts <b>5×</b>. It flashes when it lands.
            </li>
            <li>
              <b>Payout</b> = stake × 2 × weighted hit-rate × 0.97. Over 51.5% wins; a perfect call pays <b>1.94×</b>. A
              market that never moved returns your stake.
            </li>
            <li>
              <b>House vault</b> on chain reserves every open round&rsquo;s maximum payout, so a claim can always be paid.
            </li>
          </ul>
        </div>
        <div className={s.art}>
          <PixelArt name="wild" tone="butter" />
        </div>
      </div>
    ),
  },
  {
    id: "arch",
    nav: "Architecture",
    tone: "lilac",
    body: (
      <>
        <Eyebrow n="06">Architecture</Eyebrow>
        <h2 className={s.big}>One minute on the rollup, money on Solana.</h2>
        <ol className={s.flow}>
          <Flow layer="Solana" tone="mint" title="open_position + delegate">Stake into the house vault; the position PDA is delegated to the MagicBlock validator.</Flow>
          <Flow layer="Rollup" tone="sky" title="start_round">Requests VRF and schedules 59 Hydra crank ticks, one per 100 slots.</Flow>
          <Flow layer="Rollup" tone="butter" title="tick × 59">Reads the SOL/USD oracle and scores that second against your line. Zero fees.</Flow>
          <Flow layer="Rollup" tone="lilac" title="VRF callback">Writes the Wild Second into the position.</Flow>
          <Flow layer="Rollup → Solana" tone="peach" title="settle">Computes the score and commits + undelegates the position back to Solana.</Flow>
          <Flow layer="Solana" tone="mint" title="claim">Pays from the house vault and mints the Line Card (Metaplex Core).</Flow>
        </ol>
      </>
    ),
  },
  {
    id: "proof",
    nav: "Proof",
    tone: "sky",
    body: (
      <>
        <Eyebrow n="07">On-chain proof</Eyebrow>
        <h2 className={s.big}>One round, every step a transaction.</h2>
        <div className={s.grid4}>
          <Stat k="66" v="rollup transactions in one round" />
          <Stat k="59" v="crank ticks, one per second" />
          <Stat k="0" v="fees paid on the rollup" />
          <Stat k="6" v="RPC calls to verify it yourself" />
        </div>
        <ul className={s.links}>
          <li>
            Program <a href={addrUrl(PROGRAM_ID.toBase58())} target="_blank" rel="noreferrer">{short(PROGRAM_ID.toBase58())} ↗</a>
          </li>
          <li>
            House vault <a href={addrUrl(HOUSE_PDA.toBase58())} target="_blank" rel="noreferrer">{short(HOUSE_PDA.toBase58())} ↗</a>
          </li>
          <li>
            A minted Line Card <a href={addrUrl(CARD)} target="_blank" rel="noreferrer">{short(CARD)} ↗</a>
          </li>
          <li>
            <a href={VERIFY} target="_blank" rel="noreferrer">Verify a round in 6 calls ↗</a>
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "fair",
    nav: "Fair by construction",
    tone: "mint",
    body: (
      <>
        <Eyebrow n="08">Fair by construction</Eyebrow>
        <h2 className={s.big}>The program refuses to be gamed.</h2>
        <div className={s.grid3}>
          <Guard title="Time is the slot">Each tick works out its second from the slot. Late or repeated ticks change nothing.</Guard>
          <Guard title="Only MagicBlock's validator">A round delegated anywhere else is rejected.</Guard>
          <Guard title="Only the crank ticks">A stranger calling tick or start is refused on chain.</Guard>
          <Guard title="Payout is capped">No claim can pay more than a perfect round.</Guard>
          <Guard title="Stake is never stuck">A round that never starts refunds in full after two minutes.</Guard>
          <Guard title="The house can't rug">Withdrawals stop at what open rounds could still win.</Guard>
        </div>
        <p className={s.foot}>Each guard is checked on devnet by a script in the repo, with its transactions saved as evidence.</p>
      </>
    ),
  },
  {
    id: "entfi",
    nav: "Play the Market",
    tone: "peach",
    body: (
      <div className={s.split}>
        <div>
          <Eyebrow n="09">Play the Market</Eyebrow>
          <h2 className={s.big}>Entertainment finance you can hold.</h2>
          <ul className={s.list}>
            <li>
              <b>A game</b>: one minute, a live chart, a Wild Second that flashes, a leaderboard.
            </li>
            <li>
              <b>Real money</b>: SOL staked into an on-chain house, paid out by the program.
            </li>
            <li>
              <b>Real ownership</b>: every claim mints a Line Card NFT, your drawn line against the market, in your wallet.
            </li>
            <li>
              <b>No setup</b>: play instantly as a guest with a funded burner, or connect a wallet.
            </li>
          </ul>
        </div>
        <div className={s.art}>
          <PixelArt name="card" tone="peach" />
        </div>
      </div>
    ),
  },
  {
    id: "next",
    nav: "Roadmap",
    tone: "lilac",
    body: (
      <>
        <Eyebrow n="10">What&rsquo;s next</Eyebrow>
        <h2 className={s.big}>From one minute to a league.</h2>
        <div className={s.grid4}>
          <article className={s.card} data-tone="butter">
            <h3>Tournaments</h3>
            <p>Prize pools for the best lines of the day.</p>
          </article>
          <article className={s.card} data-tone="sky">
            <h3>More pairs</h3>
            <p>BTC, ETH and more alongside SOL.</p>
          </article>
          <article className={s.card} data-tone="mint">
            <h3>Share your line</h3>
            <p>Post a Line Card, challenge friends to beat it.</p>
          </article>
          <article className={s.card} data-tone="peach">
            <h3>Mobile drawing</h3>
            <p>A thumb-first drawing canvas.</p>
          </article>
        </div>
      </>
    ),
  },
  {
    id: "team",
    nav: "Team",
    tone: "baize",
    body: (
      <>
        <Eyebrow n="11">Team</Eyebrow>
        <h2 className={s.big}>Built by two.</h2>
        <div className={s.grid3}>
          <Person name="Fabian Ferno" role="Full-stack Web3">Smart contract architecture</Person>
          <Person name="Silas Ashar" role="Frontend & product">Drawing interface, trading UX</Person>
        </div>
      </>
    ),
  },
  {
    id: "play",
    nav: "Play",
    tone: "mint",
    body: (
      <div className={s.split}>
        <div>
          <p className={s.eyebrow}>LineFi</p>
          <h2 className={s.mega2}>Play the market, one second at a time.</h2>
          <div className={s.cta}>
            <Link href="/" className={s.primary}>
              Draw your first line →
            </Link>
            <a href={VIDEO} target="_blank" rel="noreferrer" className={s.secondary}>
              ▶ Demo video
            </a>
            <a href={REPO} target="_blank" rel="noreferrer" className={s.secondary}>
              GitHub ↗
            </a>
          </div>
          <p className={s.foot}>linefi-solana.vercel.app · no wallet needed to try</p>
        </div>
        <div className={s.art}>
          <PixelArt name="chart" tone="mint" />
        </div>
      </div>
    ),
  },
];

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div className={s.stat}>
      <span className={s.statK}>{k}</span>
      <span className={s.statV}>{v}</span>
    </div>
  );
}

function Step({ n, title, art, tone, children }: { n: string; title: string; art: "draw" | "lock" | "crank" | "card"; tone: string; children: ReactNode }) {
  return (
    <article className={s.card} data-tone={tone}>
      <div className={s.stepArt}>
        <PixelArt name={art} tone={tone} />
      </div>
      <h3>
        <span className={s.n}>{n}</span> {title}
      </h3>
      <p>{children}</p>
    </article>
  );
}

function Flow({ layer, tone, title, children }: { layer: string; tone: string; title: string; children: ReactNode }) {
  return (
    <li className={s.flowItem} data-tone={tone}>
      <span className={s.layer}>{layer}</span>
      <code>{title}</code>
      <span>{children}</span>
    </li>
  );
}

function Guard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <article className={s.card}>
      <h3>✓ {title}</h3>
      <p>{children}</p>
    </article>
  );
}

function Person({ name, role, children }: { name: string; role: string; children: ReactNode }) {
  return (
    <article className={s.card}>
      <h3>{name}</h3>
      <p className={s.role}>{role}</p>
      <p>{children}</p>
    </article>
  );
}

export default function Pitch() {
  const deck = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);

  const go = useCallback((i: number) => {
    const el = deck.current?.children[Math.max(0, Math.min(SLIDES.length - 1, i))] as HTMLElement | undefined;
    el?.scrollIntoView({ behavior: "smooth" });
  }, []);

  useEffect(() => {
    const root = deck.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (es) => es.forEach((e) => e.isIntersecting && setAt(Number((e.target as HTMLElement).dataset.i))),
      { root, threshold: 0.55 },
    );
    [...root.children].forEach((c) => io.observe(c));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if ([" ", "ArrowDown", "ArrowRight", "PageDown", "j"].includes(e.key)) { e.preventDefault(); go(at + (e.shiftKey && e.key === " " ? -1 : 1)); }
      else if (["ArrowUp", "ArrowLeft", "PageUp", "k"].includes(e.key)) { e.preventDefault(); go(at - 1); }
      else if (e.key === "Home") { e.preventDefault(); go(0); }
      else if (e.key === "End") { e.preventDefault(); go(SLIDES.length - 1); }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [at, go]);

  return (
    <div className={s.shell}>
      <header className={s.bar}>
        <Link href="/" className={s.home}>
          LineFi
        </Link>
        <span className={s.barRight}>
          <button type="button" className={s.pdf} onClick={() => print()}>
            Save as PDF
          </button>
          <Link href="/" className={s.pdf}>
            Play →
          </Link>
        </span>
      </header>
      <div className={s.deck} ref={deck}>
        {SLIDES.map((sl, i) => (
          <section key={sl.id} id={sl.id} data-i={i} data-tone={sl.tone} className={s.slide} aria-label={sl.nav}>
            <div className={s.inner}>{sl.body}</div>
          </section>
        ))}
      </div>
      <nav className={s.dots} aria-label="Slides">
        {SLIDES.map((sl, i) => (
          <button key={sl.id} type="button" aria-label={sl.nav} aria-current={i === at || undefined} onClick={() => go(i)} title={sl.nav} />
        ))}
      </nav>
      <footer className={s.hint}>
        <span>
          <kbd>Space</kbd> or scroll
        </span>
        <span className={s.count}>
          {String(at + 1).padStart(2, "0")} / {String(SLIDES.length).padStart(2, "0")}
        </span>
      </footer>
    </div>
  );
}
