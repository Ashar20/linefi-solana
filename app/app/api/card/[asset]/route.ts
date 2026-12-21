import { fetchCard } from "@/lib/card";

const RPC = process.env.NEXT_PUBLIC_RPC || "https://rpc.magicblock.app/devnet";

export async function GET(req: Request, { params }: { params: Promise<{ asset: string }> }) {
  const { asset } = await params;
  const card = await fetchCard(RPC, asset).catch(() => null);
  if (!card) return Response.json({ error: "Line Card not found" }, { status: 404 });
  const origin = new URL(req.url).origin;
  const a = card.attrs;
  const sol = (l: string) => (Number(l) / 1e9).toFixed(4);
  return Response.json(
    {
      name: card.name.replace(/^LineFi/, "LineFi"),
      symbol: "LINEFI",
      description: `A 60-second SOL/USD call drawn on LineFi and scored second-by-second on a MagicBlock Ephemeral Rollup. Score ${(Number(a.score_bps) / 100).toFixed(1)}%, Wild Second #${a.wild_second}, paid ${sol(a.payout)} SOL on a ${sol(a.stake)} SOL stake.`,
      image: `${origin}/api/card/${asset}/image`,
      external_url: origin,
      attributes: Object.entries(a).map(([trait_type, value]) => ({ trait_type, value })),
      properties: { category: "image", files: [{ uri: `${origin}/api/card/${asset}/image`, type: "image/svg+xml" }] },
    },
    { headers: { "Cache-Control": "public, max-age=3600" } },
  );
}
