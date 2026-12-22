# LineFi — draw the next 60 seconds of SOL

**Sketch your call on the chart. A MagicBlock Ephemeral Rollup turns it into 59 one-second trades, scored live on-chain by a crank nobody controls — with one VRF Wild Second worth 5× — and you walk away with a Line Card NFT of your call.**

▶ **Play (devnet, no wallet needed):** [linefi-solana.vercel.app](https://linefi-solana.vercel.app)
🧾 **Program (devnet):** [`DYZDcWAawdGvAqVFaaqmzEiz5E9yxXsghBcTCWeNFXUE`](https://explorer.solana.com/address/DYZDcWAawdGvAqVFaaqmzEiz5E9yxXsghBcTCWeNFXUE?cluster=devnet)
🎬 **Demo video:** [youtu.be/auD9Ab2b6wo](https://youtu.be/auD9Ab2b6wo)

Built for **MagicBlock Solana Blitz v11 — Play the Market**.

---

## How a round works

```
 Solana (devnet)                    MagicBlock Ephemeral Rollup                         Solana (devnet)
 ───────────────                    ───────────────────────────                         ───────────────
 open_position  ──delegate──▶  start_round ─┬─▶ VRF request ──▶ reveal_wild (Wild Second, 5×)
 stake + 60-pt line              │          └─▶ Hydra crank ──▶ tick ×59, 1/s
                                 │                         reads MagicBlock SOL/USD oracle
                                 │                         scores your line vs market, on-chain
                                 └──────────────▶ settle ── commit + undelegate ──▶  claim
                                                                                     payout + Line Card NFT
```

1. **Draw.** Freehand the next 60 s of SOL/USD. The line is resampled to 60 points and locked on Solana with your stake.
2. **Rollup.** The position is delegated to a MagicBlock ER. `start_round` records the opening oracle price, requests VRF, and schedules a **Hydra crank** that fires `tick` every second.
3. **Score, live.** Each tick reads MagicBlock's on-ER SOL/USD oracle and checks: did your line move the same way as the market that second? 59 on-chain writes per round, zero fees.
4. **Wild Second.** VRF picks one second that counts 5×.
5. **Settle & claim.** The rollup commits and undelegates; `claim` pays `stake × 2 × weighted hit-rate × 0.97` from the house and mints a **Metaplex Core Line Card** (the house pays its rent) — your drawn line vs. the real market, score and Wild Second baked into on-chain attributes.

**Fair by construction:** `tick` only accepts calls from that round's Hydra crank, the crank is owned by the position PDA and fires exactly 59 times, and each tick finds its second from the ER slot — nobody, including the player or the house, can time, skip or shift a second. Only MagicBlock's validator may run a round, and `claim` never pays more than a perfect call.

## Why it needs MagicBlock

A prediction game that scores every second normally needs a trusted server: it reads the price, decides the timing and computes your score. LineFi integrates **MagicBlock's Ephemeral Rollup and VRF** so none of that is trusted:

| | Typical price-prediction app | LineFi on MagicBlock |
|---|---|---|
| Scoring | server, off-chain | on-chain, every second, inside an Ephemeral Rollup |
| Timing | server-controlled | MagicBlock Hydra crank, uncancellable |
| Price | backend websocket | MagicBlock on-ER oracle, read by the program |
| Randomness | none or server RNG | MagicBlock VRF Wild Second (5×) |
| What you keep | a balance | SOL payout + Line Card NFT (Metaplex Core) |

## MagicBlock integration — proof table

Latest end-to-end run: [`linefi/evidence/e2e-run.json`](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/evidence/e2e-run.json) (Wild Second **31**, 18/28 moves called, score **64.28%**, paid **0.0249 SOL** on a 0.02 SOL stake, plus the Line Card's rent back).

| Requirement | Code | On-chain proof |
|---|---|---|
| ER-enabled program | `#[ephemeral]` [lib.rs:54](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/lib.rs#L54) | [program](https://explorer.solana.com/address/DYZDcWAawdGvAqVFaaqmzEiz5E9yxXsghBcTCWeNFXUE?cluster=devnet) |
| Delegate position to ER (MagicBlock validator only) | `delegate_position` [lib.rs:117](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/lib.rs#L117), `#[delegate]` [contexts.rs:32](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/contexts.rs#L32) | [open+delegate](https://explorer.solana.com/tx/48hnNjEcvk7JGBx17eKqS9mvLKB2n4oHmF3EuKYbfGnAJn2gz3gD1n3LKCLSXMueEshMc2omMM5tDr8oPauc6qeq?cluster=devnet) (base) |
| VRF request (CPI) | `start_round` → `invoke_signed_vrf` [lib.rs:170](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/lib.rs#L170) | [start_round](https://explorer.solana.com/tx/4r5nWmJRkLt4Xu9cbn7nkAEcgSszpBed8VPxfYm31R61ua6NHmTUNQDhbJFZEHbLe1rSUP6DAp8NtGX6nnERHkAN?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) (ER) |
| VRF callback → Wild Second | `reveal_wild` [lib.rs:202](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/lib.rs#L202), `#[vrf_callback]` [contexts.rs:43](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/contexts.rs#L43) | [reveal_wild](https://explorer.solana.com/tx/5bhJKQ8GhbeVxiD8daq9oARnKD9eWnUFZyg2gJrupF7RA4NEve2A6wAheoyEKKasJgXcTKXrubFwx7vMfQfqbuDx?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) (ER) |
| Crank-driven ticks | `hydra_cpi::create` [lib.rs:178](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/lib.rs#L178), `require_hydra_crank` [lib.rs:216](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/lib.rs#L216), slot → second [lib.rs:222](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/lib.rs#L222) | [a crank tick](https://explorer.solana.com/tx/2hc8U5QiHY2cdtQ2iwpQPMqwHganWa4LzLYfdv57h4sMzPXeEq7UU17L53UqET4CoBonyZMtMkr8xdjBKwMigGnE?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) · [position history: 66 ER txs](https://explorer.solana.com/address/DxhG1QTSGe9HcGgo4PxKPnEnchwiA6W68cPGXUgLjLn6?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) |
| Real-time oracle on ER | `read_oracle` [helpers.rs:64](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/helpers.rs#L64) (owner `PriCems5…`) | every tick |
| On-chain scoring | `step_outcome` / `settle_round` / `weighted_score_bps` [scoring.rs:13-34](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/scoring.rs#L13-L34) | position account |
| Commit + undelegate | `commit_and_undelegate` [helpers.rs:28](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/helpers.rs#L28), `#[commit]` [contexts.rs:64](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/contexts.rs#L64) | [settle](https://explorer.solana.com/tx/2e3PrAWq2V91rngLBfhXHpoVZAoA4tXoNKsx7C7jNLZpc61ZJDGWBTVC7uNBr4qFHg7WdNcbTKxw6k91yjkNFgfH?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) (ER) · [undelegation](https://explorer.solana.com/tx/3rjcVhe53YnzBqSyLVGBA5YF3si9U1X21soqEhDkDrhXVk7bxVhE6Z4PCbBfnzw6Tjsco5H15Cc28qQ679FbdTDe?cluster=devnet) (base) |
| Win an asset you own | `claim` [payouts.rs:30](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/payouts.rs#L30), Core mint [card.rs:45](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/card.rs#L45), house pays card rent [payouts.rs:48](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/payouts.rs#L48) | [claim](https://explorer.solana.com/tx/4qYzdY3uzSAu6Km2Y3WmiLmJD42zrbZ76XS7jN6ruffuyuXebU4MHHtEzxogdm1fy417B7EUJMzvehtcREThjTDY?cluster=devnet) · [Line Card](https://explorer.solana.com/address/2zHHhMpc69pmA9uuRWfxzULsLoNqz2YnzJAT6cUygyZF?cluster=devnet) |

### Guard rails, checked on devnet ([`scripts/guards.cjs`](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/scripts/guards.cjs) → [`guards-run.json`](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/evidence/guards-run.json))

| Rule | Code | Proof |
|---|---|---|
| Only the owner or their session key starts a round | [lib.rs:149](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/lib.rs#L149) | stranger's start rejected `NotStarter` in the e2e run |
| Only MagicBlock's validator may run a round | [lib.rs:119](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/lib.rs#L119) | foreign validator rejected `BadValidator` |
| Never pay more than a perfect round | [payouts.rs:35](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/payouts.rs#L35) | `PayoutTooHigh` |
| House reserves the max payout of every open round | [lib.rs:79](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/lib.rs#L79) | withdraw beyond free funds rejected `HouseLocked` |
| Opened but never delegated → full refund on Solana | `refund_open` [payouts.rs:4](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/payouts.rs#L4) | [refund_open](https://explorer.solana.com/tx/hB95bxWxsFX17JvoVP9K73W13p8JtfF6qYzttAumrtq8pAY5t5FTTavo4W9i5EpKo8w3XAqDnASQMoGvwaNb9tY?cluster=devnet) (early attempt rejected) |
| Close an idle position, rent back | `close_position` [lib.rs:134](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/lib.rs#L134) | [close_position](https://explorer.solana.com/tx/5V9M6ZWnuWzPqvEDmrpZNHARtPwFpfSo8RnvZtsakSH3yiNLR8VMWrBFbF1Sdzcx4vzk3fewPS5omgniFM2yrV6j?cluster=devnet) — round trip cost fees only |
| Only the house authority withdraws | `withdraw` [payouts.rs:18](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/payouts.rs#L18) | stranger rejected `ConstraintHasOne` |

## Verify in 6 calls (agent or human judge)

```bash
B=https://api.devnet.solana.com; ER=https://devnet-as.magicblock.app
P=DYZDcWAawdGvAqVFaaqmzEiz5E9yxXsghBcTCWeNFXUE
rpc(){ curl -s $1 -H 'content-type: application/json' -d "$2"; }
tx(){ rpc $1 '{"jsonrpc":"2.0","id":1,"method":"getTransaction","params":["'$2'",{"maxSupportedTransactionVersion":1}]}' | jq -r '.result.meta.logMessages[]'; }

# 1. Program deployed & executable                         → true
rpc $B '{"jsonrpc":"2.0","id":1,"method":"getAccountInfo","params":["'$P'",{"encoding":"base64"}]}' | jq .result.value.executable

# 2. Position delegated to MagicBlock                      → "Instruction: DelegatePosition", "Program DELeGG… invoke [2]"
tx $B 48hnNjEcvk7JGBx17eKqS9mvLKB2n4oHmF3EuKYbfGnAJn2gz3gD1n3LKCLSXMueEshMc2omMM5tDr8oPauc6qeq | grep -E 'Delegate|DELeGG'

# 3. On the ER: VRF request + Hydra crank created          → "Instruction: StartRound", "Program Vrf1RNUj… invoke [2]", "Program eHyd5BU8… invoke [2]"
tx $ER 4r5nWmJRkLt4Xu9cbn7nkAEcgSszpBed8VPxfYm31R61ua6NHmTUNQDhbJFZEHbLe1rSUP6DAp8NtGX6nnERHkAN | grep -E 'StartRound|Vrf1|eHyd5'

# 4. VRF oracle calls back with randomness                 → "Program Vrf1RNUj… invoke [1]", "Instruction: RevealWild"
tx $ER 5bhJKQ8GhbeVxiD8daq9oARnKD9eWnUFZyg2gJrupF7RA4NEve2A6wAheoyEKKasJgXcTKXrubFwx7vMfQfqbuDx | grep -E 'Vrf1|RevealWild'

# 5. The 60-second round ran on the ER                      → 66 = StartRound + 59 crank Ticks + VRF callback + Settle
#                                                              + the rejected stranger start + 3 MagicBlock validator commit/undelegate txs
rpc $ER '{"jsonrpc":"2.0","id":1,"method":"getSignaturesForAddress","params":["DxhG1QTSGe9HcGgo4PxKPnEnchwiA6W68cPGXUgLjLn6"]}' | jq '.result|length'

# 6. Committed back to Solana, paid out, Line Card minted  → "ProcessUndelegation" … then "Instruction: Claim", "Program CoREEN… invoke [2]"
tx $B 3rjcVhe53YnzBqSyLVGBA5YF3si9U1X21soqEhDkDrhXVk7bxVhE6Z4PCbBfnzw6Tjsco5H15Cc28qQ679FbdTDe | grep Undelegation
tx $B 4qYzdY3uzSAu6Km2Y3WmiLmJD42zrbZ76XS7jN6ruffuyuXebU4MHHtEzxogdm1fy417B7EUJMzvehtcREThjTDY | grep -E 'Claim|CoREEN'
```

Or replay a full round yourself (≈90 s, prints every explorer link; needs a funded devnet wallet at `~/.config/solana/id.json`):

```bash
cd linefi && yarn && node scripts/e2e.cjs     # full round
node scripts/guards.cjs                        # guard rails (≈2.5 min, waits out the refund window)
```

## Scoring

- Each second `t` (1…59): hit if `sign(line[t] − line[t−1]) == sign(price[t] − price[t−1])`. Flat seconds and any second the crank didn't record are skipped, never counted against you.
- Wild Second (VRF) weighs 5×. `score = weighted hits / weighted counted`.
- `payout = stake × 2 × score × 0.97` → a perfect call pays **1.94×**, ~51.5% is break-even. A round where nothing moved returns exactly the stake.
- Unit tests: `cargo test -p linefi` ([scoring.rs](https://github.com/Ashar20/linefi-solana/blob/32efd63680b48a7ff5165f3fb70470911a5309fd/linefi/programs/linefi/src/scoring.rs)); devnet checks: `scripts/e2e.cjs`, `scripts/guards.cjs`.

## Repo

```
linefi/            Anchor program (Anchor 1.0.2, ephemeral-rollups-sdk w/ VRF + Hydra crank, mpl-core)
  programs/linefi/src/   lib.rs · contexts.rs · payouts.rs · helpers.rs · scoring.rs · state.rs · card.rs
  scripts/e2e.cjs        full devnet + ER round, writes evidence/e2e-run.json
  scripts/guards.cjs     guard-rail checks on devnet, writes evidence/guards-run.json
  scripts/deploy-v3.cjs  SBPFv3 deploy/upgrade via the upgradeable loader
app/               Next.js frontend (wallet or instant guest play, live rollup feed, leaderboard, Line Card art)
```

Build: `cargo build-sbf --tools-version v1.58 --arch v3` (devnet runs SBPFv3).

## Team

LineFi team — Fabian Ferno, Silas.
