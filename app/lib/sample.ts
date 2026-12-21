export type Pt = { x: number; y: number };

function monotone(xs: number[], ys: number[]) {
  const n = xs.length;
  if (n === 2) return (x: number) => ys[0] + ((ys[1] - ys[0]) / (xs[1] - xs[0])) * (x - xs[0]);
  const dx: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(xs[i + 1] - xs[i]);
    m.push((ys[i + 1] - ys[i]) / dx[i]);
  }
  const t: number[] = [m[0]];
  for (let i = 1; i < n - 1; i++) t.push(m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2);
  t.push(m[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (Math.abs(m[i]) < 1e-10) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const a = t[i] / m[i];
    const b = t[i + 1] / m[i];
    const s = a * a + b * b;
    if (s > 9) {
      const tau = 3 / Math.sqrt(s);
      t[i] = tau * a * m[i];
      t[i + 1] = tau * b * m[i];
    }
  }
  return (x: number) => {
    let lo = 0;
    let hi = n - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (xs[mid] <= x) lo = mid;
      else hi = mid;
    }
    const h = dx[lo];
    const u = (x - xs[lo]) / h;
    const u2 = u * u;
    const u3 = u2 * u;
    return (
      (2 * u3 - 3 * u2 + 1) * ys[lo] +
      (u3 - 2 * u2 + u) * h * t[lo] +
      (-2 * u3 + 3 * u2) * ys[lo + 1] +
      (u3 - u2) * h * t[lo + 1]
    );
  };
}

/** Resample a left-to-right freehand stroke to `count` evenly spaced y values. */
export function resample(points: Pt[], count = 60): number[] {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const f = monotone(xs, ys);
  const x0 = xs[0];
  const x1 = xs[xs.length - 1];
  return Array.from({ length: count }, (_, i) => f(x0 + ((x1 - x0) * i) / (count - 1)));
}
