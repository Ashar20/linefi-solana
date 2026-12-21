"use client";
import { useEffect, useRef, useState } from "react";
import { PRICE_FEED } from "@/lib/config";
import { er, parseFeed } from "@/lib/chain";

export type Sample = { t: number; p: number };
const KEY = "linefi.samples";

/** Live SOL/USD from the MagicBlock oracle account on the Ephemeral Rollup. */
export function useOracle() {
  const samples = useRef<Sample[]>([]);
  const [price, setPrice] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    try {
      const saved: Sample[] = JSON.parse(localStorage.getItem(KEY) ?? "[]");
      const now = Date.now();
      if (!samples.current.length) samples.current = saved.filter((x) => x.t > now - 180_000 && x.t <= now && x.p > 0);
    } catch {}
    const save = setInterval(() => localStorage.setItem(KEY, JSON.stringify(samples.current.slice(-400))), 3000);
    const push = (data: Buffer) => {
      const { price: p } = parseFeed(data);
      if (!p) return;
      const now = Date.now();
      const arr = samples.current;
      arr.push({ t: now, p });
      while (arr.length && arr[0].t < now - 180_000) arr.shift();
      setPrice(p);
    };
    er.getAccountInfo(PRICE_FEED).then((a) => alive && a && push(a.data)).catch(() => {});
    const sub = er.onAccountChange(PRICE_FEED, (a) => push(a.data), { commitment: "processed" });
    const poll = setInterval(async () => {
      const last = samples.current.at(-1);
      if (last && Date.now() - last.t < 2500) return;
      const a = await er.getAccountInfo(PRICE_FEED).catch(() => null);
      if (alive && a) push(a.data);
    }, 1000);
    return () => {
      alive = false;
      clearInterval(poll);
      clearInterval(save);
      er.removeAccountChangeListener(sub).catch(() => {});
    };
  }, []);

  return { price, samples };
}
