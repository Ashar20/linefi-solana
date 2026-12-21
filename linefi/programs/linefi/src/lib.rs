use anchor_lang::prelude::*;
use anchor_lang::solana_program::sysvar::SysvarId;
use anchor_lang::system_program;
use ephemeral_rollups_sdk::consts::{EPHEMERAL_VAULT_ID, MAGIC_PROGRAM_ID};
use ephemeral_rollups_sdk::crank::hydra::{
    ephemeral as hydra_cpi, find_ephemeral_crank_pda, require_hydra_crank, CreateArgs,
};
use ephemeral_rollups_sdk::ephemeral_accounts::rent as ephemeral_rent;
use hydra_api::instruction::{SchedMeta, ScheduledIx};
use hydra_api::state::{crank_account_size, region_len_for};
use ephemeral_rollups_sdk::anchor::{commit, delegate, ephemeral, vrf, vrf_callback};
use ephemeral_rollups_sdk::cpi::DelegateConfig;
use ephemeral_rollups_sdk::ephem::{FoldableIntentBuilder, MagicIntentBundleBuilder};
use ephemeral_rollups_sdk::vrf::instructions::{
    create_request_randomness_ix_const, RequestRandomnessParams,
};
use ephemeral_rollups_sdk::vrf::consts::program_identity_pubkey;
use ephemeral_rollups_sdk::vrf::types::SerializableAccountMeta;

mod contexts;
mod card;
mod helpers;
mod scoring;
mod state;

pub use contexts::*;
use helpers::*;

pub use scoring::*;
pub use state::*;

declare_id!("DYZDcWAawdGvAqVFaaqmzEiz5E9yxXsghBcTCWeNFXUE");

pub const HOUSE_SEED: &[u8] = b"linefi-house";
pub const POSITION_SEED: &[u8] = b"position";
pub const ORACLE_PROGRAM: Pubkey = pubkey!("PriCems5tHihc6UDXDjzjeawomAwBduWMGAi8ZUjppd");
pub const SOL_USD_FEED: Pubkey = pubkey!("ENYwebBThHzmzwPLAQvCucUTsjyfBSZdD9ViXksS4jPu");
pub const MIN_STAKE: u64 = 1_000_000;
pub const MAX_STAKE: u64 = 1_000_000_000;
pub const MAX_PRICE_AGE: i64 = 10;
/// An opened position that never starts can be refunded after this.
pub const OPEN_TIMEOUT_SECS: i64 = 120;
/// ER runs ~100 slots/s: the crank fires `tick` once per second.
pub const TICK_INTERVAL_SLOTS: u64 = 100;
/// If the crank or VRF never finish, the round can still be settled after this.
pub const ROUND_TIMEOUT_SECS: i64 = 180;
const VRF_IDENTITY: Pubkey = program_identity_pubkey(&ID);
const VRF_CALLBACK_SIGNER: Pubkey =
    Pubkey::new_from_array(ephemeral_rollups_sdk::vrf::consts::scoped_vrf_identity_const(&ID).0);

#[ephemeral]
#[program]
pub mod linefi {
    use super::*;

    pub fn init_house(ctx: Context<InitHouse>, seed_lamports: u64) -> Result<()> {
        let house = &mut ctx.accounts.house;
        house.authority = ctx.accounts.authority.key();
        house.bump = ctx.bumps.house;
        pay_into_house(&ctx.accounts.authority, &house.to_account_info(), &ctx.accounts.system_program, seed_lamports)
    }

    pub fn fund_house(ctx: Context<FundHouse>, lamports: u64) -> Result<()> {
        pay_into_house(&ctx.accounts.funder, &ctx.accounts.house.to_account_info(), &ctx.accounts.system_program, lamports)
    }

    /// Base layer: lock the stake and the drawn 60-point line. Pair with `delegate_position` in the same tx.
    /// `starter` is the key allowed to start the round on the ER (the player's in-browser session key).
    pub fn open_position(ctx: Context<OpenPosition>, stake: u64, line: Vec<i64>, starter: Pubkey) -> Result<()> {
        require!((MIN_STAKE..=MAX_STAKE).contains(&stake), LineFiError::BadStake);
        require!(line.len() == POINTS && line.iter().all(|p| *p > 0), LineFiError::BadLine);
        require!(ctx.accounts.position.status == Status::Idle as u8, LineFiError::WrongStatus);
        let house_info = ctx.accounts.house.to_account_info();
        pay_into_house(&ctx.accounts.user, &house_info, &ctx.accounts.system_program, stake)?;
        let reserve = Rent::get()?.minimum_balance(house_info.data_len());
        let max_payout = stake * 2;
        let free = house_info.lamports().saturating_sub(reserve).saturating_sub(ctx.accounts.house.liability);
        require!(free >= max_payout, LineFiError::HouseTooSmall);
        ctx.accounts.house.liability += max_payout;

        let pos = &mut ctx.accounts.position;
        let pos_info = pos.to_account_info();
        let needed = Rent::get()?.minimum_balance(pos_info.data_len()) + crank_rent(&pos_info.key());
        let missing = needed.saturating_sub(pos_info.lamports());
        if missing > 0 {
            system_program::transfer(
                CpiContext::new(
                    ctx.accounts.system_program.key(),
                    system_program::Transfer { from: ctx.accounts.user.to_account_info(), to: pos_info },
                ),
                missing,
            )?;
        }

        pos.owner = ctx.accounts.user.key();
        pos.starter = starter;
        pos.opened_ts = Clock::get()?.unix_timestamp;
        pos.stake = stake;
        pos.status = Status::Open as u8;
        pos.tick = 0;
        pos.wild = 0;
        pos.correct = 0;
        pos.counted = 0;
        pos.start_ts = 0;
        pos.line.copy_from_slice(&line);
        pos.actual = [0; POINTS];
        pos.payout = 0;
        pos.score_bps = 0;
        Ok(())
    }

