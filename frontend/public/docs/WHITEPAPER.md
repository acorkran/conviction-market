# Verum

## A Conviction Market for Prediction Markets

*Truth, as revealed by incentives.*

---

## Abstract

Prediction markets claim epistemic authority through "skin in the game" — participants with capital at risk produce more accurate forecasts than polls or pundits.

Verum asks a simple question: **what if that skin can be subsidized?**

**Sponsors** deposit incentives for specific prediction market positions. **Expressors** accept incentives by taking verified positions on platforms like Polymarket. The protocol verifies position ownership on-chain and releases payments after a holding period.

Verum does not operate as a prediction market. We do not accept bets, resolve outcomes, or hold positions. We are a coordination layer that makes conviction legible.

---

## The Experiment

### The Question

What happens to truth when conviction is subsidized?

When someone takes a $1,000 YES position, markets interpret this as $1,000 of conviction. But if that position is subsidized by a $500 incentive, the effective risk drops to $500 while the position size remains $1,000. The market sees conviction; the reality is conviction plus coordination.

### Why It Matters

Prediction markets are increasingly cited as authoritative:
- Journalists reference them as forecasts
- Policymakers use them in decision-making
- Researchers treat them as ground truth

If the "skin in the game" signal can be systematically subsidized, the epistemic authority of prediction markets rests on shakier ground than assumed.

### Two Outcomes

**If incentives fail to move markets:** Prediction markets are robust. Exogenous capital cannot distort signal. The distributed belief thesis holds.

**If incentives move markets:** Prediction market odds reflect capital allocation, not decentralized belief. Important to know either way.

Either outcome is informative. We are not rooting for either result.

---

## The Protocol

Verum is a coordination layer for position incentives — not a prediction market.

### Mechanism

1. **Sponsor** — Deposit USDC specifying market, position, and minimum stake required
2. **Accept** — Expressor claims incentive, commits to taking the position
3. **Position** — Expressor acquires outcome tokens on Polymarket
4. **Verify** — Contract verifies on-chain CTF token balance
5. **Hold** — Maintain position through holding period
6. **Claim** — Expressor receives incentive minus protocol fee

### Position Verification

Verification occurs through on-chain queries to the Conditional Token Framework:
- No oracle required
- Single contract call
- Anyone can verify independently

### Fee Structure

Base protocol fee: 3%

Fee tiers available based on ConvictionPoints (CP) accumulation, ranging from 3% down to 1% for high-volume participants.

---

## What Verum Is

- A coordination layer for position incentives
- An open experiment in market epistemology
- Infrastructure making conviction legible

## What Verum Is Not

- A prediction market (we do not create markets)
- A trading platform (we never take positions)
- An oracle (we verify, not resolve)

---

## The Positioning

Verum follows precedent established by governance incentive protocols like Votium and Hidden Hand, which coordinate vote incentives in DeFi governance. We apply the same abstraction to prediction markets.

| Layer | Function | Example |
|-------|----------|---------|
| Events | Things that happen | BTC price, elections |
| Prediction Markets | Let users express conviction on events | Polymarket, Kalshi |
| **Verum** | Let users place incentives on positions | This protocol |

We operate one abstraction removed. We never predict. We coordinate.

---

## Conclusion

Verum does not claim to reveal truth.

**Verum reveals incentives.**

Explicit coordination infrastructure improves upon hidden influence channels. Making incentive flows transparent and observable benefits all market participants. Whatever prediction markets are measuring — belief, capital, or some mixture — deserves examination.

The experiment has begun.

---

*Version 2.0 | January 2026*

**Network:** Polygon Amoy (Testnet)

**Disclaimer:** This document is for informational purposes only and does not constitute investment or legal advice. Verum is an experimental protocol. Use at your own risk.
