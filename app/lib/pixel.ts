/**
 * Small animated pixel-art scenes on a 64 x 40 canvas, scaled up without smoothing. Each scene is a pure function of
 * time `t` in seconds: boxes, lines and Bayer-dithered fills only, flat pastel colours, no gradients. Chart motifs.
 */
import { threshold } from "./dither";

export const PW = 64;
export const PH = 40;

const C = {
  ink: "#26262b", paper: "#fffdf8", gray: "#c9c5b6", grayD: "#8b8a96",
  gold: "#dfc35e", goldL: "#fbf0bd", mint: "#b9e3cb", mintD: "#2a6a4f", sky: "#d3e6fb", skyD: "#2d5f8f",
  lilac: "#e2d9f8", lilacD: "#a99be0", rose: "#f9d6e2", roseD: "#b0402c", peach: "#ffdcc9", peachD: "#eba583",
} as const;

type P = CanvasRenderingContext2D;
export type PixelScene = (c: P, t: number) => void;

const px = (c: P, x: number, y: number, col: string) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), 1, 1); };
const rect = (c: P, x: number, y: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const frame = (c: P, x: number, y: number, w: number, h: number, fill: string, line: string = C.ink) => { rect(c, x, y, w, h, line); rect(c, x + 1, y + 1, w - 2, h - 2, fill); };

function seg(c: P, x0: number, y0: number, x1: number, y1: number, col: string) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    px(c, x0, y0, col);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

function poly(c: P, pts: [number, number][], frac: number, col: string) {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
  let left = frac * total;
  for (let i = 1; i < pts.length && left > 0; i++) {
    const [x0, y0] = pts[i - 1]!, [x1, y1] = pts[i]!;
    const len = Math.hypot(x1 - x0, y1 - y0) || 1;
    const k = Math.min(1, left / len);
    seg(c, x0, y0, x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, col);
    left -= len;
  }
}

function dither(c: P, x: number, y: number, w: number, h: number, a: string, b: string, level: number) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(c, x + i, y + j, level > threshold(x + i, y + j) ? b : a);
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const cyc = (t: number, len: number) => (((t % len) + len) % len) / len;
const market = (x: number, s = 0) => 20 + Math.sin(x * 0.31 + s) * 5 + Math.sin(x * 0.11 + s * 0.5) * 4;
const drawn = (x: number) => 20 + Math.sin(x * 0.27 + 0.4) * 6;

/** The whole game: a market line runs in from the left, a hand-drawn call waits on the right, ticks score each step. */
const chart: PixelScene = (c, t) => {
  const u = cyc(t, 9);
  frame(c, 1, 1, 62, 38, C.paper);
  dither(c, 32, 2, 30, 36, C.paper, C.sky, 0.18);
  for (let y = 8; y < 36; y += 7) for (let x = 2; x < 62; x += 2) px(c, x, y, C.gray);
  for (let y = 2; y < 38; y += 2) px(c, 32, y, C.grayD);
  const past: [number, number][] = [];
  for (let x = 2; x <= 32; x++) past.push([x, market(x - 30, 1.3)]);
  poly(c, past, 1, C.ink);
  const line: [number, number][] = [];
  for (let x = 32; x <= 61; x++) line.push([x, drawn(x)]);
  poly(c, line, clamp01(u / 0.3), C.skyD);
  const run = clamp01((u - 0.35) / 0.55);
  const live: [number, number][] = [];
  const end = 32 + Math.round(run * 29);
  for (let x = 32; x <= end; x++) live.push([x, market(x - 30, 1.3)]);
  if (u > 0.35) poly(c, live, 1, C.ink);
  for (let x = 34; x <= end; x += 3) {
    const hit = Math.sign(market(x - 30, 1.3) - market(x - 33, 1.3)) === Math.sign(drawn(x) - drawn(x - 3));
    rect(c, x - 1, 35, 2, 2, hit ? C.mintD : C.roseD);
  }
  if (u > 0.5) { rect(c, 46, 2, 3, 32, C.goldL); px(c, 47, 4, C.gold); }
  if (u > 0.35 && u < 0.92) rect(c, end - 1, market(end - 30, 1.3) - 1, 3, 3, C.ink);
};

/** Draw: a pen sketches the next minute on paper. */
const draw: PixelScene = (c, t) => {
  const u = cyc(t, 5);
  frame(c, 6, 5, 52, 30, C.paper);
  for (let y = 12; y < 34; y += 6) rect(c, 8, y, 48, 1, C.gray);
  const pts: [number, number][] = [];
  for (let x = 10; x <= 54; x++) pts.push([x, drawn(x * 1.3)]);
  const k = clamp01(u / 0.7);
  poly(c, pts, k, C.skyD);
  const head = pts[Math.min(pts.length - 1, Math.floor(k * (pts.length - 1)))]!;
  seg(c, head[0], head[1], head[0] + 5, head[1] - 8, C.ink);
  rect(c, head[0] + 5, head[1] - 10, 2, 3, C.peachD);
};

/** Lock: the line and a coin go into a locked vault on Solana, then hop to the rollup. */
const lock: PixelScene = (c, t) => {
  const u = cyc(t, 5);
  frame(c, 6, 10, 22, 22, C.lilac);
  rect(c, 12, 4, 1, 7, C.ink); rect(c, 21, 4, 1, 7, C.ink); rect(c, 12, 4, 10, 1, C.ink);
  frame(c, 14, 17, 6, 7, C.gold);
  const v = clamp01(u / 0.4);
  const cx = 50 - v * 30, cy = 8 + Math.sin(v * Math.PI) * -4 + v * 10;
  if (u < 0.45) { rect(c, cx - 2, cy - 2, 5, 5, C.ink); rect(c, cx - 1, cy - 1, 3, 3, C.gold); }
  frame(c, 38, 24, 22, 10, C.mint);
  poly(c, [[40, 30], [44, 27], [48, 31], [53, 26], [58, 28]], 1, C.skyD);
  if (u > 0.55) for (let i = 0; i < Math.round(clamp01((u - 0.55) / 0.3) * 8); i++) px(c, 29 + i, 28, C.grayD);
};

/** Crank: a clock ticks once a second and stamps a hit or a miss for each move. */
const crank: PixelScene = (c, t) => {
  frame(c, 4, 6, 24, 24, C.paper);
  const a = (Math.floor(t) % 12) * (Math.PI / 6) - Math.PI / 2;
  seg(c, 16, 18, 16 + Math.cos(a) * 9, 18 + Math.sin(a) * 9, C.ink);
  rect(c, 15, 17, 3, 3, C.ink);
  for (let k = 0; k < 12; k++) px(c, 16 + Math.cos((k * Math.PI) / 6) * 11, 18 + Math.sin((k * Math.PI) / 6) * 11, C.grayD);
  const n = Math.floor(t * 2) % 10;
  for (let i = 0; i < 10; i++) {
    const hit = [1, 1, 0, 1, 0, 1, 1, 1, 0, 1][i];
    frame(c, 33 + (i % 5) * 6, 10 + Math.floor(i / 5) * 9, 5, 7, i <= n ? (hit ? C.mint : C.rose) : C.paper);
  }
  rect(c, 33, 31, 29, 1, C.ink);
};

/** Wild Second: verifiable randomness lands on one second and weights it five times. */
const wild: PixelScene = (c, t) => {
  const u = cyc(t, 5);
  for (let i = 0; i < 12; i++) frame(c, 3 + i * 5, 26, 4, 8, C.paper);
  const pick = u < 0.5 ? Math.floor(t * 12) % 12 : 7;
  frame(c, 3 + pick * 5, 26, 4, 8, u < 0.5 ? C.lilac : C.goldL);
  frame(c, 24, 4, 16, 16, C.paper);
  const face = u < 0.5 ? Math.floor(t * 10) % 6 : 4;
  const pips = [[[31, 11]], [[27, 7], [35, 15]], [[27, 7], [31, 11], [35, 15]], [[27, 7], [35, 7], [27, 15], [35, 15]], [[27, 7], [35, 7], [31, 11], [27, 15], [35, 15]], [[27, 7], [35, 7], [27, 11], [35, 11], [27, 15], [35, 15]]][face]!;
  pips.forEach(([x, y]) => rect(c, x, y, 2, 2, C.ink));
  if (u >= 0.5) { dither(c, 3 + pick * 5 - 1, 22, 6, 3, C.paper, C.gold, 0.5); rect(c, 40, 10, 6, 1, C.gold); }
};

/** Claim: the payout lands and a Line Card prints out of the slot. */
const card: PixelScene = (c, t) => {
  const u = cyc(t, 6);
  frame(c, 8, 4, 48, 8, C.lilac);
  rect(c, 14, 8, 36, 2, C.ink);
  const out = clamp01(u / 0.5) * 22;
  frame(c, 18, 9, 28, Math.max(3, out + 2), C.paper);
  if (out > 8) {
    poly(c, [[21, 20], [25, 16], [29, 19], [33, 14], [37, 18], [42, 15]], clamp01((u - 0.3) / 0.3), C.skyD);
    poly(c, [[21, 22], [25, 19], [29, 21], [33, 17], [37, 22], [42, 19]], clamp01((u - 0.35) / 0.3), C.ink);
  }
  if (out > 18) for (let i = 0; i < 6; i++) rect(c, 21 + i * 4, 27, 3, 2, i % 3 === 2 ? C.roseD : C.mintD);
  if (u > 0.6) { rect(c, 50, 30, 6, 6, C.ink); rect(c, 51, 31, 4, 4, C.gold); }
};

export const PIXEL_SCENES = { chart, draw, lock, crank, wild, card } satisfies Record<string, PixelScene>;
export type PixelSceneName = keyof typeof PIXEL_SCENES;
