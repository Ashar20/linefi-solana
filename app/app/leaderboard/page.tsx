"use client";
import { useEffect, useState } from "react";
import bs58 from "bs58";
import idl from "@/lib/idl/linefi.json";
import { base, decodePosition, type Position } from "@/lib/chain";
import { LAMPORTS, PROGRAM_ID } from "@/lib/config";
import { addrUrl, short } from "@/lib/explorer";
import { usePlayer } from "@/components/PlayerProvider";
import { PageHero } from "@/components/PageHero";
import styles from "./leaderboard.module.css";

const DISC = bs58.encode(Uint8Array.from(idl.accounts.find((a) => a.name === "Position")!.discriminator));

export default function Leaderboard() {
  const { player } = usePlayer();
  const [rows, setRows] = useState<Position[] | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    base
      .getProgramAccounts(PROGRAM_ID, { filters: [{ memcmp: { offset: 0, bytes: DISC } }] })
      .then((accs) => {
        const list = accs
          .map((a) => {
            try {
              return decodePosition(a.account.data);
            } catch {
              return null;
            }
          })
          .filter((p): p is Position => !!p && p.games > 0)
          .sort((a, b) => b.totalPaid - b.totalStaked - (a.totalPaid - a.totalStaked) || b.bestBps - a.bestBps);
        setRows(list);
      })
      .catch((e) => setErr(e.message));
  }, []);

  return (
    <main>
      <PageHero eyebrow="§ Leaderboard · read from chain" title="Who reads the market best." tone="mint" art={<Top5 rows={rows} />}>
        <p>Every LineFi position account on Solana devnet, ranked by net SOL won and then by best round.</p>
      </PageHero>
      <div className={styles.wrap}>
        <table className={styles.table}>
          <thead>
            <tr>
              {["#", "Player", "Net SOL", "Best round", "Games", "Wins", "Staked"].map((h, i) => (
                <th key={h} className={`eyebrow ${i > 3 ? styles.extra : ""}`} style={{ margin: 0 }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="num">
            {rows?.map((p, i) => {
              const net = (p.totalPaid - p.totalStaked) / LAMPORTS;
              const me = player?.publicKey.equals(p.owner);
              return (
                <tr key={p.owner.toBase58()} style={me ? { background: "var(--butter)" } : undefined}>
                  <td>{i + 1}</td>
                  <td>
                    <a href={addrUrl(p.owner.toBase58())} target="_blank" rel="noreferrer">
                      {short(p.owner.toBase58(), 4)}
                    </a>
                    {me && <span className="chip" data-tone="held" style={{ marginLeft: "0.5rem" }}>you</span>}
                  </td>
                  <td style={{ color: net >= 0 ? "var(--gilt)" : "var(--seal)" }}>
                    {net >= 0 ? "+" : ""}
                    {net.toFixed(4)}
                  </td>
                  <td>{(p.bestBps / 100).toFixed(1)}%</td>
                  <td className={styles.extra}>{p.games}</td>
                  <td className={styles.extra}>{p.wins}</td>
                  <td className={`muted ${styles.extra}`}>{(p.totalStaked / LAMPORTS).toFixed(3)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!rows && !err && <p className="muted" style={{ padding: "var(--s-5)", margin: 0 }}>Reading positions from devnet…</p>}
        {rows?.length === 0 && <p className="muted" style={{ padding: "var(--s-5)", margin: 0 }}>No finished rounds yet. Be the first.</p>}
        {err && <p role="alert" style={{ padding: "var(--s-5)", margin: 0 }}>{err}</p>}
      </div>
    </main>
  );
}

function Top5({ rows }: { rows: Position[] | null }) {
  return (
    <div className={styles.top} aria-label="Top five on chain">
      <div className={styles.topHead}>
        <span>top 5</span>
        <span className="muted">live from devnet</span>
      </div>
      {(rows ?? []).slice(0, 5).map((p, i) => {
        const net = (p.totalPaid - p.totalStaked) / LAMPORTS;
        return (
          <div key={p.owner.toBase58()} className={styles.topRow}>
            <span className="muted">{i + 1}</span>
            <span>{short(p.owner.toBase58(), 4)}</span>
            <span style={{ color: net >= 0 ? "var(--gilt)" : "var(--seal)" }}>{(net >= 0 ? "+" : "") + net.toFixed(4)}</span>
            <span>{(p.bestBps / 100).toFixed(1)}%</span>
          </div>
        );
      })}
      {!rows && <div className={`${styles.topRow} muted`}>reading positions…</div>}
      <div className={`${styles.topFoot} muted`}>getProgramAccounts(Position)</div>
    </div>
  );
}
