import "./polyfill";
import { PublicKey } from "@solana/web3.js";
import idl from "./idl/linefi.json";

export const RPC = process.env.NEXT_PUBLIC_RPC || "https://rpc.magicblock.app/devnet";
export const ER_RPC = process.env.NEXT_PUBLIC_ER_RPC || "https://devnet-as.magicblock.app";
export const ER_WS = process.env.NEXT_PUBLIC_ER_WS || "wss://devnet-as.magicblock.app";

export const PROGRAM_ID = new PublicKey(idl.address);
export const ER_VALIDATOR = new PublicKey("MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57");
export const PRICE_FEED = new PublicKey("ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu");
export const VRF_QUEUE = new PublicKey("5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc");
export const HYDRA_PROGRAM = new PublicKey("eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf");
export const DELEGATION_PROGRAM = new PublicKey("DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh");

export const POINTS = 60;
export const PRICE_SCALE = 1e8;
export const STAKES = [0.005, 0.01, 0.02, 0.05];
export const LAMPORTS = 1e9;
export const HOUSE_EDGE = 0.03;
export const OPEN_TIMEOUT = 120;
export const TICK_SLOTS = 100;
/** 8-byte discriminator + Position::INIT_SPACE. */
export const POSITION_SPACE = 1137;
export const FEE_HEADROOM = 0.003;
export const FAUCET_BELOW = 0.02;

export const [HOUSE_PDA] = PublicKey.findProgramAddressSync([Buffer.from("linefi-house")], PROGRAM_ID);
export const positionPda = (user: PublicKey) =>
  PublicKey.findProgramAddressSync([Buffer.from("linefi-position"), user.toBuffer()], PROGRAM_ID)[0];

export const STATUS = { idle: 0, open: 1, live: 2, done: 3, settled: 4 } as const;
