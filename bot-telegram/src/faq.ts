// FAQ Database for Verum Telegram Bot
// Each entry has keywords to match and a response

export interface FAQEntry {
  id: string;
  keywords: string[];       // Words/phrases that trigger this FAQ
  patterns?: RegExp[];      // Optional regex patterns for more complex matching
  question: string;         // The canonical question
  answer: string;           // The response (HTML formatted)
  category: 'general' | 'bounties' | 'technical' | 'tokenomics' | 'security';
}

export const FAQ_DATABASE: FAQEntry[] = [
  // ============ GENERAL ============
  {
    id: 'what-is-verum',
    keywords: [
      'what is verum', 'what\'s verum', 'explain verum', 'about verum', 'verum protocol',
      'what is this', 'whats this', 'what\'s this', 'this project', 'about this project',
      'what does this do', 'what do you do', 'tell me about', 'explain this', 'what is it',
      'what\'s this about', 'whats this about', 'project about', 'how does this work',
      'wtf is this', 'wtf this', 'tf is this', 'wth is this', 'the hell is this',
      'what the hell', 'what the fuck', 'eli5', 'explain like', 'new here',
      'just joined', 'whats going on', 'what\'s going on', 'what goes on here',
      'why am i here', 'what am i looking at', 'someone explain', 'can someone explain',
      'what y\'all do', 'what yall do', 'what do y\'all', 'what do yall',
      'what u do', 'what you do', 'wut is this', 'wat is this', 'wats this',
      'huh', 'confused', 'lost', 'help me understand', 'don\'t understand',
      'dont get it', 'don\'t get it', 'what\'s the point', 'whats the point',
    ],
    patterns: [
      /what('s| is) verum/i, /explain.*verum/i, /what('s| is) this/i, /this project/i,
      /tell me about/i, /wtf/i, /wth/i, /the (hell|fuck|heck)/i, /eli5/i,
      /just joined/i, /new here/i, /someone explain/i, /help me understand/i,
    ],
    question: 'What is Verum?',
    answer: `<b>Verum is a conviction market for prediction markets.</b>

Think of it as "Votium for prediction markets" — a coordination layer that lets people pay others to take positions.

<b>How it works:</b>
1️⃣ <b>Sponsors</b> deposit bounties for specific positions
2️⃣ <b>Expressors</b> take those positions on Polymarket
3️⃣ <b>Protocol</b> verifies the position on-chain
4️⃣ <b>Payout</b> released after holding period

We're testing: <i>What happens to prediction market odds when conviction can be subsidized?</i>

🔗 Learn more: verum.cx`,
    category: 'general',
  },
  {
    id: 'not-prediction-market',
    keywords: ['prediction market', 'betting', 'gambling', 'bet on', 'wager'],
    patterns: [/is.*verum.*(prediction|betting|gambling)/i, /verum.*bet/i],
    question: 'Is Verum a prediction market?',
    answer: `<b>No, Verum is NOT a prediction market.</b>

We don't:
❌ Take bets
❌ Resolve outcomes
❌ Hold positions
❌ Create markets

We DO:
✅ Match sponsors with expressors
✅ Escrow bounty payments
✅ Verify positions on external platforms
✅ Release payments after verification

<i>Verum is a coordination layer one abstraction removed from prediction markets.</i>`,
    category: 'general',
  },
  {
    id: 'how-to-start',
    keywords: ['how to start', 'get started', 'how do i', 'begin', 'first steps', 'new here', 'newbie', 'beginner'],
    patterns: [/how.*(start|begin|use)/i, /get.*started/i],
    question: 'How do I get started?',
    answer: `<b>Getting Started with Verum</b>

<b>As an Expressor (earn bounties):</b>
1️⃣ Connect wallet at app.verum.cx
2️⃣ Browse open bounties
3️⃣ Find one matching a position you hold (or want to take)
4️⃣ Accept the bounty
5️⃣ Take the position on Polymarket
6️⃣ Claim after 1-hour holding period

<b>As a Sponsor (create bounties):</b>
1️⃣ Connect wallet at app.verum.cx
2️⃣ Click "Create Bounty"
3️⃣ Search for a Polymarket market
4️⃣ Set position, amount, and stake requirement
5️⃣ Deposit USDC

🔗 Start now: app.verum.cx`,
    category: 'general',
  },
  {
    id: 'who-can-use',
    keywords: [
      'who can use', 'can anybody use', 'can anyone use', 'anyone can use',
      'is it open', 'is it public', 'can i use', 'how do i join', 'how to join',
      'who is this for', 'who is it for', 'can i participate', 'open to everyone',
      'permissionless', 'do i need', 'requirements', 'eligible', 'eligibility',
    ],
    patterns: [/can (i|anyone|anybody|we) use/i, /who can (use|join|participate)/i, /is it (open|public)/i],
    question: 'Who can use Verum?',
    answer: `<b>Verum is open to everyone!</b>

<b>Requirements:</b>
✅ A crypto wallet (MetaMask, etc.)
✅ Some MATIC for gas fees
✅ USDC to create or accept bounties

<b>No KYC required.</b> Verum is permissionless — anyone with a wallet can:
• Create bounties (sponsors)
• Accept bounties (expressors)
• Browse and track markets

<b>Get started:</b>
1. Go to app.verum.cx
2. Connect your wallet
3. Start exploring bounties!

<i>Currently on Polygon Amoy testnet. Use test USDC.</i>`,
    category: 'general',
  },
  {
    id: 'why-use-verum',
    keywords: [
      'why would i', 'why should i', 'why use', 'what\'s in it for me', 'whats in it for me',
      'benefits', 'advantage', 'why bother', 'what do i get', 'what\'s the benefit',
      'why would anyone', 'why should anyone', 'value prop', 'sell me on',
      'convince me', 'why care', 'should i care', 'worth it', 'is it worth',
    ],
    patterns: [/why (would|should) (i|anyone|we)/i, /what('s| is) in it for/i, /worth (it|my time)/i],
    question: 'Why would I want to use Verum?',
    answer: `<b>What's in it for you?</b>

<b>For Expressors (earn money):</b>
💰 Get paid to take positions you might take anyway
💰 Earn bounties on top of your trading profits
💰 Build reputation and unlock lower fees
💰 Stack daily streaks for bonus points

<b>For Sponsors (influence markets):</b>
📊 Incentivize positions on prediction markets
📊 Test market robustness to external capital
📊 Coordinate conviction without taking positions yourself
📊 Research tool for market behavior

<b>Example:</b>
Someone offers $50 to hold $500 YES on a market.
You take the position → hold 1 hour → claim $50.
That's 10% ROI just for holding a position.

<i>It's like getting paid to have an opinion.</i>`,
    category: 'general',
  },
  {
    id: 'risks',
    keywords: [
      'risk', 'risks', 'dangerous', 'danger', 'safe', 'unsafe', 'lose money',
      'what if', 'downside', 'downsides', 'catch', 'whats the catch', 'what\'s the catch',
      'too good', 'scam', 'rug', 'rugpull', 'legit', 'legitimate', 'trust',
      'can i lose', 'will i lose', 'lose my money', 'get rekt', 'rekt',
    ],
    patterns: [/what('s| are the| is the) risk/i, /is (it|this) safe/i, /can i lose/i, /too good to be true/i],
    question: 'What are the risks?',
    answer: `<b>Risks to understand:</b>

<b>For Expressors:</b>
⚠️ <b>Market risk:</b> Your position can lose value while you hold it
⚠️ <b>Timing risk:</b> Must hold for 1 hour — can't exit early
⚠️ <b>Smart contract risk:</b> Bugs could affect funds (testnet only for now)
⚠️ <b>Missed claim:</b> If you don't claim before expiry, bounty forfeits

<b>For Sponsors:</b>
⚠️ <b>No guarantee:</b> Bounty may not be accepted
⚠️ <b>Refund delay:</b> Must wait for expiry to cancel unclaimed bounties

<b>General:</b>
⚠️ <b>Testnet:</b> Currently on testnet — use test funds only
⚠️ <b>Not audited:</b> External audit planned before mainnet
⚠️ <b>New protocol:</b> Early stage software

<b>Mitigations:</b>
✅ Start small, learn the flow
✅ Only use funds you can afford to lose
✅ Verify transactions before signing

<i>DYOR — this is experimental software.</i>`,
    category: 'general',
  },
  {
    id: 'why-verum',
    keywords: ['why verum', 'purpose', 'point of', 'reason', 'goal', 'mission'],
    patterns: [/why.*(verum|exist|build)/i, /(purpose|goal|mission)/i],
    question: 'Why does Verum exist?',
    answer: `<b>Verum is an experiment in market epistemology.</b>

Prediction markets claim epistemic authority from "skin in the game." But what if conviction can be purchased?

<b>The experiment:</b>
• If bounties DON'T move odds → Markets are robust ✅
• If bounties DO move odds → Odds were just capital allocation

<i>Either outcome is informative.</i>

We're not trying to manipulate markets. We're testing whether they CAN be influenced by exogenous capital — important to know either way.`,
    category: 'general',
  },

  // ============ BOUNTIES ============
  {
    id: 'what-is-bounty',
    keywords: ['what is bounty', 'bounty mean', 'define bounty', 'bounty explained'],
    patterns: [/what('s| is).*bounty/i],
    question: 'What is a bounty?',
    answer: `<b>A bounty is a reward offered for taking a specific position.</b>

<b>Components:</b>
• <b>Amount:</b> USDC reward for completing
• <b>Position:</b> YES or NO on a specific market
• <b>Min Stake:</b> Minimum position size required
• <b>Expiry:</b> Deadline to accept
• <b>Type:</b> New Position or Holding

<b>Example:</b>
"$50 bounty for holding $500 YES on 'Will BTC hit $100k by March?'"

Means: Take a $500 YES position, hold for 1 hour, earn $50.`,
    category: 'bounties',
  },
  {
    id: 'bounty-types',
    keywords: ['bounty type', 'new position', 'holding', 'type difference', 'position type'],
    patterns: [/(new position|holding).*(bounty|type)/i, /type.*bounty/i],
    question: 'What are the different bounty types?',
    answer: `<b>Verum has two bounty types:</b>

<b>1️⃣ New Position</b>
• Must acquire position AFTER accepting bounty
• Prevents using pre-existing positions
• Higher security against gaming

<b>2️⃣ Holding</b>
• Can use existing position
• Just need to hold min stake at claim time
• Similar to Votium-style bribes

<i>Sponsors choose the type when creating bounties.</i>`,
    category: 'bounties',
  },
  {
    id: 'claim-bounty',
    keywords: ['claim bounty', 'how to claim', 'get paid', 'receive payment', 'collect bounty'],
    patterns: [/claim.*bounty/i, /how.*(claim|paid|collect)/i],
    question: 'How do I claim a bounty?',
    answer: `<b>Claiming a Bounty</b>

<b>Steps:</b>
1️⃣ Accept an open bounty on verum.cx
2️⃣ Go to Polymarket and take the required position
3️⃣ Wait 1 hour (holding period)
4️⃣ Return to Verum and click "Claim"
5️⃣ Contract verifies your position on-chain
6️⃣ Receive payout (minus 3% protocol fee)

<b>Requirements:</b>
• Hold minimum stake at claim time
• Position must match bounty (YES/NO)
• Holding period must have passed

⚠️ If you sell your position before claiming, the bounty fails!`,
    category: 'bounties',
  },
  {
    id: 'roi-meaning',
    keywords: ['roi', 'return on investment', 'roi mean', 'roi calculation', 'how roi'],
    patterns: [/roi/i, /return on investment/i],
    question: 'What does ROI mean on bounties?',
    answer: `<b>ROI = Return on Investment</b>

<b>Formula:</b>
<code>ROI% = (Net Payout / Required Stake) × 100</code>

<b>Example:</b>
• Bounty: $50
• Protocol fee: 3% ($1.50)
• Net payout: $48.50
• Required stake: $500
• ROI: 9.7%

<b>Color coding:</b>
🟢 Green: >5% ROI (good deal)
🟡 Yellow: 2-5% ROI (moderate)
⚪ Gray: <2% ROI (low return)

<i>Higher ROI = better opportunity for expressors.</i>`,
    category: 'bounties',
  },

  // ============ TOKENOMICS ============
  {
    id: 'verum-points',
    keywords: ['verum points', 'vp', 'points', 'conviction points', 'cp'],
    patterns: [/(verum|conviction).*points/i, /\bvp\b/i],
    question: 'What are Verum Points (VP)?',
    answer: `<b>Verum Points (VP)</b>

VP is our reputation/rewards token earned by claiming bounties.

<b>How to earn:</b>
• Claim bounties → Earn VP
• Daily streaks → Multiplier bonus (up to 4x)
• Higher bounty value = more VP

<b>Benefits:</b>
• <b>Lower fees:</b> More VP = lower protocol fee
• <b>Leaderboard:</b> Compete for top spots
• <b>Discord perks:</b> Special roles for top hunters

<b>Fee Tiers:</b>
• Base: 3%
• Bronze (15K VP): 2.75%
• Silver (75K VP): 2.5%
• Gold (150K VP): 2.25%
• Platinum (400K VP): 2%
• Diamond (900K VP): 1.5%
• Bitcoin (1.5M VP): 1%`,
    category: 'tokenomics',
  },
  {
    id: 'protocol-fee',
    keywords: ['fee', 'protocol fee', 'fees', 'how much fee', 'percentage'],
    patterns: [/(protocol|platform).*fee/i, /fee.*percent/i, /how much.*fee/i],
    question: 'What are the protocol fees?',
    answer: `<b>Protocol Fees</b>

Base fee is <b>3%</b>, reduced by Verum Points (VP):

| Tier | VP Required | Fee |
|------|-------------|-----|
| Base | 0 | 3.00% |
| Bronze | 15,000 | 2.75% |
| Silver | 75,000 | 2.50% |
| Gold | 150,000 | 2.25% |
| Platinum | 400,000 | 2.00% |
| Diamond | 900,000 | 1.50% |
| Bitcoin | 1,500,000 | 1.00% |

<i>Fees are deducted from the bounty payout. Sponsors pay the full bounty amount.</i>`,
    category: 'tokenomics',
  },
  {
    id: 'streak-multiplier',
    keywords: ['streak', 'multiplier', 'daily streak', 'streak bonus', 'consecutive'],
    patterns: [/streak/i, /multiplier/i, /daily.*bonus/i],
    question: 'How do streak multipliers work?',
    answer: `<b>Streak Multipliers</b>

Claim bounties on consecutive days to earn bonus VP!

<b>Multipliers:</b>
• 1-2 days: <b>1x</b>
• 3-4 days: <b>2x</b>
• 5-6 days: <b>3x</b>
• 7+ days: <b>4x</b>

<b>Example:</b>
Base VP for a bounty: 100 VP
With 7-day streak: 100 × 4 = 400 VP

⚠️ Miss a day and your streak resets!

<i>Check your streak at app.verum.cx/activity</i>`,
    category: 'tokenomics',
  },

  // ============ TOKEN / TGE ============
  {
    id: 'when-tge',
    keywords: [
      'when tge', 'wen tge', 'tge when', 'tge date', 'tge soon',
      'token generation', 'token launch', 'token release', 'when token',
      'wen token', 'token when', 'token date', 'launch date', 'listing date',
      'when listing', 'wen listing', 'when exchange', 'when cex', 'when dex',
      'when binance', 'when coinbase', 'wen moon', 'wen lambo',
    ],
    patterns: [
      /w+en\s+t+g+e/i, /tge\s*\??/i, /when.*(tge|token|launch|list)/i,
      /wen\s+(token|launch|list|moon|lambo)/i,
    ],
    question: 'When TGE?',
    answer: `The TGE is scheduled for the 5th of Never at approximately half past Not Happening.

In the meantime, we're busy building a protocol that actually works. You know, the boring stuff — like making sure your money doesn't vanish into the void.

There is no token. There are no plans for a token. If someone tells you otherwise, they are lying to you and possibly also to themselves.

<i>We appreciate your enthusiasm. Please redirect it toward claiming bounties.</i>`,
    category: 'tokenomics',
  },
  {
    id: 'verum-token',
    keywords: [
      'verum token', '$verum', 'verum coin', 'will verum have a token',
      'does verum have a token', 'is there a token', 'any token', 'token plan',
      'token plans', 'tokenomics plan', 'future token', 'governance token',
      'utility token', 'buy verum', 'buy token', 'where buy', 'how buy token',
      'airdrop', 'air drop', 'wen airdrop', 'when airdrop', 'free tokens',
      'token address', 'ca for token',
    ],
    patterns: [
      /\$verum/i, /verum.*(token|coin)/i, /(token|coin).*verum/i,
      /have a token/i, /is there a token/i, /airdrop/i,
      /(buy|purchase|get).*token/i, /where.*(buy|get).*verum/i,
    ],
    question: 'Will Verum have a token?',
    answer: `<b>Short answer:</b> No.

<b>Long answer:</b> Noooooooooooooo.

<b>Longer answer:</b> Verum is a protocol that coordinates conviction using USDC. Adding a token would be like putting a spoiler on a bicycle — technically possible, aesthetically questionable, and it won't make you go faster.

We have <b>Verum Points (VP)</b> for reputation and fee discounts. They are non-transferable, non-tradeable, and emphatically not a token. They exist to reward people who actually use the protocol.

If someone DMs you about a "Verum token" — that's a scam. Block them. Report them. Mock them if you feel like it.

<i>We make conviction markets, not tokens. There are enough of those already.</i>`,
    category: 'tokenomics',
  },

  // ============ TECHNICAL ============
  {
    id: 'contract-addresses',
    keywords: [
      'contract address', 'contract addresses', 'contracts', 'deployed', 'deployment',
      'where is the contract', 'what are the addresses', 'smart contract address',
      'usdc address', 'token address', 'whats the ca', 'what is the ca', 'drop the ca',
    ],
    patterns: [/contract.*address/i, /where.*deployed/i, /the ca\b/i, /\bca\?/i],
    question: 'What are the contract addresses?',
    answer: `<b>Verum Contract Addresses (Polygon Amoy Testnet)</b>

<b>Core Contracts:</b>
📝 <b>ConvictionMarket:</b>
<code>0x2Eec6C230420Db93e0843Be603b5EbcB89F261d9</code>

🔌 <b>PolymarketAdapter:</b>
<code>0xb2142d00F19f8612D4380EED42CE8fcf634f6e72</code>

💵 <b>TestUSDC:</b>
<code>0x41E94Eb019C0762f9Bfcf9Fb1E58725BfB0e7582</code>

🏆 <b>ConvictionPoints:</b>
<code>0x64975a88D7899AC5C156a7d9048c7F4DD8bE70eE</code>

<i>Mainnet deployment coming soon.</i>`,
    category: 'technical',
  },
  {
    id: 'supported-chains',
    keywords: ['chain', 'network', 'polygon', 'ethereum', 'which chain', 'blockchain'],
    patterns: [/which.*(chain|network|blockchain)/i, /support.*(chain|network)/i],
    question: 'Which blockchain does Verum use?',
    answer: `<b>Verum is deployed on Polygon.</b>

<b>Current:</b>
• <b>Testnet:</b> Polygon Amoy (for testing)
• <b>Mainnet:</b> Polygon (coming soon)

<b>Why Polygon?</b>
• Polymarket uses Polygon for settlement
• Low gas fees
• Fast transactions
• EVM compatible

<b>Collateral:</b> USDC (Polygon)`,
    category: 'technical',
  },
  {
    id: 'wallet-support',
    keywords: ['wallet', 'metamask', 'walletconnect', 'coinbase wallet', 'which wallet'],
    patterns: [/which.*wallet/i, /wallet.*support/i, /connect.*wallet/i],
    question: 'Which wallets are supported?',
    answer: `<b>Supported Wallets</b>

Verum uses RainbowKit, supporting:

✅ MetaMask
✅ WalletConnect
✅ Coinbase Wallet
✅ Rainbow
✅ And many more...

<b>To connect:</b>
1. Visit app.verum.cx
2. Click "Connect Wallet"
3. Select your wallet
4. Approve the connection

⚠️ Make sure you're on Polygon network!`,
    category: 'technical',
  },
  {
    id: 'polymarket-integration',
    keywords: ['polymarket', 'how verify', 'verification', 'ctf', 'position check'],
    patterns: [/polymarket/i, /how.*verify/i, /position.*check/i],
    question: 'How does Polymarket verification work?',
    answer: `<b>Polymarket Position Verification</b>

Verum verifies positions directly on-chain using Polymarket's CTF (Conditional Token Framework).

<b>How it works:</b>
1. You take a position on Polymarket
2. Position is represented as CTF tokens
3. Our contract calls <code>CTF.balanceOf()</code>
4. Verifies you hold the required amount
5. If verified, bounty is released

<b>No trust required:</b>
• All verification is on-chain
• No oracles or manual checks
• Transparent and permissionless

<i>This is why only Polymarket is supported currently — we need on-chain position data.</i>`,
    category: 'technical',
  },

  // ============ SECURITY ============
  {
    id: 'is-safe',
    keywords: ['safe', 'secure', 'security', 'audited', 'audit', 'trust'],
    patterns: [/is.*safe/i, /audit/i, /security/i],
    question: 'Is Verum safe and audited?',
    answer: `<b>Security Measures</b>

<b>Smart Contract Security:</b>
✅ OpenZeppelin base contracts
✅ ReentrancyGuard protection
✅ Emergency pause functionality
✅ Owner-only admin functions
✅ Comprehensive test suite (76 tests)

<b>Audit Status:</b>
• Internal review: Complete
• External audit: Planned for mainnet

<b>Best Practices:</b>
• Never share your private keys
• Verify you're on verum.cx
• Start with small amounts

<i>Code is open source: github.com/acorkran/conviction-market</i>`,
    category: 'security',
  },
  {
    id: 'scam-warning',
    keywords: ['scam', 'fake', 'impersonator', 'dm', 'direct message', 'phishing'],
    patterns: [/scam/i, /fake/i, /impersonat/i, /phishing/i],
    question: 'How do I avoid scams?',
    answer: `⚠️ <b>SCAM PREVENTION</b>

<b>The Verum team will NEVER:</b>
❌ DM you first
❌ Ask for private keys
❌ Ask you to send crypto
❌ Offer "special" deals in DMs

<b>Official links ONLY:</b>
• Website: verum.cx
• App: app.verum.cx
• Twitter: @verumprotocol
• Discord: discord.gg/verum
• Telegram: @VerumAnnouncements

<b>If you receive suspicious DMs:</b>
1. Don't click any links
2. Don't send any crypto
3. Report to moderators
4. Block the account

<i>When in doubt, ask in public chat!</i>`,
    category: 'security',
  },
];

// ============ Helper Functions ============

/**
 * Check if a keyword matches as a whole word (not substring)
 */
function matchesWholeWord(text: string, keyword: string): boolean {
  // For short keywords (3 chars or less), require word boundary
  // For longer keywords, substring match is usually fine
  if (keyword.length <= 3) {
    const regex = new RegExp(`\\b${keyword}\\b`, 'i');
    return regex.test(text);
  }
  return text.includes(keyword);
}

/**
 * Find matching FAQ entries based on message text
 */
export function findMatchingFAQs(message: string): FAQEntry[] {
  const lowerMessage = message.toLowerCase();
  const matches: Array<{ entry: FAQEntry; score: number }> = [];

  for (const entry of FAQ_DATABASE) {
    let score = 0;

    // Check keyword matches (use word boundary for short keywords)
    for (const keyword of entry.keywords) {
      const lowerKeyword = keyword.toLowerCase();
      if (matchesWholeWord(lowerMessage, lowerKeyword)) {
        score += keyword.split(' ').length; // Weight multi-word matches higher
      }
    }

    // Check pattern matches
    if (entry.patterns) {
      for (const pattern of entry.patterns) {
        if (pattern.test(message)) {
          score += 3; // Patterns are more specific, weight higher
        }
      }
    }

    if (score > 0) {
      matches.push({ entry, score });
    }
  }

  // Sort by score (highest first) and return entries
  return matches
    .sort((a, b) => b.score - a.score)
    .map(m => m.entry);
}

/**
 * Get all FAQs for a category
 */
export function getFAQsByCategory(category: FAQEntry['category']): FAQEntry[] {
  return FAQ_DATABASE.filter(faq => faq.category === category);
}

/**
 * Get FAQ by ID
 */
export function getFAQById(id: string): FAQEntry | undefined {
  return FAQ_DATABASE.find(faq => faq.id === id);
}

/**
 * Generate a list of all FAQ questions for /faq command
 */
export function generateFAQList(): string {
  const categories: Record<string, FAQEntry[]> = {
    general: [],
    bounties: [],
    tokenomics: [],
    technical: [],
    security: [],
  };

  for (const faq of FAQ_DATABASE) {
    categories[faq.category].push(faq);
  }

  let list = '<b>📚 Frequently Asked Questions</b>\n\n';

  const categoryEmoji: Record<string, string> = {
    general: '📖',
    bounties: '🎯',
    tokenomics: '💰',
    technical: '🔧',
    security: '🔒',
  };

  const categoryTitle: Record<string, string> = {
    general: 'General',
    bounties: 'Bounties',
    tokenomics: 'Tokenomics',
    technical: 'Technical',
    security: 'Security',
  };

  for (const [category, faqs] of Object.entries(categories)) {
    if (faqs.length > 0) {
      list += `${categoryEmoji[category]} <b>${categoryTitle[category]}</b>\n`;
      for (const faq of faqs) {
        list += `• ${faq.question}\n`;
      }
      list += '\n';
    }
  }

  list += '<i>Ask any question and I\'ll try to help!</i>';

  return list;
}