    pub fn delegate_position(ctx: Context<DelegatePosition>) -> Result<()> {
        ctx.accounts.delegate_position(
            &ctx.accounts.user,
            &[POSITION_SEED, ctx.accounts.user.key().as_ref()],
            DelegateConfig {
                validator: ctx.remaining_accounts.first().map(|a| a.key()),
                ..Default::default()
            },
        )?;
        Ok(())
    }

    /// ER: record the opening price and ask VRF which second is the Wild Second (5x weight).
    pub fn start_round(ctx: Context<StartRound>) -> Result<()> {
        let price = read_oracle(&ctx.accounts.price_feed)?;
        let payer = ctx.accounts.payer.key();
        let pos = &mut ctx.accounts.position;
        require!(payer == pos.starter || payer == pos.owner, LineFiError::NotStarter);
        require!(pos.status == Status::Open as u8, LineFiError::WrongStatus);
        pos.status = Status::Live as u8;
        pos.start_ts = Clock::get()?.unix_timestamp;
        pos.actual[0] = price;
        pos.tick = 1;
        let (owner, pos_key) = (pos.owner, pos.key());

        let ix = create_request_randomness_ix_const(RequestRandomnessParams {
            payer: ctx.accounts.payer.key(),
            oracle_queue: ctx.accounts.oracle_queue.key(),
            callback_program_id: ID,
            callback_discriminator: instruction::RevealWild::DISCRIMINATOR.to_vec(),
            caller_seed: vrf_seed(&pos_key, ctx.accounts.position.games),
            accounts_metas: Some(vec![SerializableAccountMeta {
                pubkey: pos_key,
                is_signer: false,
                is_writable: true,
            }]),
            ..Default::default()
        }, VRF_IDENTITY);
        ctx.accounts.invoke_signed_vrf(&ctx.accounts.payer.to_account_info(), &ix)?;

        let seed = crank_seed(ctx.accounts.position.games);
        let (expected, _) = find_ephemeral_crank_pda(&pos_key.to_bytes(), &seed);
        require_keys_eq!(ctx.accounts.crank.key(), Pubkey::new_from_array(expected.to_bytes()), LineFiError::BadCrank);
        let (metas, data) = scheduled_tick(&pos_key);
        hydra_cpi::create(
            &ctx.accounts.position.to_account_info(),
            &ctx.accounts.crank.to_account_info(),
            &ctx.accounts.vault.to_account_info(),
            &ctx.accounts.magic_program.to_account_info(),
            &CreateArgs {
                seed,
                // The position PDA owns the crank and the program never cancels it: nobody can stop a round.
                authority: pos_key.to_bytes(),
                start_slot: Clock::get()?.slot + TICK_INTERVAL_SLOTS,
                interval_slots: TICK_INTERVAL_SLOTS,
                remaining: (POINTS - 1) as u64,
                priority_tip: 0,
                cu_limit: 0,
                scheduled: &[ScheduledIx { program_id: crate::ID.to_bytes(), metas: &metas, data: &data }],
            },
            &[&[POSITION_SEED, owner.as_ref(), &[ctx.bumps.position]]],
        )?;
        ctx.accounts.position.crank = ctx.accounts.crank.key();
        emit!(RoundStarted { owner, open_price: price });
        Ok(())
    }

    pub fn reveal_wild(ctx: Context<RevealWild>, randomness: [u8; 32]) -> Result<()> {
        let pos = &mut ctx.accounts.position;
        let live = pos.status == Status::Live as u8 || pos.status == Status::Done as u8;
        if !live || pos.wild != 0 {
            return Ok(());
        }
        pos.wild = ephemeral_rollups_sdk::vrf::rnd::random_u8_with_range(&randomness, 1, (POINTS - 1) as u8);
        emit!(WildRevealed { owner: pos.owner, second: pos.wild });
        Ok(())
    }

