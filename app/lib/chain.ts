import { AnchorProvider, BN, Program } from "@coral-xyz/anchor";
import { ComputeBudgetProgram, Connection, Keypair, PublicKey, Transaction } from "@solana/web3.js";
import idl from "./idl/linefi.json";
import type { Linefi } from "./idl/linefi";
import { ER_RPC, ER_VALIDATOR, ER_WS, HOUSE_PDA, HYDRA_PROGRAM, PRICE_SCALE, PRICE_FEED, RPC, VRF_QUEUE, positionPda } from "./config";

export type Player = {
  publicKey: PublicKey;
  signTransaction: <T extends Transaction>(tx: T) => Promise<T>;
};

export type Position = {
  owner: PublicKey;
  stake: number;
  status: number;
  startTs: number;
  tick: number;
  wild: number;
  correct: number;
  counted: number;
  scoreBps: number;
  payout: number;
  line: number[];
  actual: number[];
  games: number;
  wins: number;
  totalStaked: number;
  totalPaid: number;
  bestBps: number;
  crank: PublicKey;
  starter: PublicKey;
  openedTs: number;
  startSlot: number;
};

export const base = new Connection(RPC, "confirmed");
export const er = new Connection(ER_RPC, { commitment: "confirmed", wsEndpoint: ER_WS });

const stubWallet = {
  publicKey: PublicKey.default,
  signTransaction: async <T,>(t: T) => t,
  signAllTransactions: async <T,>(t: T[]) => t,
};
export const program = new Program<Linefi>(idl as Linefi, new AnchorProvider(base, stubWallet, {}));

const num = (v: BN | number) => (typeof v === "number" ? v : Number(v.toString()));

export function decodePosition(data: Buffer): Position {
  const r = program.coder.accounts.decode("position", data);
  return {
    owner: r.owner,
    stake: num(r.stake),
    status: r.status,
    startTs: num(r.startTs),
    tick: r.tick,
    wild: r.wild,
    correct: r.correct,
    counted: r.counted,
    scoreBps: r.scoreBps,
    payout: num(r.payout),
    line: r.line.map(num),
    actual: r.actual.map(num),
    games: r.games,
    wins: r.wins,
    totalStaked: num(r.totalStaked),
    totalPaid: num(r.totalPaid),
    bestBps: r.bestBps,
    crank: r.crank,
    starter: r.starter,
    openedTs: num(r.openedTs),
    startSlot: num(r.startSlot),
  };
}

export function parseFeed(data: Buffer) {
  return { price: Number(data.readBigInt64LE(73)) / 1e8, publishTime: Number(data.readBigInt64LE(93)) };
}

const IDL_ERRORS = new Map(idl.errors.map((e) => [e.code, e.msg]));

export function errMsg(e: unknown): string {
  const raw = e instanceof Error ? e.message : String(e);
  const hex = raw.match(/custom program error: 0x([0-9a-f]+)/i);
  if (hex) return IDL_ERRORS.get(parseInt(hex[1], 16)) ?? raw;
  const custom = raw.match(/"Custom":(\d+)/);
  if (custom) return IDL_ERRORS.get(Number(custom[1])) ?? raw;
  if (/User rejected/i.test(raw)) return "Signature request rejected";
  if (/insufficient (funds|lamports)|0x1\b/i.test(raw)) return "Not enough devnet SOL";
  return raw.length > 160 ? raw.slice(0, 160) + "…" : raw;
}

async function confirmOrThrow(conn: Connection, sig: string, blockhash: string, lastValidBlockHeight: number) {
  const res = await conn.confirmTransaction({ signature: sig, blockhash, lastValidBlockHeight }, "confirmed");
  if (res.value.err) throw new Error(`Transaction failed: ${JSON.stringify(res.value.err)}`);
  return sig;
}

export async function sendBase(tx: Transaction, player: Player, extra: Keypair[] = []) {
  const { blockhash, lastValidBlockHeight } = await base.getLatestBlockhash("confirmed");
  tx.feePayer = player.publicKey;
  tx.recentBlockhash = blockhash;
  if (extra.length) tx.partialSign(...extra);
  const signed = await player.signTransaction(tx);
  const sig = await base.sendRawTransaction(signed.serialize(), { maxRetries: 8 });
  return confirmOrThrow(base, sig, blockhash, lastValidBlockHeight);
}

