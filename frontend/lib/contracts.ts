import { Address } from "viem";

// Contract addresses per chain
export const CONTRACTS: Record<number, {
  convictionMarket: Address;
  polymarketAdapter: Address;
  usdc: Address;
  convictionPoints: Address;
  convictionShop: Address;
  mockCTF?: Address; // Only on testnet
}> = {
  // Polygon Amoy Testnet - v0.9.1 with UMA integration
  80002: {
    convictionMarket: "0x1513d07fB1B1A9c506a80DB05d2b939D9923F6eC",
    polymarketAdapter: "0xd8e41d2e1a57678b654c0764a0893d60818c948e", // TestnetPolymarketAdapter
    usdc: "0x41E94Eb019C0762f9Bfcf9Fb1E58725BfB0e7582",
    convictionPoints: "0x65d228482B2867082aF18b65C0ce4b371c4f1c3c",
    convictionShop: "0x0000000000000000000000000000000000000000", // Not deployed in v0.9.1
    mockCTF: "0x7549698eD7244E1075a23E97a4c5679CE981F6f7", // MockCTF for testnet position minting
  },
  // Polygon Mainnet (TBD after deployment)
  137: {
    convictionMarket: "0x0000000000000000000000000000000000000000",
    polymarketAdapter: "0x0000000000000000000000000000000000000000",
    usdc: "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174",
    convictionPoints: "0x0000000000000000000000000000000000000000",
    convictionShop: "0x0000000000000000000000000000000000000000",
  },
};

// ERC20 ABI (minimal for approve/allowance)
export const ERC20_ABI = [
  {
    type: "function",
    name: "approve",
    inputs: [
      { name: "spender", type: "address" },
      { name: "amount", type: "uint256" },
    ],
    outputs: [{ type: "bool" }],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "allowance",
    inputs: [
      { name: "owner", type: "address" },
      { name: "spender", type: "address" },
    ],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "balanceOf",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "decimals",
    inputs: [],
    outputs: [{ type: "uint8" }],
    stateMutability: "view",
  },
] as const;

