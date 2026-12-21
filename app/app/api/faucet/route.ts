import { Connection, Keypair, PublicKey, SystemProgram, Transaction, sendAndConfirmTransaction } from "@solana/web3.js";

const RPC = process.env.NEXT_PUBLIC_RPC || "https://rpc.magicblock.app/devnet";
const DRIP = 0.05e9;
const THRESHOLD = 0.02e9;
const LIMIT = 5;
const WINDOW = 3_600_000;
const hits = new Map<string, number[]>();

function faucetKey() {
  const raw = process.env.FAUCET_SECRET_KEY;
  if (!raw) return null;
  return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(raw)));
}

const json = (body: unknown, status = 200) => Response.json(body, { status });

export async function POST(req: Request) {
  const faucet = faucetKey();
  if (!faucet) return json({ error: "Faucet is not configured" }, 500);

  let to: PublicKey;
  try {
    const { address } = await req.json();
    to = new PublicKey(address);
  } catch {
    return json({ error: "Invalid address" }, 400);
  }

  const conn = new Connection(RPC, "confirmed");
  const balance = await conn.getBalance(to);
  if (balance >= THRESHOLD) return json({ skipped: true, balance });

  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW);
  if (recent.length >= LIMIT) return json({ error: "Faucet limit reached — try again in an hour" }, 429);
  hits.set(ip, [...recent, now]);

  try {
    const tx = new Transaction().add(SystemProgram.transfer({ fromPubkey: faucet.publicKey, toPubkey: to, lamports: DRIP }));
    const signature = await sendAndConfirmTransaction(conn, tx, [faucet], { commitment: "confirmed" });
    return json({ signature, lamports: DRIP });
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : "Faucet transfer failed" }, 502);
  }
}
