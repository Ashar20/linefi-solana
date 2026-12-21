use crate::state::POINTS;

pub const WILD_WEIGHT: u32 = 5;
pub const BPS: u64 = 10_000;
pub const HOUSE_EDGE_BPS: u128 = 300;

fn dir(a: i64, b: i64) -> i8 {
    (b - a).signum() as i8
}

/// Some(hit) when the market moved in second `t`; None when it was flat (not counted).
/// A second with no recorded price counts as a miss, so stopping a round early never helps.
pub fn step_outcome(line: &[i64; POINTS], actual: &[i64; POINTS], t: usize) -> Option<bool> {
    if actual[t - 1] == 0 || actual[t] == 0 {
        return Some(false);
    }
    let real = dir(actual[t - 1], actual[t]);
    (real != 0).then(|| dir(line[t - 1], line[t]) == real)
}

/// Share of market moves called correctly, with the Wild Second counted 5x. Flat market → 5000 (stake back).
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
    fn flat_market_refunds() {
        let flat = arr(|_| 100);
        let up = arr(|i| 100 + i as i64);
        let s = weighted_score_bps(&up, &flat, 9);
        assert_eq!(s, 5_000);
        assert_eq!(payout_for(1_000, s), 970);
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
    fn unrecorded_seconds_count_as_misses() {
        let mut real = arr(|i| 100 + i as i64);
        for v in real.iter_mut().skip(30) {
            *v = 0;
        }
        let line = arr(|i| 100 + i as i64);
        assert_eq!(weighted_score_bps(&line, &real, 45), (29 * 10_000 / 63) as u16);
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