    /// ER, fired by this round's Hydra crank once a second: nobody (player included) picks the timing.
    pub fn tick(ctx: Context<Tick>) -> Result<()> {
        require_hydra_crank(&ctx.accounts.instructions_sysvar.to_account_info(), &ctx.accounts.position.crank, 0)?;
        let price = read_oracle(&ctx.accounts.price_feed)?;
        let pos = &mut ctx.accounts.position;
        require!(pos.status == Status::Live as u8, LineFiError::WrongStatus);
        let t = pos.tick as usize;
        require!(t < POINTS, LineFiError::RoundOver);

        pos.actual[t] = price;
        match step_outcome(&pos.line, &pos.actual, t) {
            Some(true) => { pos.correct += 1; pos.counted += 1; }
            Some(false) => pos.counted += 1,
            None => {}
        }
        pos.tick += 1;
        if pos.tick as usize == POINTS {
            pos.status = Status::Done as u8;
        }
        Ok(())
    }

    /// ER: weight the Wild Second, fix the payout, and hand the position back to Solana.
    pub fn settle(ctx: Context<Settle>) -> Result<()> {
        let pos = &mut ctx.accounts.position;
        let timed_out = Clock::get()?.unix_timestamp > pos.start_ts + ROUND_TIMEOUT_SECS;
        let live = pos.status == Status::Live as u8 || pos.status == Status::Done as u8;
        require!(live, LineFiError::WrongStatus);
        require!(timed_out || pos.status == Status::Done as u8, LineFiError::RoundRunning);
        require!(timed_out || pos.wild != 0, LineFiError::WildPending);
        let score_bps = weighted_score_bps(&pos.line, &pos.actual, pos.wild as usize);
        pos.score_bps = score_bps;
        pos.payout = payout_for(pos.stake, score_bps);
        pos.status = Status::Settled as u8;
        emit!(RoundSettled { owner: pos.owner, score_bps, payout: pos.payout });
        hand_back(&ctx)
    }

    /// ER, permissionless: a position that was opened but never started is refunded in full.
    pub fn abort_open(ctx: Context<Settle>) -> Result<()> {
        let pos = &mut ctx.accounts.position;
        require!(pos.status == Status::Open as u8, LineFiError::WrongStatus);
        require!(Clock::get()?.unix_timestamp > pos.opened_ts + OPEN_TIMEOUT_SECS, LineFiError::RoundRunning);
        pos.payout = pos.stake;
        pos.score_bps = 0;
        pos.status = Status::Settled as u8;
        emit!(RoundSettled { owner: pos.owner, score_bps: 0, payout: pos.payout });
        hand_back(&ctx)
    }

    /// Base layer: pay out of the house and reset the position for the next round.
    pub fn claim(ctx: Context<Claim>) -> Result<()> {
        let pos = &mut ctx.accounts.position;
        require!(pos.status == Status::Settled as u8, LineFiError::WrongStatus);
        let payout = pos.payout;
        if pos.score_bps > 0 || payout != pos.stake {
            card::mint_line_card(
                &ctx.accounts.mpl_core_program.to_account_info(),
                &ctx.accounts.line_card.to_account_info(),
                &ctx.accounts.user.to_account_info(),
                &ctx.accounts.house.to_account_info(),
                &ctx.accounts.system_program.to_account_info(),
                pos,
            )?;
        }
        ctx.accounts.house.liability = ctx.accounts.house.liability.saturating_sub(pos.stake * 2);
        if payout > 0 {
            let house = ctx.accounts.house.to_account_info();
            **house.try_borrow_mut_lamports()? -= payout;
            **ctx.accounts.user.to_account_info().try_borrow_mut_lamports()? += payout;
        }
        pos.games += 1;
        if payout > pos.stake {
            pos.wins += 1;
        }
        pos.total_staked += pos.stake;
        pos.total_paid += payout;
        pos.best_bps = pos.best_bps.max(pos.score_bps);
        pos.status = Status::Idle as u8;
        let house = &mut ctx.accounts.house;
        house.rounds += 1;
        house.total_staked += pos.stake;
        house.total_paid += payout;
        emit!(Claimed { owner: pos.owner, payout });
        Ok(())
    }
}

#[vrf]
#[derive(Accounts)]
pub struct StartRound<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut, seeds = [POSITION_SEED, position.owner.as_ref()], bump)]
    pub position: Account<'info, Position>,
    /// CHECK: owner and key checked in read_oracle.
    #[account(address = SOL_USD_FEED)]
    pub price_feed: UncheckedAccount<'info>,
    /// CHECK: MagicBlock ER VRF queue.
    #[account(mut, address = ephemeral_rollups_sdk::vrf::consts::DEFAULT_EPHEMERAL_QUEUE)]
    pub oracle_queue: UncheckedAccount<'info>,
    /// CHECK: Hydra crank PDA [b"crank", position, seed], checked in the handler.
    #[account(mut)]
    pub crank: UncheckedAccount<'info>,
    /// CHECK: ephemeral rent vault.
    #[account(mut, address = EPHEMERAL_VAULT_ID)]
    pub vault: UncheckedAccount<'info>,
    /// CHECK: Magic program.
    #[account(address = MAGIC_PROGRAM_ID)]
    pub magic_program: UncheckedAccount<'info>,
    /// CHECK: Hydra ephemeral program, invoked via CPI.
    #[account(address = hydra_api::ephemeral::ID)]
    pub hydra_program: UncheckedAccount<'info>,
}