export async function sendEr(tx: Transaction, burner: Keypair) {
  const { blockhash, lastValidBlockHeight } = await er.getLatestBlockhash("confirmed");
  tx.feePayer = burner.publicKey;
  tx.recentBlockhash = blockhash;
  tx.sign(burner);
  const sig = await er.sendRawTransaction(tx.serialize(), { skipPreflight: true });
  return confirmOrThrow(er, sig, blockhash, lastValidBlockHeight);
}

export async function openAndDelegateTx(user: PublicKey, stakeLamports: number, line: number[], starter: PublicKey) {
  const position = positionPda(user);
  const open = await program.methods
    .openPosition(new BN(stakeLamports), line.map((p) => new BN(Math.max(1, Math.round(p * PRICE_SCALE)))), starter)
    .accountsPartial({ user, house: HOUSE_PDA })
    .instruction();
  const del = await program.methods
    .delegatePosition()
    .accountsPartial({ user, position })
    .remainingAccounts([{ pubkey: ER_VALIDATOR, isSigner: false, isWritable: false }])
    .instruction();
  return new Transaction().add(ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 }), open, del);
}

/** Seeded by the position's opened_ts, so a closed-and-reopened position never reuses a crank. */
export function crankPda(position: PublicKey, openedTs: number) {
  const seed = Buffer.alloc(32);
  seed.writeUInt32LE(openedTs >>> 0, 0);
  seed.writeUInt32LE(Math.floor(openedTs / 2 ** 32) >>> 0, 4);
  return PublicKey.findProgramAddressSync([Buffer.from("crank"), position.toBuffer(), seed], HYDRA_PROGRAM)[0];
}

export const startRoundTx = (burner: PublicKey, position: PublicKey, openedTs: number) =>
  program.methods
    .startRound()
    .accountsPartial({
      payer: burner,
      position,
      priceFeed: PRICE_FEED,
      oracleQueue: VRF_QUEUE,
      crank: crankPda(position, openedTs),
    })
    .transaction();

const MAGIC_VAULT = new PublicKey("MagicVau1t999999999999999999999999999999999");

/** Settle also cancels the round's crank so it stops firing after undelegation. */
export const settleTx = (burner: PublicKey, position: PublicKey, openedTs: number) =>
  program.methods
    .settle()
    .accountsPartial({ payer: burner, position })
    .remainingAccounts([
      { pubkey: crankPda(position, openedTs), isSigner: false, isWritable: true },
      { pubkey: MAGIC_VAULT, isSigner: false, isWritable: true },
      { pubkey: HYDRA_PROGRAM, isSigner: false, isWritable: false },
    ])
    .transaction();

export const abortOpenTx = (burner: PublicKey, position: PublicKey) =>
  program.methods.abortOpen().accountsPartial({ payer: burner, position }).transaction();

export const refundOpenTx = (user: PublicKey) =>
  program.methods.refundOpen().accountsPartial({ user, house: HOUSE_PDA, position: positionPda(user) }).transaction();

export const closePositionTx = (user: PublicKey) =>
  program.methods.closePosition().accountsPartial({ user, position: positionPda(user) }).transaction();

export const claimTx = (user: PublicKey, lineCard: PublicKey) =>
  program.methods.claim().accountsPartial({ user, house: HOUSE_PDA, position: positionPda(user), lineCard }).transaction();

export async function fetchPosition(conn: Connection, user: PublicKey) {
  const info = await conn.getAccountInfo(positionPda(user), "confirmed");
  if (!info) return null;
  return { owner: info.owner, pos: decodePosition(info.data) };
}

/** Mirrors the program: null when the market was flat or a second went unrecorded (skipped, not a miss). */
export function stepOutcome(line: number[], actual: number[], t: number): boolean | null {
  if (!actual[t - 1] || !actual[t]) return null;
  const real = Math.sign(actual[t] - actual[t - 1]);
  if (real === 0) return null;
  return Math.sign(line[t] - line[t - 1]) === real;
}

/** The Wild Second's outcome once that second has been scored: true hit, false miss, null skipped, undefined pending. */
export function wildOutcome(p: Position): boolean | null | undefined {
  if (!p.wild || p.tick <= p.wild) return undefined;
  return stepOutcome(p.line, p.actual, p.wild);
}
