use crate::state::POINTS;

pub const WILD_WEIGHT: u32 = 5;
pub const BPS: u64 = 10_000;
pub const HOUSE_EDGE_BPS: u128 = 300;

fn dir(a: i64, b: i64) -> i8 {
    (b - a).signum() as i8
}

/// Some(hit) when the market moved in second `t`; None when it was flat or a price is missing (not counted).
/// Ticks are fired by the crank, not the player, so a missed second never counts against anyone.
pub fn step_outcome(line: &[i64; POINTS], actual: &[i64; POINTS], t: usize) -> Option<bool> {
    if actual[t - 1] == 0 || actual[t] == 0 {
        return None;
    }
    let real = dir(actual[t - 1], actual[t]);
    (real != 0).then(|| dir(line[t - 1], line[t]) == real)
}

/// Score and payout for a finished round. Nothing counted (flat market) → exactly the stake back.
pub fn settle_round(line: &[i64; POINTS], actual: &[i64; POINTS], wild: usize, stake: u64) -> (u16, u64) {
    let counted = (1..POINTS).any(|t| step_outcome(line, actual, t).is_some());
    let score = weighted_score_bps(line, actual, wild);
    (score, if counted { payout_for(stake, score) } else { stake })
}

/// Most a round can pay: every move called.
pub fn max_payout(stake: u64) -> u64 {
    payout_for(stake, BPS as u16)
}

/// Share of market moves called correctly, with the Wild Second counted 5x.
pub fn weighted_score_bps(line: &[i64; POINTS], actual: &[i64; POINTS], wild: usize) -> u16 {
    let (mut hit, mut total) = (0u32, 0u32);
    for t in 1..POINTS {
        if let Some(ok) = step_outcome(line, actual, t) {
            let w = if t == wild { WILD_WEIGHT } else { 1 };
            total += w;
            if ok {
                hit += w;
            }
        }
    }
    if total == 0 {
        return (BPS / 2) as u16;
    }
    (hit as u64 * BPS / total as u64) as u16
}

/// 100% of moves called pays 1.94x, ~51.5% is break-even, 0% = 0 (3% house edge).
pub fn payout_for(stake: u64, score_bps: u16) -> u64 {
    let bps = BPS as u128;
    (stake as u128 * 2 * score_bps as u128 * (bps - HOUSE_EDGE_BPS) / (bps * bps)) as u64
}

/// MagicBlock ephemeral oracle / Pyth PriceUpdateV2 layout: price i64 @73, publish_time i64 @93.
pub fn parse_price_update(data: &[u8]) -> Option<(i64, i64)> {
    let price = i64::from_le_bytes(data.get(73..81)?.try_into().ok()?);
    let publish_time = i64::from_le_bytes(data.get(93..101)?.try_into().ok()?);
    (price > 0).then_some((price, publish_time))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn arr(f: impl Fn(usize) -> i64) -> [i64; POINTS] {
        core::array::from_fn(f)
    }

    #[test]
    fn perfect_call_doubles() {
        let up = arr(|i| 100 + i as i64);
        let s = weighted_score_bps(&up, &up, 7);
        assert_eq!(s, 10_000);
        assert_eq!(payout_for(1_000, s), 1_940);
    }

    #[test]
    fn opposite_call_loses_all() {
        let up = arr(|i| 100 + i as i64);
        let down = arr(|i| 200 - i as i64);
        assert_eq!(payout_for(1_000, weighted_score_bps(&down, &up, 3)), 0);
    }

    #[test]
    fn flat_market_refunds_stake() {
        let flat = arr(|_| 100);
        let up = arr(|i| 100 + i as i64);
        assert_eq!(settle_round(&up, &flat, 9, 1_000), (5_000, 1_000));
        assert_eq!(max_payout(1_000), 1_940);
    }

    #[test]
    fn wild_second_counts_five_times() {
        let up = arr(|i| 100 + i as i64);
        let mut line = arr(|i| 200 - i as i64);
        line[10] = line[9] + 1; // only second 10 called right
        assert_eq!(weighted_score_bps(&line, &up, 10), (5 * 10_000 / 63) as u16);
        assert_eq!(weighted_score_bps(&line, &up, 11), (10_000 / 63) as u16);
    }

    #[test]
    fn flat_seconds_are_skipped() {
        let mut real = arr(|i| 100 + i as i64);
        real[5] = real[4];
        let line = arr(|i| 100 + i as i64);
        assert_eq!(step_outcome(&line, &real, 5), None);
        assert_eq!(step_outcome(&line, &real, 6), Some(true));
    }

    #[test]
    fn unrecorded_seconds_are_skipped() {
        let mut real = arr(|i| 100 + i as i64);
        real[20] = 0;
        let mut line = arr(|i| 200 - i as i64);
        line[30] = line[29] + 1; // only second 30 called right
        assert_eq!(step_outcome(&line, &real, 20), None);
        assert_eq!(step_outcome(&line, &real, 21), None);
        // 57 counted seconds, one hit
        assert_eq!(weighted_score_bps(&line, &real, 45), (10_000 / 61) as u16);
        assert_eq!(settle_round(&line, &real, 45, 1_000).1, payout_for(1_000, (10_000 / 61) as u16));
    }

    #[test]
    fn parses_oracle_bytes() {
        let mut d = vec![0u8; 144];
        d[73..81].copy_from_slice(&5_918_810_130i64.to_le_bytes());
        d[93..101].copy_from_slice(&1_797_836_193i64.to_le_bytes());
        assert_eq!(parse_price_update(&d), Some((5_918_810_130, 1_797_836_193)));
        assert_eq!(parse_price_update(&d[..80]), None);
    }
}
