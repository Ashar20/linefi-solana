use anchor_lang::prelude::*;

pub const POINTS: usize = 60;

#[repr(u8)]
pub enum Status {
    Idle = 0,
    Open = 1,
    Live = 2,
    Done = 3,
    Settled = 4,
}

#[account]
#[derive(InitSpace)]
pub struct House {
    pub authority: Pubkey,
    pub bump: u8,
    pub rounds: u64,
    pub total_staked: u64,
    pub total_paid: u64,
    /// Max payout still owed to open positions (1.94x each stake).
    pub liability: u64,
}

#[account]
#[derive(InitSpace)]
pub struct Position {
    pub owner: Pubkey,
    pub stake: u64,
    pub status: u8,
    pub start_ts: i64,
    pub tick: u8,
    pub wild: u8,
    pub correct: u8,
    pub counted: u8,
    pub score_bps: u16,
    pub payout: u64,
    pub line: [i64; POINTS],
    pub actual: [i64; POINTS],
    pub games: u32,
    pub wins: u32,
    pub total_staked: u64,
    pub total_paid: u64,
    pub best_bps: u16,
    pub crank: Pubkey,
    pub starter: Pubkey,
    pub opened_ts: i64,
    /// ER slot of the round's first crank fire: second t is scored from slot start_slot + (t-1)*100.
    pub start_slot: u64,
}

#[event]
pub struct RoundStarted {
    pub owner: Pubkey,
    pub open_price: i64,
}

#[event]
pub struct WildRevealed {
    pub owner: Pubkey,
    pub second: u8,
}

#[event]
pub struct RoundSettled {
    pub owner: Pubkey,
    pub score_bps: u16,
    pub payout: u64,
}

#[event]
pub struct Claimed {
    pub owner: Pubkey,
    pub payout: u64,
}

#[error_code]
pub enum LineFiError {
    #[msg("Stake out of range")]
    BadStake,
    #[msg("Line must be 60 positive prices")]
    BadLine,
    #[msg("House cannot cover this payout")]
    HouseTooSmall,
    #[msg("Position is not in the right state")]
    WrongStatus,
    #[msg("Not your position")]
    WrongOwner,
    #[msg("Price feed is not the MagicBlock SOL/USD oracle")]
    BadOracle,
    #[msg("Oracle price is stale")]
    StalePrice,
    #[msg("Crank PDA does not match this round")]
    BadCrank,
    #[msg("Round is still running")]
    RoundRunning,
    #[msg("Only the owner or their session key can start this round")]
    NotStarter,
    #[msg("All 60 seconds are recorded")]
    RoundOver,
    #[msg("Waiting for the VRF Wild Second")]
    WildPending,
    #[msg("Position must be delegated to the MagicBlock validator")]
    BadValidator,
    #[msg("Payout exceeds the maximum for this stake")]
    PayoutTooHigh,
    #[msg("Withdrawal would leave the house unable to cover open positions")]
    HouseLocked,
}
