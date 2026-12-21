use crate::*;

pub(crate) fn pay_into_house<'info>(
    from: &Signer<'info>,
    house: &AccountInfo<'info>,
    system: &Program<'info, System>,
    lamports: u64,
) -> Result<()> {
    if lamports == 0 {
        return Ok(());
    }
    system_program::transfer(
        CpiContext::new(
            system.key(),
            system_program::Transfer { from: from.to_account_info(), to: house.clone() },
        ),
        lamports,
    )
}

pub(crate) fn hand_back(ctx: &Context<Settle>) -> Result<()> {
    ctx.accounts.position.exit(&crate::ID)?;
    MagicIntentBundleBuilder::new(
        ctx.accounts.payer.to_account_info(),
        ctx.accounts.magic_context.to_account_info(),
        ctx.accounts.magic_program.to_account_info(),
    )
    .commit_and_undelegate(&[ctx.accounts.position.to_account_info()])
    .build_and_invoke()?;
    Ok(())
}

/// Seeds are keyed by the open time, which never repeats for a position (even after it is closed and reopened).
pub(crate) fn vrf_seed(position: &Pubkey, opened_ts: i64) -> [u8; 32] {
    let mut seed = position.to_bytes();
    for (i, b) in opened_ts.to_le_bytes().iter().enumerate() {
        seed[i] ^= b;
    }
    seed
}

pub(crate) fn crank_seed(opened_ts: i64) -> [u8; 32] {
    let mut seed = [0u8; 32];
    seed[..8].copy_from_slice(&opened_ts.to_le_bytes());
    seed
}

pub(crate) fn scheduled_tick(position: &Pubkey) -> ([SchedMeta; 3], Vec<u8>) {
    (
        [
            SchedMeta::writable(position.to_bytes()),
            SchedMeta::readonly(SOL_USD_FEED.to_bytes()),
            SchedMeta::readonly(Instructions::id().to_bytes()),
        ],
        anchor_lang::InstructionData::data(&crate::instruction::Tick {}),
    )
}

pub(crate) fn crank_rent(position: &Pubkey) -> u64 {
    let (metas, data) = scheduled_tick(position);
    ephemeral_rent(crank_account_size(region_len_for(metas.len(), data.len())) as u32)
}

pub(crate) fn read_oracle(feed: &UncheckedAccount) -> Result<i64> {
    require_keys_eq!(*feed.owner, ORACLE_PROGRAM, LineFiError::BadOracle);
    let data = feed.try_borrow_data()?;
    let (price, publish_time) = parse_price_update(&data).ok_or(LineFiError::BadOracle)?;
    require!(Clock::get()?.unix_timestamp - publish_time <= MAX_PRICE_AGE, LineFiError::StalePrice);
    Ok(price)
}
