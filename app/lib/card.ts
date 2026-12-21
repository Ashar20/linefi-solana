import { Connection, PublicKey } from "@solana/web3.js";

export type Card = { owner: string; name: string; attrs: Record<string, string> };

const MPL_CORE = "CoREENxT6tW1HoK8ypY1SxRMZTcVPm7R94rH4PZNhX7d";

/** Minimal Metaplex Core AssetV1 + Attributes plugin decoder. */
export function parseCoreAsset(data: Buffer): Card {
  let o = 1;
  const owner = new PublicKey(data.subarray(o, o + 32)).toBase58();
  o += 32;
  const uaTag = data[o++];
  if (uaTag !== 0) o += 32;
  const str = () => {
    const n = data.readUInt32LE(o);
    const s = data.subarray(o + 4, o + 4 + n).toString("utf8");
    o += 4 + n;
    return s;
  };
  const name = str();
  str();
  if (data[o++] === 1) o += 8;
  const attrs: Record<string, string> = {};
  if (o < data.length && data[o] === 3) {
    o += 9;
    if (data[o++] === 6) {
      const count = data.readUInt32LE(o);
      o += 4;
      for (let i = 0; i < count; i++) {
        const k = str();
        attrs[k] = str();
      }
    }
  }
  return { owner, name, attrs };
}

export async function fetchCard(rpc: string, asset: string): Promise<Card | null> {
  let key: PublicKey;
  try {
    key = new PublicKey(asset);
  } catch {
    return null;
  }
  const info = await new Connection(rpc, "confirmed").getAccountInfo(key);
  if (!info || info.owner.toBase58() !== MPL_CORE) return null;
  return parseCoreAsset(info.data);
}
