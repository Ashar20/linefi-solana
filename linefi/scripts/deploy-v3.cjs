// Deploys/upgrades an SBPFv3 program through the upgradeable loader (the 2.x/3.x CLI cannot parse v3 ELFs).
// usage: node scripts/deploy-v3.cjs <program.so> <program-keypair.json>
const w = require("@solana/web3.js");
const fs = require("fs");

const RPC = process.env.RPC || "https://api.devnet.solana.com";
const LOADER = new w.PublicKey("BPFLoaderUpgradeab1e11111111111111111111111");
const kp = (p) => w.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(p))));
const u32 = (n) => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; };
const u64 = (n) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; };
const cu = w.ComputeBudgetProgram.setComputeUnitPrice({ microLamports: 10000 });

async function send(c, ixs, signers) {
  const tx = new w.Transaction().add(cu, ...ixs);
  return w.sendAndConfirmTransaction(c, tx, signers, { commitment: "confirmed", skipPreflight: false });
}

(async () => {
  const [soPath, progPath] = process.argv.slice(2);
  const c = new w.Connection(RPC, "confirmed");
  const payer = kp(process.env.KEYPAIR || `${process.env.HOME}/.config/solana/id.json`);
  const prog = kp(progPath);
  const so = fs.readFileSync(soPath);
  const [programData] = w.PublicKey.findProgramAddressSync([prog.publicKey.toBuffer()], LOADER);
  const existing = await c.getAccountInfo(prog.publicKey);

  const buffer = w.Keypair.generate();
  const size = 37 + so.length;
  await send(c, [
    w.SystemProgram.createAccount({ fromPubkey: payer.publicKey, newAccountPubkey: buffer.publicKey,
      lamports: await c.getMinimumBalanceForRentExemption(size), space: size, programId: LOADER }),
    new w.TransactionInstruction({ programId: LOADER, data: u32(0), keys: [
      { pubkey: buffer.publicKey, isSigner: false, isWritable: true },
      { pubkey: payer.publicKey, isSigner: false, isWritable: false }] }),
  ], [payer, buffer]);
  console.log("buffer", buffer.publicKey.toBase58());

  const CHUNK = 900;
  const offsets = [];
  for (let o = 0; o < so.length; o += CHUNK) offsets.push(o);
  const writeAt = (o) => {
    const bytes = so.subarray(o, o + CHUNK);
    const data = Buffer.concat([u32(1), u32(o), u64(bytes.length), bytes]);
    return send(c, [new w.TransactionInstruction({ programId: LOADER, data, keys: [
      { pubkey: buffer.publicKey, isSigner: false, isWritable: true },
      { pubkey: payer.publicKey, isSigner: true, isWritable: false }] })], [payer]);
  };
  for (let i = 0; i < offsets.length; i += 12) {
    const batch = offsets.slice(i, i + 12);
    for (let attempt = 0; attempt < 4; attempt++) {
      const res = await Promise.allSettled(batch.map(writeAt));
      const failed = batch.filter((_, k) => res[k].status === "rejected");
      if (!failed.length) break;
      batch.splice(0, batch.length, ...failed);
    }
    process.stdout.write(`\rwrote ${Math.min(i + 12, offsets.length)}/${offsets.length}`);
  }
  console.log();

  const sysvars = [
    { pubkey: w.SYSVAR_RENT_PUBKEY, isSigner: false, isWritable: false },
    { pubkey: w.SYSVAR_CLOCK_PUBKEY, isSigner: false, isWritable: false },
  ];
  let sig;
  if (!existing) {
    sig = await send(c, [
      w.ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }),
      w.SystemProgram.createAccount({ fromPubkey: payer.publicKey, newAccountPubkey: prog.publicKey,
        lamports: await c.getMinimumBalanceForRentExemption(36), space: 36, programId: LOADER }),
      new w.TransactionInstruction({ programId: LOADER, data: Buffer.concat([u32(2), u64(so.length * 2)]), keys: [
        { pubkey: payer.publicKey, isSigner: true, isWritable: true },
        { pubkey: programData, isSigner: false, isWritable: true },
        { pubkey: prog.publicKey, isSigner: false, isWritable: true },
        { pubkey: buffer.publicKey, isSigner: false, isWritable: true },
        ...sysvars,
        { pubkey: w.SystemProgram.programId, isSigner: false, isWritable: false },
        { pubkey: payer.publicKey, isSigner: true, isWritable: false }] }),
    ], [payer, prog]);
  } else {
    sig = await send(c, [
      w.ComputeBudgetProgram.setComputeUnitLimit({ units: 1_400_000 }),
      new w.TransactionInstruction({ programId: LOADER, data: u32(3), keys: [
        { pubkey: programData, isSigner: false, isWritable: true },
        { pubkey: prog.publicKey, isSigner: false, isWritable: true },
        { pubkey: buffer.publicKey, isSigner: false, isWritable: true },
        { pubkey: payer.publicKey, isSigner: false, isWritable: true },
        ...sysvars,
        { pubkey: payer.publicKey, isSigner: true, isWritable: false }] }),
    ], [payer]);
  }
  console.log(existing ? "upgraded" : "deployed", prog.publicKey.toBase58(), sig);
})().catch((e) => { console.error(e.message || e, e.logs || ""); process.exit(1); });
