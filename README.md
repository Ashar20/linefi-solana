# LineFi — draw the next 60 seconds of SOL

**Sketch your call on the chart. A MagicBlock Ephemeral Rollup turns it into 59 one-second trades, scored live on-chain by a crank nobody controls — with one VRF Wild Second worth 5× — and you walk away with a Line Card NFT of your call.**

▶ **Play (devnet, no wallet needed):** [linefi-solana.vercel.app](https://linefi-solana.vercel.app)
🧾 **Program (devnet):** [`DYZDcWAawdGvAqVFaaqmzEiz5E9yxXsghBcTCWeNFXUE`](https://explorer.solana.com/address/DYZDcWAawdGvAqVFaaqmzEiz5E9yxXsghBcTCWeNFXUE?cluster=devnet)
🎬 **Demo video:** DEMO_URL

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
5. **Settle & claim.** The rollup commits and undelegates; `claim` pays `stake × 2 × weighted hit-rate × 0.97` from the house and mints a **Metaplex Core Line Card** — your drawn line vs. the real market, score and Wild Second baked into on-chain attributes.

**Fair by construction:** `tick` only accepts calls from that round's Hydra crank, and the crank is owned by the position PDA — nobody, including the player, can time, skip or cancel a second. Unrecorded seconds count as misses, so stopping early never helps.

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

Latest end-to-end run: [`linefi/evidence/e2e-run.json`](https://github.com/Ashar20/linefi-solana/blob/a4a7b12d9fc2436bb61ed4cf375c838a356d06d0/linefi/evidence/e2e-run.json) (Wild Second **1**, 26/53 moves called, score **52.63%**, paid **0.0204 SOL** on a 0.02 SOL stake).

| Requirement | Code | On-chain proof |
|---|---|---|
| ER-enabled program | `#[ephemeral]` [lib.rs:51](https://github.com/Ashar20/linefi-solana/blob/a4a7b12d9fc2436bb61ed4cf375c838a356d06d0/linefi/programs/linefi/src/lib.rs#L51) | [program](https://explorer.solana.com/address/DYZDcWAawdGvAqVFaaqmzEiz5E9yxXsghBcTCWeNFXUE?cluster=devnet) |
| Delegate position to ER | `delegate_position` [lib.rs:112](https://github.com/Ashar20/linefi-solana/blob/a4a7b12d9fc2436bb61ed4cf375c838a356d06d0/linefi/programs/linefi/src/lib.rs#L112), `#[delegate]` [contexts.rs:32](https://github.com/Ashar20/linefi-solana/blob/a4a7b12d9fc2436bb61ed4cf375c838a356d06d0/linefi/programs/linefi/src/contexts.rs#L32) | [open+delegate](https://explorer.solana.com/tx/5DybFLGoU6zKhDsEWk7c8w8jRmBepSXhBmE2j15Uk4PREdne2GQYEp1XriJ76sjBhnKpyW2rh6CTSxZaVs6d93Rn?cluster=devnet) (base) |
| VRF request (CPI) | `start_round` → `invoke_signed_vrf` [lib.rs:150](https://github.com/Ashar20/linefi-solana/blob/a4a7b12d9fc2436bb61ed4cf375c838a356d06d0/linefi/programs/linefi/src/lib.rs#L150) | [start_round](https://explorer.solana.com/tx/4kxx9SfGNrS4wAKpzPFsEvdK5WxgF54fGrmwqc7FoKa1k4oBw51KhTpdRxdfhhVGkLmxoTJpLjLBvxxR1x3VeDbP?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) (ER) |
| VRF callback → Wild Second | `reveal_wild` [lib.rs:179](https://github.com/Ashar20/linefi-solana/blob/a4a7b12d9fc2436bb61ed4cf375c838a356d06d0/linefi/programs/linefi/src/lib.rs#L179), `#[vrf_callback]` [contexts.rs:43](https://github.com/Ashar20/linefi-solana/blob/a4a7b12d9fc2436bb61ed4cf375c838a356d06d0/linefi/programs/linefi/src/contexts.rs#L43) | [reveal_wild](https://explorer.solana.com/tx/JexduU4NMAowEYnAy7N2fQFGhXEzKD9Dop6oJav3nU5j1a1UEF7pqLTXPegqRiRNVKo4rRDeGTc24vjWaR3aRag?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) (ER) |
| Crank-driven ticks | `hydra_cpi::create` [lib.rs:156](https://github.com/Ashar20/linefi-solana/blob/a4a7b12d9fc2436bb61ed4cf375c838a356d06d0/linefi/programs/linefi/src/lib.rs#L156), `require_hydra_crank` [lib.rs:192](https://github.com/Ashar20/linefi-solana/blob/a4a7b12d9fc2436bb61ed4cf375c838a356d06d0/linefi/programs/linefi/src/lib.rs#L192) | [a crank tick](https://explorer.solana.com/tx/3TRDLvyQ5z61SRyMpoTgZ5e9LM5PDVn4FCdeVzg7kdxt7g7gYCRWTBwDBy35rdD5TsHbioPp4AYkDM9RpCt2rNAt?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) · [position history: 68 ER txs](https://explorer.solana.com/address/GTAdn9S9KaGft7eVftf2V1cEWn91Krm1P7Bfcsaf4meb?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) |
| Real-time oracle on ER | `read_oracle` [helpers.rs:63](https://github.com/Ashar20/linefi-solana/blob/a4a7b12d9fc2436bb61ed4cf375c838a356d06d0/linefi/programs/linefi/src/helpers.rs#L63) (owner `PriCems5…`) | every tick |
| On-chain scoring | `step_outcome` / `weighted_score_bps` [scoring.rs:13](https://github.com/Ashar20/linefi-solana/blob/a4a7b12d9fc2436bb61ed4cf375c838a356d06d0/linefi/programs/linefi/src/scoring.rs#L13) | position account |
| Commit + undelegate | `commit_and_undelegate` [helpers.rs:28](https://github.com/Ashar20/linefi-solana/blob/a4a7b12d9fc2436bb61ed4cf375c838a356d06d0/linefi/programs/linefi/src/helpers.rs#L28), `#[commit]` [contexts.rs:64](https://github.com/Ashar20/linefi-solana/blob/a4a7b12d9fc2436bb61ed4cf375c838a356d06d0/linefi/programs/linefi/src/contexts.rs#L64) | [settle](https://explorer.solana.com/tx/5gT9bUsKzevp1TNnQtA35jT94aAQMPXmBHeHVsgvGrnrc2Pp1W7tLzeKqX1DR45ahCrEXJZCaDyQEQDyUcfmBohv?cluster=custom&customUrl=https%3A%2F%2Fdevnet-as.magicblock.app) (ER) · [undelegation](https://explorer.solana.com/tx/z6ZEaC9JCwRoZZxvNBhKkBp9eZyvYG97LnkNR6H9GaAvgKybaDBkPRQoHcwtBBAHL98GXkzvU3mZwm5otnmAAD5?cluster=devnet) (base) |
| Win an asset you own | `claim` [lib.rs:241](https://github.com/Ashar20/linefi-solana/blob/a4a7b12d9fc2436bb61ed4cf375c838a356d06d0/linefi/programs/linefi/src/lib.rs#L241), Core mint [card.rs:45](https://github.com/Ashar20/linefi-solana/blob/a4a7b12d9fc2436bb61ed4cf375c838a356d06d0/linefi/programs/linefi/src/card.rs#L45) | [claim](https://explorer.solana.com/tx/5RC6WbJBZfxpWNfAssRvG6m4A4sHbehj6qjcU4RzW7AVEVJNiaj5QgnnnWJ54YkpzKhpN3GGHCzRKn7GaovLg1MM?cluster=devnet) · [Line Card](https://explorer.solana.com/address/Exao9uJhA6EhWWdnmz7v6Xrki7VBqLnM3nCZVF9Dsohj?cluster=devnet) |
| Only owner/session key starts | `NotStarter` check [lib.rs:129](https://github.com/Ashar20/linefi-solana/blob/a4a7b12d9fc2436bb61ed4cf375c838a356d06d0/linefi/programs/linefi/src/lib.rs#L129) | stranger rejected in e2e (`strangerStartRejected: true`) |
| House stays solvent | liability [lib.rs:77](https://github.com/Ashar20/linefi-solana/blob/a4a7b12d9fc2436bb61ed4cf375c838a356d06d0/linefi/programs/linefi/src/lib.rs#L77) | house PDA `linefi-house` |

## Verify in 6 calls (agent or human judge)

```bash
B=https://api.devnet.solana.com; ER=https://devnet-as.magicblock.app
P=DYZDcWAawdGvAqVFaaqmzEiz5E9yxXsghBcTCWeNFXUE
rpc(){ curl -s $1 -H 'content-type: application/json' -d "$2"; }
tx(){ rpc $1 '{"jsonrpc":"2.0","id":1,"method":"getTransaction","params":["'$2'",{"maxSupportedTransactionVersion":1}]}' | jq -r '.result.meta.logMessages[]'; }

# 1. Program deployed & executable                         → true
rpc $B '{"jsonrpc":"2.0","id":1,"method":"getAccountInfo","params":["'$P'",{"encoding":"base64"}]}' | jq .result.value.executable

# 2. Position delegated to MagicBlock                      → "Instruction: DelegatePosition", "Program DELeGG… invoke [2]"
tx $B 5DybFLGoU6zKhDsEWk7c8w8jRmBepSXhBmE2j15Uk4PREdne2GQYEp1XriJ76sjBhnKpyW2rh6CTSxZaVs6d93Rn | grep -E 'Delegate|DELeGG'

# 3. On the ER: VRF request + Hydra crank created          → "Instruction: StartRound", "Program Vrf1RNUj… invoke [2]", "Program eHyd5BU8… invoke [2]"
tx $ER 4kxx9SfGNrS4wAKpzPFsEvdK5WxgF54fGrmwqc7FoKa1k4oBw51KhTpdRxdfhhVGkLmxoTJpLjLBvxxR1x3VeDbP | grep -E 'StartRound|Vrf1|eHyd5'

# 4. VRF oracle calls back with randomness                 → "Program Vrf1RNUj… invoke [1]", "Instruction: RevealWild"
tx $ER JexduU4NMAowEYnAy7N2fQFGhXEzKD9Dop6oJav3nU5j1a1UEF7pqLTXPegqRiRNVKo4rRDeGTc24vjWaR3aRag | grep -E 'Vrf1|RevealWild'

# 5. The 60-second round ran on the ER                      → 68 (StartRound, 59 crank Ticks, VRF callback, Settle, plus the rejected stranger start)
rpc $ER '{"jsonrpc":"2.0","id":1,"method":"getSignaturesForAddress","params":["GTAdn9S9KaGft7eVftf2V1cEWn91Krm1P7Bfcsaf4meb"]}' | jq '.result|length'

# 6. Committed back to Solana, paid out, Line Card minted  → "ProcessUndelegation" … then "Instruction: Claim", "Program CoREEN… invoke [2]"
tx $B z6ZEaC9JCwRoZZxvNBhKkBp9eZyvYG97LnkNR6H9GaAvgKybaDBkPRQoHcwtBBAHL98GXkzvU3mZwm5otnmAAD5 | grep Undelegation
tx $B 5RC6WbJBZfxpWNfAssRvG6m4A4sHbehj6qjcU4RzW7AVEVJNiaj5QgnnnWJ54YkpzKhpN3GGHCzRKn7GaovLg1MM | grep -E 'Claim|CoREEN'
```

Or replay a full round yourself (≈90 s, prints every explorer link):

```bash
cd linefi && yarn && node scripts/e2e.cjs
```

## Scoring

- Each second `t` (1…59): hit if `sign(line[t] − line[t−1]) == sign(price[t] − price[t−1])`. Flat market seconds are skipped; unrecorded seconds count as misses.
- Wild Second (VRF) weighs 5×. `score = weighted hits / weighted counted`.
- `payout = stake × 2 × score × 0.97` → a perfect call pays **1.94×**, ~51.5% is break-even.
- Unit tests: `cargo test -p linefi` ([scoring.rs](https://github.com/Ashar20/linefi-solana/blob/a4a7b12d9fc2436bb61ed4cf375c838a356d06d0/linefi/programs/linefi/src/scoring.rs)).

## Repo

```
linefi/            Anchor program (Anchor 1.0.2, ephemeral-rollups-sdk w/ VRF + Hydra crank, mpl-core)
  programs/linefi/src/   lib.rs · contexts.rs · helpers.rs · scoring.rs · state.rs · card.rs
  scripts/e2e.cjs        full devnet + ER round, writes evidence/e2e-run.json
  scripts/deploy-v3.cjs  SBPFv3 deploy/upgrade via the upgradeable loader
app/               Next.js frontend (wallet or instant guest play, live ER subscription, leaderboard, Line Card art)
```

Build: `cargo build-sbf --tools-version v1.58 --arch v3` (devnet runs SBPFv3).

## Team

LineFi team — Fabian Ferno, Philo, Silas.
