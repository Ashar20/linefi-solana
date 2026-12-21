use crate::*;

#[derive(Accounts)]
pub struct InitHouse<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(init, payer = authority, space = 8 + House::INIT_SPACE, seeds = [HOUSE_SEED], bump)]
    pub house: Account<'info, House>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct FundHouse<'info> {
    #[account(mut)]
    pub funder: Signer<'info>,
    #[account(mut, seeds = [HOUSE_SEED], bump = house.bump)]
    pub house: Account<'info, House>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct OpenPosition<'info> {
    #[account(mut)]
    pub user: Signer<'info>,
    #[account(mut, seeds = [HOUSE_SEED], bump = house.bump)]
    pub house: Account<'info, House>,
    #[account(init_if_needed, payer = user, space = 8 + Position::INIT_SPACE, seeds = [POSITION_SEED, user.key().as_ref()], bump)]
    pub position: Account<'info, Position>,
    pub system_program: Program<'info, System>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegatePosition<'info> {
    #[account(mut)]
    pub user: Signer<'info>,
    /// CHECK: delegated to the ER; layout checked by the ER instructions.
    #[account(mut, del, seeds = [POSITION_SEED, user.key().as_ref()], bump)]
    pub position: UncheckedAccount<'info>,
}


#[vrf_callback]
#[derive(Accounts)]
pub struct RevealWild<'info> {
    #[account(address = VRF_CALLBACK_SIGNER)]
    pub vrf_program_identity: Signer<'info>,
    #[account(mut)]
    pub position: Account<'info, Position>,
}

#[derive(Accounts)]
pub struct Tick<'info> {
    #[account(mut, seeds = [POSITION_SEED, position.owner.as_ref()], bump)]
    pub position: Account<'info, Position>,
    /// CHECK: owner and key checked in read_oracle.
    #[account(address = SOL_USD_FEED)]
    pub price_feed: UncheckedAccount<'info>,
    /// CHECK: instructions sysvar, proves the Hydra crank is the caller.
    #[account(address = Instructions::id())]
    pub instructions_sysvar: UncheckedAccount<'info>,
}

#[commit]
#[derive(Accounts)]
pub struct Settle<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut, seeds = [POSITION_SEED, position.owner.as_ref()], bump)]
    pub position: Account<'info, Position>,
}

#[derive(Accounts)]
pub struct Claim<'info> {
    #[account(mut)]
    pub user: Signer<'info>,
    #[account(mut, seeds = [HOUSE_SEED], bump = house.bump)]
    pub house: Account<'info, House>,
    #[account(mut, seeds = [POSITION_SEED, user.key().as_ref()], bump, constraint = position.owner == user.key() @ LineFiError::WrongOwner)]
    pub position: Account<'info, Position>,
    /// The new Line Card asset (fresh keypair, signs once).
    #[account(mut)]
    pub line_card: Signer<'info>,
    /// CHECK: Metaplex Core program.
    #[account(address = mpl_core::ID)]
    pub mpl_core_program: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct RefundOpen<'info> {
    #[account(mut)]
    pub user: Signer<'info>,
    #[account(mut, seeds = [HOUSE_SEED], bump = house.bump)]
    pub house: Account<'info, House>,
    #[account(mut, seeds = [POSITION_SEED, user.key().as_ref()], bump, constraint = position.owner == user.key() @ LineFiError::WrongOwner)]
    pub position: Account<'info, Position>,
}

#[derive(Accounts)]
pub struct ClosePosition<'info> {
    #[account(mut)]
    pub user: Signer<'info>,
    #[account(mut, close = user, seeds = [POSITION_SEED, user.key().as_ref()], bump, constraint = position.owner == user.key() @ LineFiError::WrongOwner)]
    pub position: Account<'info, Position>,
}

#[derive(Accounts)]
pub struct Withdraw<'info> {
    #[account(mut)]
    pub authority: Signer<'info>,
    #[account(mut, seeds = [HOUSE_SEED], bump = house.bump, has_one = authority)]
    pub house: Account<'info, House>,
}
