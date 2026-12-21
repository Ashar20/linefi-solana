/**
 * Animated ASCII scenes for the page heroes, each on a 56 x 19 grid as a pure function of time `t` in seconds.
 * Everything shown is something the game does: a drawn call against the market, the ledger, the proof trail.
 */
import { AMBER, BLUE, GREEN, INK, MUTED, RED, bar, blink, box, cycle, hline, put, typed, vline, type Grid } from "./ascii";

type Scene = (g: Grid, t: number) => void;

const mkt = (x: number) => Math.sin(x * 0.33) * 2.6 + Math.sin(x * 0.13 + 1) * 2.2;
const call = (x: number) => Math.sin(x * 0.25 + 0.5) * 3.2;

const tape: Scene = (g, t) => {
  box(g, 1, 0, 54, 19);
  put(g, 3, 1, "SOL/USD · next 60s");
  put(g, 40, 1, "wild #" + (17 + (Math.floor(t / 8) % 30)), AMBER);
  hline(g, 2, 2, 52);
  const c = cycle(t, 12);
  const upto = 3 + Math.floor((c / 10) * 50);
  for (let x = 3; x < 53; x++) {
    const yc = Math.round(9 - call(x));
    put(g, x, yc, "·", BLUE);
    if (x <= upto) put(g, x, Math.round(9 - mkt(x)), "*", INK);
  }
  hline(g, 2, 15, 52, "-", MUTED);
  let hits = 0, seen = 0;
  for (let x = 4; x <= Math.min(upto, 52); x += 2) {
    const real = Math.sign(mkt(x) - mkt(x - 2));
    if (real === 0) { put(g, x, 16, ".", MUTED); continue; }
    const ok = Math.sign(call(x) - call(x - 2)) === real;
    seen++; if (ok) hits++;
    put(g, x, 16, ok ? "+" : "x", ok ? GREEN : RED);
  }
  put(g, 3, 17, `hits ${hits}/${seen}`, MUTED);
  put(g, 22, 17, "[" + bar(seen ? hits / seen : 0, 14) + "]", seen && hits / seen >= 0.52 ? GREEN : RED);
};

const ledger: Scene = (g, t) => {
  box(g, 1, 0, 54, 19);
  put(g, 3, 1, "LEADERBOARD", INK);
  put(g, 38, 1, "read from chain", MUTED);
  hline(g, 2, 2, 52);
  put(g, 3, 3, "#  player        net SOL   best   games", MUTED);
  const rows: [string, number, number, number][] = [["player-a", 0.0412, 81.2, 9], ["player-b", 0.0188, 74.0, 6], ["player-c", 0.0039, 59.7, 3], ["player-d", -0.0021, 51.3, 4], ["player-e", -0.0098, 50.9, 2]];
  const shift = Math.floor(t / 2.5) % 2;
  rows.forEach(([p, net, best, games], i) => {
    const y = 5 + i * 2;
    const n = net + (i === 1 && shift ? 0.0031 : 0);
    put(g, 3, y, String(i + 1));
    put(g, 6, y, p);
    put(g, 20, y, (n >= 0 ? "+" : "") + n.toFixed(4), n >= 0 ? GREEN : RED);
    put(g, 31, y, best.toFixed(1) + "%");
    put(g, 40, y, String(games));
  });
  hline(g, 2, 15, 52);
  put(g, 3, 16, "next round" + blink(t, " >", "  "), MUTED);
  put(g, 3, 17, typed("getProgramAccounts(Position)", cycle(t, 8), 1, 14), BLUE);
};

const proof: Scene = (g, t) => {
  box(g, 1, 0, 54, 19);
  put(g, 3, 1, "round log");
  hline(g, 2, 2, 52);
  vline(g, 12, 3, 13, "|", MUTED);
  const c = cycle(t, 16);
  const steps: [string, string, number][] = [
    ["solana", "open_position + delegate", INK],
    ["rollup", "start_round · vrf · crank", BLUE],
    ["crank", "tick x59  scored on chain", MUTED],
    ["vrf", "wild second -> #42 (5x)", AMBER],
    ["rollup", "settle · commit back", BLUE],
    ["solana", "claim · mint Line Card", GREEN],
  ];
  steps.forEach(([layer, what, col], i) => {
    if (c < i * 2.2) return;
    put(g, 3, 4 + i * 2, layer, MUTED);
    put(g, 14, 4 + i * 2, typed(what, c, i * 2.2, 24), col);
  });
  hline(g, 2, 16, 52);
  put(g, 3, 17, "every step has an explorer link" + blink(t), MUTED);
};

export const SCENES = { tape, ledger, proof } satisfies Record<string, Scene>;
export type SceneName = keyof typeof SCENES;
