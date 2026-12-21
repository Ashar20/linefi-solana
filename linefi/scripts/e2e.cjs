// Full LineFi round on devnet + MagicBlock ER. Writes evidence/e2e-run.json.
const anchor = require("@coral-xyz/anchor");
const w = require("@solana/web3.js");
const fs = require("fs");
const idl = require("../target/idl/linefi.json");

const BASE = process.env.RPC || "https://rpc.magicblock.app/devnet";
const ER = process.env.ER_RPC || "https://devnet-as.magicblock.app";
const VALIDATOR = new w.PublicKey("MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57");
const FEED = new w.PublicKey("ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu");
const QUEUE = new w.PublicKey("5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc");
const HYDRA = new w.PublicKey("eHyd5BU8QffvHi4GnXwxrK4WpS7pM2x9UGKHBWii7mf");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const kp = (p) => w.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(p))));

const admin = kp(`${process.env.HOME}/.config/solana/id.json`);
const base = new w.Connection(BASE, "confirmed");
const er = new w.Connection(ER, "confirmed");
const prog = (conn, payer) => new anchor.Program(idl, new anchor.AnchorProvider(conn, new anchor.Wallet(payer), { commitment: "confirmed" }));
const evidence = { program: idl.address, base: BASE, er: ER, txs: {} };
const log = (k, sig, layer) => {
  const q = layer === "er" ? `?cluster=custom&customUrl=${encodeURIComponent(ER)}` : "?cluster=devnet";
  const url = `https://explorer.solana.com/tx/${sig}${q}`;
  evidence.txs[k] = { sig, layer, url };
  console.log(`${k.padEnd(14)} ${url}`);
};

async function sendEr(tx, signers) {
  tx.feePayer = signers[0].publicKey;
  tx.recentBlockhash = (await er.getLatestBlockhash()).blockhash;
  tx.sign(...signers);
  const sig = await er.sendRawTransaction(tx.serialize(), { skipPreflight: true });
  await er.confirmTransaction(sig, "confirmed");
  const st = await er.getSignatureStatus(sig);
  if (st.value?.err) throw new Error(`${sig} ${JSON.stringify(st.value.err)}`);
  return sig;
}

