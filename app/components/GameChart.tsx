"use client";
import { useCallback, useEffect, useRef, type RefObject } from "react";
import type { Sample } from "@/hooks/useOracle";
import type { Position } from "@/lib/chain";
import { stepOutcome } from "@/lib/chain";
import { POINTS, PRICE_SCALE } from "@/lib/config";
import { resample, type Pt } from "@/lib/sample";
import styles from "./Game.module.css";

const INK = "#26262b";
const MUTED = "#66655e";
const RULE = "#e6e1d3";
const SKY = "#eef5fd";
const BLUE = "#2d5f8f";
const BUTTER = "#fbf0bd";
const GILT_LINE = "#dfc35e";
const AMBER = "#85610c";
const GILT = "#2a6a4f";
const SEAL = "#b0402c";
const WINDOW = 60_000;

type Props = {
  samples: RefObject<Sample[]>;
  drawing: boolean;
  line: number[] | null;
  pos: Position | null;
  anchor: number | null;
  onLine: (line: number[] | null) => void;
  onReject: (msg: string) => void;
};

type View = { w: number; h: number; mid: number; lo: number; hi: number };

export function GameChart({ samples, drawing, line, pos, anchor, onLine, onReject }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const props = useRef({ drawing, line, pos, anchor });
  useEffect(() => {
    props.current = { drawing, line, pos, anchor };
  });
  const stroke_ = useRef<Pt[]>([]);
  const active = useRef(false);
  const view = useRef<View>({ w: 0, h: 0, mid: 0, lo: 0, hi: 1 });
  const wildAt = useRef<{ key: string; t: number } | null>(null);

  const yOf = (p: number, v: View) => 18 + (1 - (p - v.lo) / (v.hi - v.lo)) * (v.h - 58);
  const xOfIdx = (i: number, v: View) => v.mid + (i / (POINTS - 1)) * (v.w - v.mid - 14);

  useEffect(() => {
    let raf = 0;
    const frame = () => {
      raf = requestAnimationFrame(frame);
      const c = canvas.current;
      if (!c) return;
      const dpr = window.devicePixelRatio || 1;
      const w = c.clientWidth;
      const h = c.clientHeight;
      if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
      }
      const ctx = c.getContext("2d")!;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      const { drawing: isDrawing, line: ln, pos: ps, anchor: an } = props.current;
      const live = ps && an && ps.tick > 0 ? ps : null;
      const end = an && !isDrawing ? an : Date.now();
      const hist = (samples.current ?? []).filter((s) => s.t >= end - WINDOW && s.t <= end);
      const lineP = live ? live.line.map((v) => (v - live.line[0] + live.actual[0]) / PRICE_SCALE) : ln;
      const recorded: [number, number][] = live
        ? live.actual.slice(0, live.tick).flatMap((v, i) => (v ? [[i, v / PRICE_SCALE] as [number, number]] : []))
        : [];
      const actual = recorded.map(([, p]) => p);
      const vals = [...hist.map((s) => s.p), ...(lineP ?? []), ...actual];
      const last = hist.at(-1)?.p ?? actual.at(-1) ?? 0;
      let lo = vals.length ? Math.min(...vals) : last - 1;
      let hi = vals.length ? Math.max(...vals) : last + 1;
      const minSpan = Math.max(last * 0.0012, 0.05);
      if (hi - lo < minSpan) {
        const m = (hi + lo) / 2;
        lo = m - minSpan / 2;
        hi = m + minSpan / 2;
      }
      const pad = (hi - lo) * 0.18;
      const v: View = { w, h, mid: Math.round(w * (w < 560 ? 0.3 : 0.42)), lo: lo - pad, hi: hi + pad };
      view.current = v;

      const css = getComputedStyle(c);
      const mono = `${css.getPropertyValue("--font-mono-face") || "ui-monospace"}, ui-monospace, Menlo, monospace`;
      const sans = `${css.getPropertyValue("--font-sans-face") || "system-ui"}, system-ui, sans-serif`;
      const small = `400 11px ${mono}`;
      const base = h - 34;

      ctx.fillStyle = SKY;
      ctx.fillRect(v.mid, 0, w - v.mid, base);
      ctx.font = small;
      ctx.lineWidth = 1;
      for (let k = 0; k <= 4; k++) {
        const p = v.lo + ((v.hi - v.lo) * k) / 4;
        const y = Math.round(yOf(p, v)) + 0.5;
        ctx.strokeStyle = RULE;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
        ctx.fillStyle = MUTED;
        ctx.fillText(p.toFixed(3), 8, y - 5);
      }
      ctx.strokeStyle = INK;
      ctx.beginPath();
      ctx.moveTo(0, base + 0.5);
      ctx.lineTo(w, base + 0.5);
      ctx.stroke();
      ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(v.mid + 0.5, 0);
      ctx.lineTo(v.mid + 0.5, base);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = INK;
      ctx.fillText(isDrawing ? "NOW" : "ROUND START", v.mid + 8, 16);
      ctx.fillStyle = MUTED;
      ctx.fillText("−60s", 8, h - 13);
      ctx.fillText("+60s", w - 40, 16);

      const stroke = (color: string, width: number, pts: [number, number][]) => {
        if (pts.length < 2) return;
        ctx.strokeStyle = color;
        ctx.lineWidth = width;
        ctx.lineJoin = ctx.lineCap = "round";
        ctx.beginPath();
        pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
      };

      if (isDrawing && (!hist.length || hist[0].t > end - WINDOW * 0.6)) {
        ctx.fillStyle = MUTED;
        ctx.textAlign = "center";
        ctx.fillText(hist.length ? (v.mid < 220 ? "warming up" : "warming up · history streams in") : v.mid < 220 ? "connecting…" : "connecting to the oracle…", v.mid / 2, base / 2 - 24);
        ctx.textAlign = "left";
      }

      if (hist.length > 1) {
        stroke(INK, 1.5, hist.map((s) => [((s.t - (end - WINDOW)) / WINDOW) * v.mid, yOf(s.p, v)]));
        if (isDrawing) {
          const r = Math.floor(Date.now() / 500) % 2 ? 4 : 3;
          ctx.fillStyle = INK;
          ctx.fillRect(v.mid - r, yOf(last, v) - r, r * 2, r * 2);
        }
      }

      if (live?.wild) {
        const x = xOfIdx(live.wild - 0.5, v);
        const bw = Math.max(8, xOfIdx(1, v) - xOfIdx(0, v));
        const key = `${live.startTs}-${live.wild}`;
        if (wildAt.current?.key !== key) wildAt.current = { key, t: Date.now() };
        const age = Date.now() - wildAt.current.t;
        const flash = age < 1800 && Math.floor(age / 180) % 2 === 0;
        ctx.fillStyle = flash ? GILT_LINE : BUTTER;
        ctx.fillRect(x - bw / 2, 0, bw, base);
        if (age < 1800) {
          ctx.fillStyle = AMBER;
          ctx.font = `500 13px ${mono}`;
          ctx.textAlign = "center";
          ctx.fillText(`VRF → second ${live.wild} counts 5×`, Math.min(Math.max(x, v.mid + 110), w - 110), 52);
          ctx.textAlign = "left";
        }
        ctx.strokeStyle = GILT_LINE;
        ctx.strokeRect(Math.round(x - bw / 2) + 0.5, 0.5, Math.round(bw), base - 1);
        ctx.fillStyle = AMBER;
        ctx.font = `500 12px ${mono}`;
        ctx.textAlign = "center";
        ctx.fillText("5×", x, 32);
        ctx.textAlign = "left";
        ctx.font = small;
      }

      if (isDrawing && active.current) {
        stroke(BLUE, 3, stroke_.current.map((p) => [p.x, p.y]));
      } else if (lineP) {
        stroke(BLUE, live ? 2.5 : 3, lineP.map((p, i) => [xOfIdx(i, v), yOf(p, v)]));
      } else if (isDrawing) {
        ctx.fillStyle = "#8fb5e0";
        ctx.font = `400 ${Math.max(14, Math.min(32, (w - v.mid) / 15))}px ${sans}`;
        ctx.textAlign = "center";
        ctx.fillText("draw the next 60 seconds →", v.mid + (w - v.mid) / 2, base / 2);
        ctx.textAlign = "left";
        ctx.font = small;
      }

      if (live && actual.length) {
        stroke(INK, 2.5, recorded.map(([i, p]) => [xOfIdx(i, v), yOf(p, v)]));
        const [hx, hy] = [xOfIdx(recorded.at(-1)![0], v), yOf(actual.at(-1)!, v)];
        const r = live.status === 2 && Math.floor(Date.now() / 400) % 2 ? 5 : 4;
        ctx.fillStyle = INK;
        ctx.fillRect(hx - r, hy - r, r * 2, r * 2);
        ctx.font = `500 13px ${mono}`;
        ctx.textAlign = "center";
        if (live.wild) {
          const wx = xOfIdx(live.wild - 0.5, v);
          const bw = Math.max(12, xOfIdx(1, v) - xOfIdx(0, v));
          ctx.fillStyle = BUTTER;
          ctx.fillRect(wx - bw / 2, base + 1, bw, h - base - 1);
          ctx.strokeStyle = AMBER;
          ctx.lineWidth = 1;
          ctx.strokeRect(Math.round(wx - bw / 2) + 0.5, base + 1.5, Math.round(bw) - 1, h - base - 3);
        }
        for (let t = 1; t < live.tick; t++) {
          const o = stepOutcome(live.line, live.actual, t);
          ctx.fillStyle = o === null ? MUTED : o ? GILT : SEAL;
          ctx.fillText(o === null ? "·" : o ? "✓" : "✗", xOfIdx(t - 0.5, v), h - 12);
        }
        ctx.textAlign = "left";
        ctx.font = small;
      }
    };
    frame();
    return () => cancelAnimationFrame(raf);
  }, [samples]);

  const local = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const down = useCallback((e: React.PointerEvent) => {
    if (!props.current.drawing) return;
    const p = local(e);
    try {
      canvas.current!.setPointerCapture(e.pointerId);
    } catch {}
    active.current = true;
    stroke_.current = [{ x: Math.max(p.x, view.current.mid), y: p.y }];
    onLine(null);
  }, [onLine]);

  const move = useCallback((e: React.PointerEvent) => {
    if (!active.current) return;
    const p = local(e);
    const lastPt = stroke_.current.at(-1)!;
    if (p.x > lastPt.x + 1) stroke_.current.push({ x: Math.min(p.x, view.current.w - 14), y: p.y });
  }, []);

  const up = useCallback(() => {
    if (!active.current) return;
    active.current = false;
    const pts = stroke_.current;
    const v = view.current;
    const zone = v.w - v.mid - 14;
    if (pts.length < 2 || pts.at(-1)!.x - pts[0].x < zone * 0.3) {
      stroke_.current = [];
      onReject("Draw left-to-right across the shaded zone");
      return;
    }
    const ys = resample(pts, POINTS);
    const recent = (samples.current ?? []).filter((x) => x.t > Date.now() - WINDOW).map((x) => x.p);
    const start = recent.at(-1) ?? v.lo + (v.hi - v.lo) / 2;
    const range = recent.length ? Math.max(...recent) - Math.min(...recent) : 0;
    const perPx = (Math.max(range, start * 0.0012, 0.05) * 1.36) / (v.h - 58);
    onLine(ys.map((y) => start + (ys[0] - y) * perPx));
  }, [onLine, onReject, samples]);

  return (
    <canvas
      ref={canvas}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      className={styles.canvas}
      data-drawing={drawing || undefined}
    />
  );
}
