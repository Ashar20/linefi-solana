use crate::*;

/// Base layer: a position opened but never delegated is refunded in full after the open timeout.
pub(crate) fn refund_open(ctx: Context<RefundOpen>) -> Result<()> {
    let pos = &mut ctx.accounts.position;
    require!(pos.status == Status::Open as u8, LineFiError::WrongStatus);
    require!(Clock::get()?.unix_timestamp > pos.opened_ts + OPEN_TIMEOUT_SECS, LineFiError::RoundRunning);
    let stake = pos.stake;
    pos.status = Status::Idle as u8;
    let house = &mut ctx.accounts.house;
    house.liability = house.liability.saturating_sub(max_payout(stake));
    **house.to_account_info().try_borrow_mut_lamports()? -= stake;
    **ctx.accounts.user.to_account_info().try_borrow_mut_lamports()? += stake;
    Ok(())
}

/// House authority takes profit, never touching what open positions could still win.
pub(crate) fn withdraw(ctx: Context<Withdraw>, lamports: u64) -> Result<()> {
    let house = &ctx.accounts.house;
    let info = house.to_account_info();
    let reserve = Rent::get()?.minimum_balance(info.data_len());
    let free = info.lamports().saturating_sub(reserve).saturating_sub(house.liability);
    require!(lamports <= free, LineFiError::HouseLocked);
    **info.try_borrow_mut_lamports()? -= lamports;
    **ctx.accounts.authority.to_account_info().try_borrow_mut_lamports()? += lamports;
    Ok(())
}

/// Base layer: pay out of the house and reset the position for the next round.
pub(crate) fn claim(ctx: Context<Claim>) -> Result<()> {
    let pos = &mut ctx.accounts.position;
    require!(pos.status == Status::Settled as u8, LineFiError::WrongStatus);
    let payout = pos.payout;
    // Committed state comes from MagicBlock's validator; still, never pay more than a perfect round.
    require!(payout <= max_payout(pos.stake).max(pos.stake), LineFiError::PayoutTooHigh);
    let mut card_rent = 0;
    if pos.score_bps > 0 || payout != pos.stake {
        let before = ctx.accounts.user.lamports();
        card::mint_line_card(
            &ctx.accounts.mpl_core_program.to_account_info(),
            &ctx.accounts.line_card.to_account_info(),
            &ctx.accounts.user.to_account_info(),
            &ctx.accounts.house.to_account_info(),
            &ctx.accounts.system_program.to_account_info(),
            pos,
        )?;
        // The house pays for the Line Card, so the advertised 3% edge is the real one.
        card_rent = before.saturating_sub(ctx.accounts.user.lamports());
    }
    ctx.accounts.house.liability = ctx.accounts.house.liability.saturating_sub(max_payout(pos.stake));
    let owed = payout + card_rent;
    if owed > 0 {
        let house = ctx.accounts.house.to_account_info();
        **house.try_borrow_mut_lamports()? -= owed;
        **ctx.accounts.user.to_account_info().try_borrow_mut_lamports()? += owed;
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
