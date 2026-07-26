# Verum

> A prediction market experiment. A finished one.

I built a machine to test whether you can buy your way into being right. This
is the whole story, including the part where I looked at it clearly and decided
not to launch it.

**Status:** post-mortem. The prototype is still live on the Polygon Amoy
testnet, so you can poke at the real thing.

- Live site: https://verum.cx
- The app (testnet): https://verum.cx/app
- The contract, deployed and verified: [ConvictionMarket on Amoy PolygonScan](https://amoy.polygonscan.com/address/0x2Eec6C230420Db93e0843Be603b5EbcB89F261d9)

---

## What it was

Prediction markets get their authority from skin in the game. Real money on the
line is supposed to make the odds honest. Verum was a machine that let one
person pay a stranger to put that skin on for them.

You put up 50 dollars and say "I will pay this to whoever holds 500 dollars of
the YES position on this market". Someone accepts, takes the position with their
own money on Polymarket, and the contract checks the position really exists
on-chain before it pays out. Verum never touches the market itself. It just
coordinates and escrows.

The real question underneath it was the interesting bit: if you can pay to move
the odds, and people treat those odds as the truth, then were the odds ever
measuring belief.. or just measuring who had the most money.

## What was good

- **The question was a good one.** Prediction markets are quietly becoming the
  thing people quote as fact. Asking how cheaply that can be nudged is worth
  asking, whatever the answer turns out to be.
- **It actually got built.** Not a mockup. Solidity contracts deployed and
  verifying real on-chain positions, a Next.js front end, a Graph subgraph
  indexing events, a Telegram bot, an admin dashboard, and a security audit
  pass. One person.
- **The shape of it.** Position verification uses an adapter pattern, so
  Polymarket was just the first one. Kalshi or anything else with on-chain
  positions could slot in later without rewriting the core. I am still happy
  with how that part reads.

## What was not good

- **The wording.** I kept describing it in a way that made it sound like
  gambling, or like manipulation. A good idea explained badly just sounds like a
  bad idea, and I did that to myself for months.
- **The only profitable use.** The version that reliably made money looked a lot
  like paying people to fake conviction so you could trade against it. That is
  market manipulation by another name, and prediction market contracts are
  regulated now. Not a line I want to stand on.
- **Nobody paid.** The clever half of the science (does moving the odds actually
  change the real outcome) is very hard to prove. The easy half (markets can be
  nudged with money) everyone already assumes. And no real customer ever put
  money down. A solution looking for a problem.

## Why it did not launch

Honestly? The version that was legal was not that interesting, and the version
that was interesting was not something I wanted to put my name to. So I stopped.
No rug, no drama, no burnout excuse. I sat down, asked myself the hard questions
I should have asked at the start, and decided the juice was not worth the
squeeze. Knowing when to put something down is a skill too.

## What I took away

1. Wording is load-bearing. The idea survived every hard question thrown at it.
   My explanation of it did not. That is on me, and it is fixable.
2. Ideas are cheap. Finishing one is the rare part. This one I finished, all the
   way to a live deployment, and that is the win I am keeping.
3. "Can it be built" and "should it be a business" are two different questions.
   I answered the first one yes. I should have asked the second one a lot
   earlier.

---

## What is in this repo

```
contracts/     Solidity contracts (Foundry). The core protocol + Polymarket adapter.
frontend/      Next.js + wagmi + RainbowKit. Marketing site and the testnet app.
subgraph/      The Graph indexer for on-chain bounty events.
bot-telegram/  Telegram bot for notifications and FAQ.
backend/       UMA attestation service.
```

## The core contract, in short

```
ConvictionMarket.sol
  createBounty()  Sponsor deposits USDC for a specific market + position.
  acceptBounty()  Someone takes the position with their own capital.
  claimBounty()   After a holding period, the contract verifies the position
                  on-chain (CTF.balanceOf) and pays out, minus a small fee.
  cancelBounty()  Sponsor refund if nobody accepted.
  expireBounty()  Anyone can trigger after the deadline.
```

## Running it yourself

```bash
# Contracts
cd contracts
forge install
forge build
forge test

# Frontend
cd frontend
npm install
npm run dev
```

Copy any `.env.example` to `.env` and fill in your own values. Nothing in here
uses real money.. it all points at the Polygon Amoy testnet.

## License

MIT. See [LICENSE](LICENSE).