// ConvictionPoints ABI - Soulbound loyalty points
export const CONVICTION_POINTS_ABI = [
  {
    type: "function",
    name: "balanceOf",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getStreakInfo",
    inputs: [{ name: "user", type: "address" }],
    outputs: [
      { name: "currentStreak", type: "uint256" },
      { name: "multiplier", type: "uint256" },
      { name: "isActive", type: "bool" },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getStreakMultiplier",
    inputs: [{ name: "streakCount", type: "uint256" }],
    outputs: [{ name: "multiplier", type: "uint256" }],
    stateMutability: "pure",
  },
  {
    type: "function",
    name: "hasReceivedFirstBonus",
    inputs: [{ name: "user", type: "address" }],
    outputs: [{ type: "bool" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "streakDays",
    inputs: [{ name: "user", type: "address" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "lastActivityAt",
    inputs: [{ name: "user", type: "address" }],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "baseRate",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "firstBonusAmount",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "event",
    name: "PointsMinted",
    inputs: [
      { name: "to", type: "address", indexed: true },
      { name: "amount", type: "uint256", indexed: false },
      { name: "streakMultiplier", type: "uint256", indexed: false },
      { name: "reason", type: "string", indexed: false },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "StreakUpdated",
    inputs: [
      { name: "user", type: "address", indexed: true },
      { name: "newStreak", type: "uint256", indexed: false },
      { name: "multiplier", type: "uint256", indexed: false },
    ],
    anonymous: false,
  },
] as const;

// ConvictionShop ABI - Redemption contract
export const CONVICTION_SHOP_ABI = [
  {
    type: "function",
    name: "getItem",
    inputs: [{ name: "_itemId", type: "uint256" }],
    outputs: [
      {
        type: "tuple",
        components: [
          { name: "pointsCost", type: "uint256" },
          { name: "itemType", type: "uint8" },
          { name: "supply", type: "uint256" },
          { name: "redeemed", type: "uint256" },
          { name: "active", type: "bool" },
          { name: "metadata", type: "string" },
        ],
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getActiveItems",
    inputs: [],
    outputs: [{ type: "uint256[]" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getUserRedemptions",
    inputs: [{ name: "_user", type: "address" }],
    outputs: [{ type: "uint256[]" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "redeem",
    inputs: [{ name: "_itemId", type: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "nextItemId",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "event",
    name: "ItemRedeemed",
    inputs: [
      { name: "user", type: "address", indexed: true },
      { name: "itemId", type: "uint256", indexed: true },
      { name: "itemType", type: "uint8", indexed: false },
      { name: "pointsBurned", type: "uint256", indexed: false },
    ],
    anonymous: false,
  },
] as const;

// ConvictionMarket ABI - Simplified (no challenge mechanism)
export const CONVICTION_MARKET_ABI = [
  {
    type: "constructor",
    inputs: [
      { name: "_escrowToken", type: "address" },
      { name: "_feeCollector", type: "address" },
    ],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "MIN_BOUNTY",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "UMA_BONUS_CLAIM_PERIOD",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "nextBountyId",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "createBounty",
    inputs: [
      { name: "_adapter", type: "address" },
      { name: "_conditionId", type: "bytes32" },
      { name: "_desiredOutcome", type: "uint256" },
      { name: "_bountyAmount", type: "uint256" },
      { name: "_minStakeRequired", type: "uint256" },
      { name: "_expiresAt", type: "uint64" },
      { name: "_bountyType", type: "uint8" },
    ],
    outputs: [{ name: "bountyId", type: "uint256" }],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "acceptBounty",
    inputs: [
      { name: "_bountyId", type: "uint256" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "claimBounty",
    inputs: [{ name: "_bountyId", type: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "cancelBounty",
    inputs: [{ name: "_bountyId", type: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "expireBounty",
    inputs: [{ name: "_bountyId", type: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "getBounty",
    inputs: [{ name: "_bountyId", type: "uint256" }],
    outputs: [
      {
        type: "tuple",
        components: [
          { name: "bountyAmount", type: "uint256" },
          { name: "minStakeRequired", type: "uint256" },
          { name: "priorBalance", type: "uint256" },
          { name: "conditionId", type: "bytes32" },
          { name: "sponsor", type: "address" },
          { name: "desiredOutcome", type: "uint8" },
          { name: "status", type: "uint8" },
          { name: "bountyType", type: "uint8" },
          { name: "adapter", type: "address" },
          { name: "createdAt", type: "uint64" },
          { name: "expressor", type: "address" },
          { name: "expiresAt", type: "uint64" },
          { name: "holderAddress", type: "address" },
          { name: "acceptedAt", type: "uint64" },
          { name: "claimableAfter", type: "uint64" },
          { name: "umaBonus", type: "uint256" },
          { name: "requiresUmaStaker", type: "bool" },
          { name: "umaBonusClaimed", type: "bool" },
          { name: "completedAt", type: "uint64" },
        ],
      },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getBountiesByStatus",
    inputs: [
      { name: "_status", type: "uint8" },
      { name: "_offset", type: "uint256" },
      { name: "_limit", type: "uint256" },
    ],
    outputs: [{ name: "bountyIds", type: "uint256[]" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getSponsorBounties",
    inputs: [{ name: "_sponsor", type: "address" }],
    outputs: [{ type: "uint256[]" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getExpressorBounties",
    inputs: [{ name: "_expressor", type: "address" }],
    outputs: [{ type: "uint256[]" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "calculatePayout",
    inputs: [{ name: "_bountyAmount", type: "uint256" }],
    outputs: [
      { name: "payout", type: "uint256" },
      { name: "fee", type: "uint256" },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "calculatePayoutForUser",
    inputs: [
      { name: "_bountyAmount", type: "uint256" },
      { name: "_user", type: "address" },
    ],
    outputs: [
      { name: "payout", type: "uint256" },
      { name: "fee", type: "uint256" },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getFeeRate",
    inputs: [{ name: "_user", type: "address" }],
    outputs: [{ name: "feeRate", type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getFeeTier",
    inputs: [{ name: "_user", type: "address" }],
    outputs: [{ name: "tierName", type: "string" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "TIER_BRONZE",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "TIER_SILVER",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "TIER_GOLD",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "TIER_PLATINUM",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "TIER_DIAMOND",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "TIER_BITCOIN",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "FEE_BASE",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "FEE_BRONZE",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "FEE_SILVER",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "FEE_GOLD",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "FEE_PLATINUM",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "FEE_DIAMOND",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "FEE_BITCOIN",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "canClaim",
    inputs: [{ name: "_bountyId", type: "uint256" }],
    outputs: [
      { name: "canClaimBounty", type: "bool" },
      { name: "reason", type: "string" },
    ],
    stateMutability: "view",
  },
  {
    type: "event",
    name: "BountyCreated",
    inputs: [
      { name: "bountyId", type: "uint256", indexed: true },
      { name: "sponsor", type: "address", indexed: true },
      { name: "adapter", type: "address", indexed: true },
      { name: "bountyAmount", type: "uint256", indexed: false },
      { name: "bountyType", type: "uint8", indexed: false },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "BountyAccepted",
    inputs: [
      { name: "bountyId", type: "uint256", indexed: true },
      { name: "expressor", type: "address", indexed: true },
      { name: "acceptedAt", type: "uint64", indexed: false },
      { name: "priorBalance", type: "uint256", indexed: false },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "BountyCompleted",
    inputs: [
      { name: "bountyId", type: "uint256", indexed: true },
      { name: "expressor", type: "address", indexed: true },
      { name: "payout", type: "uint256", indexed: false },
      { name: "fee", type: "uint256", indexed: false },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "BountyCancelled",
    inputs: [
      { name: "bountyId", type: "uint256", indexed: true },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "BountyExpired",
    inputs: [
      { name: "bountyId", type: "uint256", indexed: true },
    ],
    anonymous: false,
  },
  // UMA Integration (v0.9.0)
  {
    type: "function",
    name: "createBountyWithUmaBonus",
    inputs: [
      { name: "_adapter", type: "address" },
      { name: "_conditionId", type: "bytes32" },
      { name: "_desiredOutcome", type: "uint256" },
      { name: "_bountyAmount", type: "uint256" },
      { name: "_umaBonus", type: "uint256" },
      { name: "_minStakeRequired", type: "uint256" },
      { name: "_expiresAt", type: "uint64" },
      { name: "_bountyType", type: "uint8" },
      { name: "_requiresUmaStaker", type: "bool" },
    ],
    outputs: [{ name: "bountyId", type: "uint256" }],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "claimBountyWithAttestation",
    inputs: [
      { name: "_bountyId", type: "uint256" },
      { name: "_stakedAmount", type: "uint256" },
      { name: "_attestationTimestamp", type: "uint256" },
      { name: "_expiresAt", type: "uint256" },
      { name: "_signature", type: "bytes" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "claimUmaBonus",
    inputs: [
      { name: "_bountyId", type: "uint256" },
      { name: "_stakedAmount", type: "uint256" },
      { name: "_attestationTimestamp", type: "uint256" },
      { name: "_expiresAt", type: "uint256" },
      { name: "_signature", type: "bytes" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "getBountyUmaInfo",
    inputs: [{ name: "_bountyId", type: "uint256" }],
    outputs: [
      { name: "bountyAmount", type: "uint256" },
      { name: "umaBonus", type: "uint256" },
      { name: "requiresUmaStaker", type: "bool" },
      { name: "umaBonusClaimed", type: "bool" },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "canClaimUmaBonus",
    inputs: [{ name: "_bountyId", type: "uint256" }],
    outputs: [
      { name: "canClaimBonus", type: "bool" },
      { name: "reason", type: "string" },
    ],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "trustedAttestor",
    inputs: [],
    outputs: [{ type: "address" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "minUmaStake",
    inputs: [],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "event",
    name: "BountyCreatedWithUmaBonus",
    inputs: [
      { name: "bountyId", type: "uint256", indexed: true },
      { name: "baseAmount", type: "uint256", indexed: false },
      { name: "umaBonus", type: "uint256", indexed: false },
      { name: "requiresUmaStaker", type: "bool", indexed: false },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "UmaBonusClaimed",
    inputs: [
      { name: "bountyId", type: "uint256", indexed: true },
      { name: "expressor", type: "address", indexed: true },
      { name: "bonusAmount", type: "uint256", indexed: false },
    ],
    anonymous: false,
  },
  // v0.9.1 additions
  {
    type: "function",
    name: "reclaimUmaBonus",
    inputs: [{ name: "_bountyId", type: "uint256" }],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "function",
    name: "rescueTokens",
    inputs: [
      { name: "_token", type: "address" },
      { name: "_to", type: "address" },
      { name: "_amount", type: "uint256" },
    ],
    outputs: [],
    stateMutability: "nonpayable",
  },
  {
    type: "event",
    name: "UmaBonusReclaimed",
    inputs: [
      { name: "bountyId", type: "uint256", indexed: true },
      { name: "sponsor", type: "address", indexed: true },
      { name: "bonusAmount", type: "uint256", indexed: false },
    ],
    anonymous: false,
  },
  {
    type: "event",
    name: "TokensRescued",
    inputs: [
      { name: "token", type: "address", indexed: true },
      { name: "to", type: "address", indexed: true },
      { name: "amount", type: "uint256", indexed: false },
    ],
    anonymous: false,
  },
  {
    type: "function",
    name: "owner",
    inputs: [],
    outputs: [{ type: "address" }],
    stateMutability: "view",
  },
  // Admin read functions
  { type: "function", name: "feeCollector", inputs: [], outputs: [{ type: "address" }], stateMutability: "view" },
  { type: "function", name: "allowSelfDealing", inputs: [], outputs: [{ type: "bool" }], stateMutability: "view" },
  { type: "function", name: "convictionPoints", inputs: [], outputs: [{ type: "address" }], stateMutability: "view" },
  { type: "function", name: "paused", inputs: [], outputs: [{ type: "bool" }], stateMutability: "view" },
  { type: "function", name: "enabledAdapters", inputs: [{ name: "_adapter", type: "address" }], outputs: [{ type: "bool" }], stateMutability: "view" },
  // Admin write functions
  { type: "function", name: "setFeeCollector", inputs: [{ name: "_feeCollector", type: "address" }], outputs: [], stateMutability: "nonpayable" },
  { type: "function", name: "setAllowSelfDealing", inputs: [{ name: "_allow", type: "bool" }], outputs: [], stateMutability: "nonpayable" },
  { type: "function", name: "setConvictionPoints", inputs: [{ name: "_convictionPoints", type: "address" }], outputs: [], stateMutability: "nonpayable" },
  { type: "function", name: "setTrustedAttestor", inputs: [{ name: "_attestor", type: "address" }], outputs: [], stateMutability: "nonpayable" },
  { type: "function", name: "setMinUmaStake", inputs: [{ name: "_minStake", type: "uint256" }], outputs: [], stateMutability: "nonpayable" },
  { type: "function", name: "setAdapterEnabled", inputs: [{ name: "_adapter", type: "address" }, { name: "_enabled", type: "bool" }], outputs: [], stateMutability: "nonpayable" },
  { type: "function", name: "pause", inputs: [], outputs: [], stateMutability: "nonpayable" },
  { type: "function", name: "unpause", inputs: [], outputs: [], stateMutability: "nonpayable" },
] as const;

// Fee tier definitions for frontend use
export interface FeeTier {
  name: string;
  threshold: bigint;
  feeBps: number;
  feePercent: string;
}

export const FEE_TIERS: FeeTier[] = [
  { name: "Base", threshold: 0n, feeBps: 300, feePercent: "3.00%" },
  { name: "Bronze", threshold: 15_000n * 10n ** 18n, feeBps: 275, feePercent: "2.75%" },
  { name: "Silver", threshold: 75_000n * 10n ** 18n, feeBps: 250, feePercent: "2.50%" },
  { name: "Gold", threshold: 150_000n * 10n ** 18n, feeBps: 225, feePercent: "2.25%" },
  { name: "Platinum", threshold: 400_000n * 10n ** 18n, feeBps: 200, feePercent: "2.00%" },
  { name: "Diamond", threshold: 900_000n * 10n ** 18n, feeBps: 150, feePercent: "1.50%" },
  { name: "Bitcoin", threshold: 1_500_000n * 10n ** 18n, feeBps: 100, feePercent: "1.00%" },
];

// Helper to get tier from VP balance
export function getTierFromCP(cpBalance: bigint | undefined): FeeTier {
  if (!cpBalance) return FEE_TIERS[0];

  for (let i = FEE_TIERS.length - 1; i >= 0; i--) {
    if (cpBalance >= FEE_TIERS[i].threshold) {
      return FEE_TIERS[i];
    }
  }
  return FEE_TIERS[0];
}

// Helper to get next tier
export function getNextTier(currentTier: FeeTier): FeeTier | null {
  const currentIndex = FEE_TIERS.findIndex((t) => t.name === currentTier.name);
  if (currentIndex < FEE_TIERS.length - 1) {
    return FEE_TIERS[currentIndex + 1];
  }
  return null; // Already at highest tier
}
