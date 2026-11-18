---
title: "Vertical Spreads: Defining Your Risk While Trading Direction"
category: Options Strategies
level: Intermediate
excerpt: "Vertical spreads trade some upside for a known, capped maximum loss. Here's how debit and credit spreads work, and when each makes sense."
image_search: "https://unsplash.com/s/photos/stock-market-strategy"
image_search_alt: "https://www.pexels.com/search/trading%20strategy/"
---

# Vertical Spreads: Defining Your Risk While Trading Direction

Buying a single call or put gives you a directional bet with unknown time-decay and volatility exposure attached. A vertical spread — buying one option and selling another at a different strike, same expiration — trims away some of that uncertainty in exchange for a capped profit potential.

## Debit Spreads: Paying to Reduce Cost and Risk

A **bull call debit spread** means buying a call at a lower strike and selling a call at a higher strike, same expiration. You pay a net premium (a "debit"), but less than you'd pay for the long call alone, because the premium collected from the short call offsets part of the cost.

- **Max profit:** the difference between strikes, minus the net debit paid — reached if the stock finishes at or above the higher strike.
- **Max loss:** the net debit paid — reached if the stock finishes at or below the lower strike.

The trade-off versus a plain long call: you give up unlimited upside (capped at the short strike) in exchange for a lower cost and reduced sensitivity to time decay and falling implied volatility, since you're short an option too.

A **bear put debit spread** is the mirror image for a bearish view: buy a put at a higher strike, sell a put at a lower strike.

## Credit Spreads: Collecting Premium, Defining Your Risk

A **bull put credit spread** means selling a put at a higher strike and buying a put at a lower strike, same expiration — you collect a net premium (a "credit") up front. This is a defined-risk way to express a bullish or neutral view without needing the stock to actually rise — you profit as long as the stock stays above the short strike through expiration.

- **Max profit:** the net credit received — reached if the stock finishes at or above the higher (short) strike.
- **Max loss:** the difference between strikes, minus the credit received — reached if the stock finishes at or below the lower (long) strike.

A **bear call credit spread** is the mirror image for a bearish-to-neutral view: sell a call at a lower strike, buy a call at a higher strike.

## Why Traders Choose Spreads Over Single Options

1. **Defined, known maximum loss** from the moment you enter — no surprises.
2. **Lower cost** (for debit spreads) than an outright long option, since the short leg partially finances the long leg.
3. **Reduced volatility exposure** — because you're long one option and short another, a drop in implied volatility affects both legs, partially canceling out, unlike a naked long option that's fully exposed to IV collapse.
4. **Margin efficiency** for credit spreads — the defined risk means brokers require far less capital than selling a naked option.

## What You Give Up

Spreads cap your profit at a known maximum, no matter how far the stock moves beyond your strikes. A trader with very high conviction in a large move might prefer a single long option for uncapped upside; a trader looking for a more probabilistically favorable, risk-defined trade typically prefers the spread.

## Picking Strikes: Width and Probability

Wider strike spacing increases both max profit and max loss; narrower spacing reduces both along with the cost. Many traders choose their short strike based on the option's delta as a rough probability gauge (e.g., selling a put around a 0.20–0.30 delta for a credit spread aiming for a reasonably high probability of profit) and then select the long strike width based on how much capital and risk they're comfortable allocating to the trade.
