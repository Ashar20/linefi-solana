import { ER_RPC, PROGRAM_ID } from "./config";

export type Layer = "base" | "er";

const suffix = (layer: Layer) =>
  layer === "er" ? `?cluster=custom&customUrl=${encodeURIComponent(ER_RPC)}` : "?cluster=devnet";

export const txUrl = (sig: string, layer: Layer) => `https://explorer.solana.com/tx/${sig}${suffix(layer)}`;
export const addrUrl = (addr: string, layer: Layer = "base") =>
  `https://explorer.solana.com/address/${addr}${suffix(layer)}`;
export const programUrl = () => addrUrl(PROGRAM_ID.toBase58());
export const short = (s: string, n = 4) => `${s.slice(0, n)}…${s.slice(-n)}`;
