use anchor_lang::prelude::*;
use mpl_core::instructions::CreateV2CpiBuilder;
use mpl_core::types::{Attribute, Attributes, Plugin, PluginAuthority, PluginAuthorityPair};

use crate::state::{Position, POINTS};

pub const CARD_URI_BASE: &str = "https://linefi-solana.vercel.app/api/card/";

fn dirs(prices: &[i64; POINTS]) -> String {
    prices
        .windows(2)
        .map(|w| match (w[0], w[1]) {
            (0, _) | (_, 0) => '?',
            (a, b) if b > a => 'U',
            (a, b) if b < a => 'D',
            _ => '-',
        })
        .collect()
}

fn attr(key: &str, value: String) -> Attribute {
    Attribute { key: key.to_string(), value }
}

/// Mints the round's Line Card (Metaplex Core) to the player: drawn line vs. real SOL, score, Wild Second.
pub fn mint_line_card<'info>(
    core_program: &AccountInfo<'info>,
    asset: &AccountInfo<'info>,
    user: &AccountInfo<'info>,
    house: &AccountInfo<'info>,
    system_program: &AccountInfo<'info>,
    pos: &Position,
) -> Result<()> {
    let round = pos.games + 1;
    let attributes = vec![
        attr("round", round.to_string()),
        attr("score_bps", pos.score_bps.to_string()),
        attr("stake", pos.stake.to_string()),
        attr("payout", pos.payout.to_string()),
        attr("wild_second", pos.wild.to_string()),
        attr("open_price", pos.actual[0].to_string()),
        attr("drawn", dirs(&pos.line)),
        attr("market", dirs(&pos.actual)),
    ];
    CreateV2CpiBuilder::new(core_program)
        .asset(asset)
        .payer(user)
        .owner(Some(user))
        .update_authority(Some(house))
        .system_program(system_program)
        .name(format!("LineFi Line #{} · {}%", round, pos.score_bps / 100))
        .uri(format!("{}{}", CARD_URI_BASE, asset.key()))
        .plugins(vec![PluginAuthorityPair {
            plugin: Plugin::Attributes(Attributes { attribute_list: attributes }),
            authority: Some(PluginAuthority::UpdateAuthority),
        }])
        .invoke()?;
    Ok(())
}
