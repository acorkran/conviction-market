"use client";

import Link from "next/link";

const CONTRACT_URL =
  "https://amoy.polygonscan.com/address/0x2Eec6C230420Db93e0843Be603b5EbcB89F261d9";
const USDC_URL =
  "https://amoy.polygonscan.com/address/0x41E94Eb019C0762f9Bfcf9Fb1E58725BfB0e7582";
const REPO_URL = "https://github.com/acorkran/conviction-market";

export default function MarketingHomeContent() {
  return (
    <div className="space-y-16">
      {/* Hero */}
      <div className="text-center py-12 sm:py-16 px-4 sm:px-0">
        <h1 className="text-4xl sm:text-5xl md:text-7xl font-bold text-white mb-4 tracking-tight">
          Verum
        </h1>
        <p className="text-base sm:text-lg md:text-xl text-gray-500 mb-4 sm:mb-6 font-mono">
          A prediction market experiment. A finished one.
        </p>
        <p className="text-lg sm:text-xl md:text-2xl text-gray-400 max-w-3xl mx-auto mb-6 sm:mb-8 leading-relaxed">
          I built a machine to test whether you can buy your way into being
          right. This is the whole story, including the part where I looked at
          it clearly and decided not to launch it.
        </p>
        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 justify-center">
          <Link
            href="/app"
            className="px-6 sm:px-8 py-3 sm:py-4 bg-white text-black rounded-lg font-medium hover:bg-gray-200 transition text-base sm:text-lg flex items-center justify-center gap-2 min-h-[48px]"
          >
            See it running
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
            </svg>
          </Link>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="px-6 sm:px-8 py-3 sm:py-4 bg-transparent text-gray-400 rounded-lg font-medium hover:text-white border border-gray-700 hover:border-gray-500 transition text-base sm:text-lg min-h-[48px] flex items-center justify-center"
          >
            Read the code
          </a>
        </div>
      </div>

      {/* Status Badge */}
      <div className="flex justify-center">
        <div className="inline-flex items-center gap-2 px-4 py-2 bg-gray-900 rounded-full border border-gray-800">
          <span className="w-2 h-2 bg-gray-500 rounded-full" />
          <span className="text-gray-400 text-sm font-mono">
            Post-mortem · Prototype still live on Polygon Amoy testnet
          </span>
        </div>
      </div>

      {/* What it was */}
      <div className="space-y-4 px-4 sm:px-0 max-w-3xl mx-auto">
        <h2 className="text-xl sm:text-2xl font-bold text-white">What it was</h2>
        <p className="text-gray-400 text-base sm:text-lg leading-relaxed">
          Prediction markets get their authority from skin in the game. Real
          money on the line is supposed to make the odds honest. Verum was a
          machine that let one person pay a stranger to put that skin on for
          them.
        </p>
        <p className="text-gray-400 text-base sm:text-lg leading-relaxed">
          You put up 50 dollars and say "I will pay this to whoever holds 500
          dollars of the YES position on this market". Someone accepts, takes
          the position with their own money on Polymarket, and the contract
          checks the position really exists on-chain before it pays out. Verum
          never touches the market itself. It just coordinates and escrows.
        </p>
        <p className="text-gray-400 text-base sm:text-lg leading-relaxed">
          The real question underneath it was the interesting bit: if you can
          pay to move the odds, and people treat those odds as the truth, then
          were the odds ever measuring belief.. or just measuring who had the
          most money.
        </p>
      </div>

      {/* What was good */}
      <div className="space-y-6 px-4 sm:px-0">
        <h2 className="text-xl sm:text-2xl font-bold text-white text-center">
          What was good
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-6 max-w-4xl mx-auto">
          <div className="bg-gray-900/50 border border-gray-800 rounded-lg p-5 sm:p-6">
            <h3 className="text-green-500 font-mono text-xs sm:text-sm mb-2">THE QUESTION</h3>
            <p className="text-gray-400 text-sm sm:text-base leading-relaxed">
              It was a genuinely good one. Prediction markets are quietly
              becoming the thing people quote as fact. Asking how cheaply that
              can be nudged is worth asking, whatever the answer turns out to
              be.
            </p>
          </div>
          <div className="bg-gray-900/50 border border-gray-800 rounded-lg p-5 sm:p-6">
            <h3 className="text-green-500 font-mono text-xs sm:text-sm mb-2">IT ACTUALLY GOT BUILT</h3>
            <p className="text-gray-400 text-sm sm:text-base leading-relaxed">
              Not a mockup. Solidity contracts deployed and verifying real
              on-chain positions, a Next.js front end, a Graph subgraph
              indexing events, Telegram and Discord bots, an admin dashboard,
              and a security audit pass. One person.
            </p>
          </div>
          <div className="bg-gray-900/50 border border-gray-800 rounded-lg p-5 sm:p-6">
            <h3 className="text-green-500 font-mono text-xs sm:text-sm mb-2">THE SHAPE OF IT</h3>
            <p className="text-gray-400 text-sm sm:text-base leading-relaxed">
              The verification uses an adapter pattern, so Polymarket was just
              the first one. Kalshi or anything else with on-chain positions
              could slot in later without rewriting the core. I am still happy
              with how that part reads.
            </p>
          </div>
        </div>
      </div>

      {/* What was bad */}
      <div className="space-y-6 px-4 sm:px-0">
        <h2 className="text-xl sm:text-2xl font-bold text-white text-center">
          What was not good
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-6 max-w-4xl mx-auto">
          <div className="bg-gray-900/50 border border-gray-800 rounded-lg p-5 sm:p-6">
            <h3 className="text-orange-500 font-mono text-xs sm:text-sm mb-2">THE WORDING</h3>
            <p className="text-gray-400 text-sm sm:text-base leading-relaxed">
              I kept describing it in a way that made it sound like gambling, or
              like manipulation. A good idea explained badly just sounds like a
              bad idea, and I did that to myself for months.
            </p>
          </div>
          <div className="bg-gray-900/50 border border-gray-800 rounded-lg p-5 sm:p-6">
            <h3 className="text-orange-500 font-mono text-xs sm:text-sm mb-2">THE ONLY PROFITABLE USE</h3>
            <p className="text-gray-400 text-sm sm:text-base leading-relaxed">
              The version that reliably made money looked a lot like paying
              people to fake conviction so you could trade against it. That is
              market manipulation by another name, and prediction market
              contracts are regulated now. Not a line I want to stand on.
            </p>
          </div>
          <div className="bg-gray-900/50 border border-gray-800 rounded-lg p-5 sm:p-6">
            <h3 className="text-orange-500 font-mono text-xs sm:text-sm mb-2">NOBODY PAID</h3>
            <p className="text-gray-400 text-sm sm:text-base leading-relaxed">
              The clever half of the science (does moving the odds actually
              change the real outcome) is very hard to prove. The easy half
              (markets can be nudged with money) everyone already assumes. And
              no real customer ever put money down. A solution looking for a
              problem.
            </p>
          </div>
        </div>
      </div>

      {/* Why it did not launch */}
      <div className="bg-gradient-to-b from-gray-900 to-transparent rounded-lg p-6 sm:p-8 md:p-12 border border-gray-800 mx-4 sm:mx-0">
        <h2 className="text-xl sm:text-2xl font-bold text-white mb-6 text-center">
          Why it did not launch
        </h2>
        <p className="text-gray-300 text-lg sm:text-xl text-center max-w-3xl mx-auto leading-relaxed">
          Honestly? The version that was legal was not that interesting, and the
          version that was interesting was not something I wanted to put my name
          to.
        </p>
        <p className="text-gray-500 text-base sm:text-lg text-center max-w-3xl mx-auto leading-relaxed mt-4">
          So I stopped. No rug, no drama, no burnout excuse. I sat down, asked
          myself the hard questions I should have asked at the start, and
          decided the juice was not worth the squeeze. Knowing when to put
          something down is a skill too.
        </p>
      </div>

      {/* What I learned */}
      <div className="space-y-4 px-4 sm:px-0 max-w-3xl mx-auto">
        <h2 className="text-xl sm:text-2xl font-bold text-white">
          What I took away
        </h2>
        <ul className="space-y-4 text-gray-400 text-base sm:text-lg">
          <li className="flex items-start gap-3">
            <span className="text-gray-600 mt-1 font-mono">01</span>
            <span>
              Wording is load-bearing. The idea survived every hard question I
              threw at it. My explanation of it did not. That is on me, and it
              is fixable.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="text-gray-600 mt-1 font-mono">02</span>
            <span>
              Ideas are cheap. Finishing one is the rare part. This one I
              finished, all the way to a live deployment, and that is the win I
              am keeping.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="text-gray-600 mt-1 font-mono">03</span>
            <span>
              "Can it be built" and "should it be a business" are two different
              questions. I answered the first one yes. I should have asked the
              second one a lot earlier.
            </span>
          </li>
        </ul>
      </div>

      {/* It still runs */}
      <div className="space-y-6 px-4 sm:px-0">
        <div className="text-center">
          <h2 className="text-xl sm:text-2xl font-bold text-white">
            It still runs
          </h2>
          <p className="text-gray-500 text-sm sm:text-base max-w-2xl mx-auto mt-2">
            The prototype is live on the Polygon Amoy testnet. Nothing here
            touches real money. Have a poke around, it all works.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 max-w-3xl mx-auto">
          <Link
            href="/app"
            className="bg-gray-900/50 border border-gray-800 rounded-lg p-5 hover:border-gray-600 transition group"
          >
            <div className="text-white font-medium mb-1 flex items-center gap-2">
              The live app
              <span className="text-gray-600 group-hover:text-white transition">→</span>
            </div>
            <p className="text-gray-500 text-sm">
              Browse markets, place a bounty, take a position. The whole flow,
              on testnet.
            </p>
          </Link>
          <a
            href={CONTRACT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-gray-900/50 border border-gray-800 rounded-lg p-5 hover:border-gray-600 transition group"
          >
            <div className="text-white font-medium mb-1 flex items-center gap-2">
              The contract
              <span className="text-gray-600 group-hover:text-white transition">↗</span>
            </div>
            <p className="text-gray-500 text-sm">
              ConvictionMarket, deployed and verified on Amoy PolygonScan.
            </p>
          </a>
          <a
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="bg-gray-900/50 border border-gray-800 rounded-lg p-5 hover:border-gray-600 transition group"
          >
            <div className="text-white font-medium mb-1 flex items-center gap-2">
              The code
              <span className="text-gray-600 group-hover:text-white transition">↗</span>
            </div>
            <p className="text-gray-500 text-sm">
              Contracts, front end, subgraph and bots. All of it, on GitHub.
            </p>
          </a>
          <a
            href="/docs/WHITEPAPER.md"
            target="_blank"
            rel="noopener noreferrer"
            className="bg-gray-900/50 border border-gray-800 rounded-lg p-5 hover:border-gray-600 transition group"
          >
            <div className="text-white font-medium mb-1 flex items-center gap-2">
              The whitepaper
              <span className="text-gray-600 group-hover:text-white transition">↗</span>
            </div>
            <p className="text-gray-500 text-sm">
              The original thinking, warts and all.
            </p>
          </a>
        </div>
        <p className="text-center text-gray-600 text-xs font-mono">
          Test token:{" "}
          <a
            href={USDC_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-gray-400 transition"
          >
            TestUSDC on Amoy PolygonScan
          </a>
        </p>
      </div>

      {/* Who built this */}
      <div className="text-center py-10 sm:py-12 border-t border-gray-800 px-4 sm:px-0 max-w-2xl mx-auto">
        <p className="text-gray-400 text-base sm:text-lg leading-relaxed mb-6">
          One person built all of this. The contracts, the front end, the
          subgraph, the bots, the lot. If you need someone who can take a fuzzy
          idea and turn it into a working, deployed, honest thing.. that is the
          part I am good at. The code is right there. Have a look and judge for
          yourself.
        </p>
        <a
          href={REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-6 sm:px-8 py-3 sm:py-4 bg-white text-black rounded-lg font-medium hover:bg-gray-200 transition text-base sm:text-lg min-h-[48px]"
        >
          See the code on GitHub
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
          </svg>
        </a>
      </div>
    </div>
  );
}
