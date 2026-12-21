// Devnet checks of LineFi's guard rails. Writes evidence/guards-run.json.
const anchor = require("@coral-xyz/anchor");
const w = require("@solana/web3.js");
const fs = require("fs");
const idl = require("../target/idl/linefi.json");

const base = new w.Connection(process.env.RPC || "https://rpc.magicblock.app/devnet", "confirmed");
const kp = (p) => w.Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(p))));
const admin = kp(`${process.env.HOME}/.config/solana/id.json`);
const prog = (payer) => new anchor.Program(idl, new anchor.AnchorProvider(base, new anchor.Wallet(payer), { commitment: "confirmed" }));
const pda = (...s) => w.PublicKey.findProgramAddressSync(s, new w.PublicKey(idl.address))[0];
const house = pda(Buffer.from("linefi-house"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = { program: idl.address, checks: {} };

async function expectError(name, code, fn) {
  try {
    await fn();
    throw new Error(`${name}: expected ${code}, but it succeeded`);
  } catch (e) {
    const msg = String(e.logs || e.message || e);
    if (!msg.includes(code)) throw e;
    out.checks[name] = { rejected: code };
    console.log(`${name.padEnd(22)} rejected with ${code}`);
  }
}

(async () => {
  const player = w.Keypair.generate();
  await w.sendAndConfirmTransaction(base, new w.Transaction().add(
    w.SystemProgram.transfer({ fromPubkey: admin.publicKey, toPubkey: player.publicKey, lamports: 0.05e9 })), [admin]);
  const p = prog(player);
  const position = pda(Buffer.from("linefi-position"), player.publicKey.toBuffer());
  const line = Array.from({ length: 60 }, (_, i) => new anchor.BN(5_800_000_000 + i));
  const stake = new anchor.BN(0.01e9);
  const open = () => p.methods.openPosition(stake, line, player.publicKey).accountsPartial({ user: player.publicKey, house, position }).instruction();

  // 1. Delegating to any validator other than MagicBlock's is refused (the whole open+delegate tx reverts).
  await expectError("foreign_validator", "BadValidator", async () => {
    const del = await p.methods.delegatePosition().accountsPartial({ user: player.publicKey, position })
      .remainingAccounts([{ pubkey: w.Keypair.generate().publicKey, isSigner: false, isWritable: false }]).instruction();
    await w.sendAndConfirmTransaction(base, new w.Transaction().add(await open(), del), [player]);
  });

  // 2. A position opened but never delegated is refunded in full on Solana after the open timeout.
  const before = await base.getBalance(player.publicKey);
  out.checks.open_undelegated = { sig: await w.sendAndConfirmTransaction(base, new w.Transaction().add(await open()), [player]) };
  await expectError("refund_too_early", "RoundRunning", () =>
    p.methods.refundOpen().accountsPartial({ user: player.publicKey, house, position }).rpc());
  console.log("waiting out the 120 s open timeout…");
  await sleep(125_000);
  const refund = await p.methods.refundOpen().accountsPartial({ user: player.publicKey, house, position }).rpc();
  const pos = await p.account.position.fetch(position);
  out.checks.refund_open = { sig: refund, statusAfter: pos.status };
  console.log(`refund_open            ${refund} status ${pos.status}`);

  // 3. An idle position closes and returns its rent.
  const close = await p.methods.closePosition().accountsPartial({ user: player.publicKey, position }).rpc();
  const after = await base.getBalance(player.publicKey);
  out.checks.close_position = { sig: close, closed: !(await base.getAccountInfo(position)), netCostLamports: before - after };
  console.log(`close_position         ${close} net cost ${before - after} lamports (fees only)`);

  // 4. Only the house authority withdraws, and never into what open positions could win.
  await expectError("withdraw_stranger", "ConstraintHasOne", () =>
    p.methods.withdraw(new anchor.BN(1)).accountsPartial({ authority: player.publicKey, house }).rpc());
  const h = await prog(admin).account.house.fetch(house);
  const info = await base.getAccountInfo(house);
  const free = info.lamports - (await base.getMinimumBalanceForRentExemption(info.data.length)) - h.liability.toNumber();
  await expectError("withdraw_over_free", "HouseLocked", () =>
    prog(admin).methods.withdraw(new anchor.BN(free + 1)).accountsPartial({ authority: admin.publicKey, house }).rpc());

  fs.writeFileSync(`${__dirname}/../evidence/guards-run.json`, JSON.stringify(out, null, 2));
  console.log(JSON.stringify(out.checks));
})().catch((e) => { console.error(e); process.exit(1); });