(async () => {
  const pAdmin = prog(base, admin);
  const [house] = w.PublicKey.findProgramAddressSync([Buffer.from("linefi-house")], pAdmin.programId);
  if (!(await base.getAccountInfo(house))) {
    log("init_house", await pAdmin.methods.initHouse(new anchor.BN(4e9)).rpc(), "base");
  }

  const player = process.env.PLAYER ? kp(process.env.PLAYER) : w.Keypair.generate();
  const bal = await base.getBalance(player.publicKey);
  if (bal < 0.05e9) {
    const tx = new w.Transaction().add(w.SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: player.publicKey, lamports: 0.1e9 }));
    log("fund_player", await w.sendAndConfirmTransaction(base, tx, [admin]), "base");
  }
  evidence.player = player.publicKey.toBase58();
  const pPlayer = prog(base, player);
  const [position] = w.PublicKey.findProgramAddressSync([Buffer.from("linefi-position"), player.publicKey.toBuffer()], pAdmin.programId);
  evidence.position = position.toBase58();

  const feed = await er.getAccountInfo(FEED);
  const p0 = Number(feed.data.readBigInt64LE(73));
  const line = Array.from({ length: 60 }, (_, i) => new anchor.BN(Math.round(p0 * (1 + 0.0004 * Math.sin(i / 4)))));
  const stake = new anchor.BN(0.02e9);

  const burner = w.Keypair.generate();
  evidence.starter = burner.publicKey.toBase58();
  const openIx = await pPlayer.methods.openPosition(stake, line, burner.publicKey).accountsPartial({ user: player.publicKey, house }).instruction();
  const delIx = await pPlayer.methods.delegatePosition().accountsPartial({ user: player.publicKey, position })
    .remainingAccounts([{ pubkey: VALIDATOR, isSigner: false, isWritable: false }]).instruction();
  const openTx = new w.Transaction().add(w.ComputeBudgetProgram.setComputeUnitLimit({ units: 400_000 }), openIx, delIx);
  log("open+delegate", await w.sendAndConfirmTransaction(base, openTx, [player]), "base");

  for (let i = 0; i < 40 && !(await er.getAccountInfo(position)); i++) await sleep(500);

  const pEr = prog(er, burner);
  const openedTs = (await pEr.account.position.fetch(position)).openedTs;
  const seed = Buffer.alloc(32); seed.writeBigInt64LE(BigInt(openedTs.toString()), 0);
  const [crank] = w.PublicKey.findProgramAddressSync([Buffer.from("crank"), position.toBuffer(), seed], HYDRA);
  evidence.crank = crank.toBase58();
  const stranger = w.Keypair.generate();
  try {
    const t = await prog(er, stranger).methods.startRound().accountsPartial({ payer: stranger.publicKey, position, priceFeed: FEED, oracleQueue: QUEUE, crank }).transaction();
    await sendEr(t, [stranger]);
    throw new Error("stranger was able to start the round");
  } catch (e) {
    if (e.message.includes("stranger was able")) throw e;
    evidence.strangerStartRejected = true;
    console.log("stranger start_round rejected (NotStarter)");
  }
  const startTx = await pEr.methods.startRound().accountsPartial({ payer: burner.publicKey, position, priceFeed: FEED, oracleQueue: QUEUE, crank }).transaction();
  log("start_round", await sendEr(startTx, [burner]), "er");

  const t0 = Date.now();
  let last = -1;
  for (;;) {
    const p = await pEr.account.position.fetch(position);
    if (p.tick !== last) { process.stdout.write(`\rtick ${p.tick}/60  wild ${p.wild}  hits ${p.correct}/${p.counted}`); last = p.tick; }
    if (p.status === 3 && p.wild !== 0) break;
    if (Date.now() - t0 > 200_000) throw new Error("crank did not finish");
    await sleep(1000);
  }
  console.log(`\ncrank ran 59 ticks in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  const sigs = await er.getSignaturesForAddress(position, { limit: 100 });
  evidence.erSignaturesOnPosition = sigs.length;
  log("crank_tick", sigs.find((x) => !x.err && x.signature !== evidence.txs.start_round.sig).signature, "er");
  for (const x of sigs.filter((x) => !x.err)) {
    const t = await er.getTransaction(x.signature, { maxSupportedTransactionVersion: 0 });
    if (t?.meta?.logMessages?.some((l) => l.includes("RevealWild"))) { log("vrf_reveal", x.signature, "er"); break; }
  }

  let pos = await pEr.account.position.fetch(position);
  evidence.wildSecond = pos.wild;
  evidence.liveScore = `${pos.correct}/${pos.counted}`;

  const settleTx = await pEr.methods.settle().accountsPartial({ payer: burner.publicKey, position }).transaction();
  log("settle", await sendEr(settleTx, [burner]), "er");

  for (let i = 0; i < 60; i++) {
    const a = await base.getAccountInfo(position);
    if (a && a.owner.equals(pAdmin.programId)) break;
    await sleep(1000);
  }
  for (const x of await base.getSignaturesForAddress(position, { limit: 10 })) {
    const t = await base.getTransaction(x.signature, { maxSupportedTransactionVersion: 1 });
    if (t?.meta?.logMessages?.some((l) => l.includes("ProcessUndelegation"))) { log("undelegate", x.signature, "base"); break; }
  }
  const settled = await pPlayer.account.position.fetch(position);
  evidence.scoreBps = settled.scoreBps;
  evidence.payoutLamports = settled.payout.toString();
  const card = w.Keypair.generate();
  log("claim", await pPlayer.methods.claim().accountsPartial({ user: player.publicKey, house, position, lineCard: card.publicKey }).signers([card]).rpc(), "base");
  evidence.lineCard = card.publicKey.toBase58();
  evidence.lineCardUrl = `https://explorer.solana.com/address/${evidence.lineCard}?cluster=devnet`;
  evidence.positionErUrl = `https://explorer.solana.com/address/${evidence.position}?cluster=custom&customUrl=${encodeURIComponent(ER)}`;
  const asset = await base.getAccountInfo(card.publicKey);
  console.log("line card", card.publicKey.toBase58(), "owner program", asset?.owner.toBase58(), asset?.data.length, "bytes");

  fs.mkdirSync("evidence", { recursive: true });
  fs.writeFileSync("evidence/e2e-run.json", JSON.stringify(evidence, null, 2));
  console.log(JSON.stringify({ wild: evidence.wildSecond, live: evidence.liveScore, scoreBps: evidence.scoreBps, payout: evidence.payoutLamports }));
})().catch((e) => { console.error(e.message, e.logs || ""); process.exit(1); });
