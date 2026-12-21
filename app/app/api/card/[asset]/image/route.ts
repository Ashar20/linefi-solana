import { fetchCard } from "@/lib/card";

const RPC = process.env.NEXT_PUBLIC_RPC || "https://rpc.magicblock.app/devnet";
const W = 800;
const H = 1000;

const step = (c: string) => (c === "U" ? 1 : c === "D" ? -1 : 0);
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

function path(dirs: string, x0: number, dx: number, y0: number, dy: number) {
  let y = 0;
  const pts = [`${x0},${y0}`];
  [...dirs].forEach((c, i) => {
    y += step(c);
    pts.push(`${x0 + (i + 1) * dx},${y0 - y * dy}`);
  });
  return pts;
}

export async function GET(_req: Request, { params }: { params: Promise<{ asset: string }> }) {
  const { asset } = await params;
  const card = await fetchCard(RPC, asset).catch(() => null);
  if (!card) return new Response("Line Card not found", { status: 404 });
  const a = card.attrs;
  const drawn = a.drawn ?? "";
  const market = a.market ?? "";
  const wild = Number(a.wild_second ?? 0);
  const score = (Number(a.score_bps ?? 0) / 100).toFixed(1);
  const payout = (Number(a.payout ?? 0) / 1e9).toFixed(4);
  const stake = (Number(a.stake ?? 0) / 1e9).toFixed(3);
  const open = (Number(a.open_price ?? 0) / 1e8).toFixed(3);

  const cum = (d: string) => [...d].reduce<number[]>((acc, c) => [...acc, (acc.at(-1) ?? 0) + step(c)], [0]);
  const all = [...cum(drawn), ...cum(market)];
  const span = Math.max(4, Math.max(...all) - Math.min(...all));
  const x0 = 70;
  const dx = (W - 140) / 59;
  const dy = 300 / span;
  const mid = (Math.max(...all) + Math.min(...all)) / 2;
  const y0 = 418 + mid * dy;

  const marks = [...market].map((m, i) => {
    const x = x0 + i * dx;
    if (m === "-") return `<rect x="${x + dx / 2 - 2}" y="664" width="4" height="4" fill="#8b897c"/>`;
    const hit = m !== "?" && drawn[i] === m;
    return `<rect x="${x + 1}" y="652" width="${dx - 2}" height="28" fill="${hit ? "#cfeedd" : "#f9d6e2"}" stroke="#26262b"/><rect x="${x + dx / 2 - 3}" y="663" width="6" height="6" fill="${hit ? "#2a6a4f" : "#b0402c"}"/>`;
  });
  const wx = x0 + (wild - 1) * dx;
  const mono = "'Google Sans Code', ui-monospace, Menlo, monospace";
  const sans = "'Google Sans', system-ui, -apple-system, 'Segoe UI', sans-serif";
  const dots: string[] = [];
  for (let y = 236; y < 640; y += 12) for (let x = 76; x < W - 70; x += 12) if ((x / 12 + y / 12) % 2 === 0) dots.push(`M${x} ${y}h2v2h-2z`);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<rect width="${W}" height="${H}" fill="#f7f4ec"/>
<rect x="20.5" y="20.5" width="${W - 41}" height="${H - 41}" rx="4" fill="#fffdf8" stroke="#26262b"/>
<rect x="21" y="21" width="${W - 42}" height="150" fill="#cfeedd"/>
<line x1="21" y1="171.5" x2="${W - 21}" y2="171.5" stroke="#26262b"/>
<rect x="60" y="62" width="44" height="44" rx="4" fill="#fffdf8" stroke="#26262b" stroke-width="1.5"/>
<polyline points="68,94 75,85 81,89 88,75 94,81 99,71" fill="none" stroke="#26262b" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
<text x="120" y="98" font-family="${sans}" font-size="46" fill="#26262b" letter-spacing="-1">LineFi</text>
<text x="${W - 60}" y="80" text-anchor="end" font-family="${mono}" font-size="18" letter-spacing="2" fill="#26262b">LINE CARD № ${esc(a.round ?? "?")}</text>
<text x="${W - 60}" y="108" text-anchor="end" font-family="${mono}" font-size="16" letter-spacing="1.5" fill="#66655e">SOL/USD · 60 SECONDS · OPEN ${open}</text>
<rect x="60" y="196" width="${W - 120}" height="${500}" fill="#eef5fd" stroke="#26262b"/>
<path d="${dots.join("")}" fill="#d3e6fb"/>
${wild ? `<rect x="${wx}" y="197" width="${dx}" height="498" fill="#fbf0bd"/><line x1="${wx + 0.5}" y1="197" x2="${wx + 0.5}" y2="695" stroke="#dfc35e"/><line x1="${wx + dx - 0.5}" y1="197" x2="${wx + dx - 0.5}" y2="695" stroke="#dfc35e"/><text x="${wx + dx / 2}" y="226" text-anchor="middle" font-family="${mono}" font-size="16" fill="#85610c">WILD 5×</text>` : ""}
<line x1="${x0}" y1="${y0}" x2="${W - 70}" y2="${y0}" stroke="#8b897c" stroke-dasharray="4 6"/>
<polyline points="${path(drawn, x0, dx, y0, dy).join(" ")}" fill="none" stroke="#2d5f8f" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
<polyline points="${path(market, x0, dx, y0, dy).join(" ")}" fill="none" stroke="#26262b" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/>
<line x1="60" y1="640.5" x2="${W - 60}" y2="640.5" stroke="#26262b"/>
${marks.join("")}
<rect x="60" y="722" width="18" height="4" fill="#2d5f8f"/><text x="86" y="730" font-family="${mono}" font-size="16" fill="#26262b">DRAWN</text>
<rect x="170" y="722" width="18" height="4" fill="#26262b"/><text x="196" y="730" font-family="${mono}" font-size="16" fill="#26262b">MARKET</text>
<rect x="290" y="718" width="12" height="12" fill="#cfeedd" stroke="#26262b"/><text x="310" y="730" font-family="${mono}" font-size="16" fill="#26262b">HIT</text>
<rect x="370" y="718" width="12" height="12" fill="#f9d6e2" stroke="#26262b"/><text x="390" y="730" font-family="${mono}" font-size="16" fill="#26262b">MISS</text>
<line x1="21" y1="760.5" x2="${W - 21}" y2="760.5" stroke="#26262b"/>
<line x1="${W / 2 + 0.5}" y1="760" x2="${W / 2 + 0.5}" y2="930" stroke="#26262b"/>
<line x1="21" y1="930.5" x2="${W - 21}" y2="930.5" stroke="#26262b"/>
<text x="60" y="800" font-family="${mono}" font-size="15" letter-spacing="2" fill="#66655e">WEIGHTED HIT-RATE</text>
<text x="56" y="900" font-family="${sans}" font-size="104" letter-spacing="-4" fill="${Number(a.score_bps) >= 5155 ? "#2a6a4f" : "#b0402c"}">${score}%</text>
<text x="${W / 2 + 40}" y="800" font-family="${mono}" font-size="15" letter-spacing="2" fill="#66655e">PAYOUT</text>
<text x="${W / 2 + 40}" y="866" font-family="${mono}" font-size="44" fill="#26262b">${payout} SOL</text>
<text x="${W / 2 + 40}" y="904" font-family="${mono}" font-size="17" fill="#66655e">on a ${stake} SOL stake</text>
<text x="${W / 2}" y="${H - 40}" text-anchor="middle" font-family="${mono}" font-size="13" letter-spacing="1.5" fill="#66655e">SCORED ON A MAGICBLOCK EPHEMERAL ROLLUP · MINTED ON SOLANA</text>
</svg>`;
  return new Response(svg, { headers: { "Content-Type": "image/svg+xml", "Cache-Control": "public, max-age=3600" } });
}
