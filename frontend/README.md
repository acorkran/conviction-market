# Conviction Market Frontend

> Next.js 14 application for interacting with the Conviction Market protocol.

**Status:** Not Started (specs only)

---

## Tech Stack

| Layer | Technology | Purpose |
|-------|------------|---------|
| Framework | Next.js 14 (App Router) | React framework |
| Wallet | wagmi v2 + viem | Wallet connection, contract calls |
| Styling | Tailwind CSS | Utility-first CSS |
| Data | TanStack Query | Server state management |
| Indexing | The Graph | Historical data queries |
| Forms | React Hook Form + Zod | Form handling + validation |

---

## Project Structure

```
frontend/
├── app/
│   ├── layout.tsx              # Root layout with providers
│   ├── page.tsx                # Home / Browse Bounties
│   ├── create/
│   │   └── page.tsx            # Create Bounty form
│   ├── bounty/
│   │   └── [id]/
│   │       └── page.tsx        # Bounty detail page
│   ├── activity/
│   │   └── page.tsx            # My Activity dashboard
│   └── api/
│       └── polymarket/
│           └── route.ts        # Proxy to Gamma API
├── components/
│   ├── layout/
│   │   ├── Header.tsx
│   │   ├── Footer.tsx
│   │   └── WalletButton.tsx
│   ├── bounty/
│   │   ├── BountyCard.tsx
│   │   ├── BountyList.tsx
│   │   ├── BountyDetail.tsx
│   │   ├── CreateBountyForm.tsx
│   │   └── SubmitProofForm.tsx
│   ├── market/
│   │   ├── MarketSearch.tsx    # Search Polymarket markets
│   │   ├── MarketCard.tsx
│   │   └── PositionBadge.tsx
│   └── ui/
│       ├── Button.tsx
│       ├── Card.tsx
│       ├── Input.tsx
│       ├── Select.tsx
│       ├── Modal.tsx
│       └── Toast.tsx
├── hooks/
│   ├── useConvictionMarket.ts  # Contract interactions
│   ├── usePolymarket.ts        # Gamma API queries
│   ├── useBounties.ts          # Subgraph queries
│   └── useUserPositions.ts     # User's CTF positions
├── lib/
│   ├── contracts.ts            # Contract addresses + ABIs
│   ├── chains.ts               # Chain configuration
│   ├── polymarket.ts           # Gamma API client
│   └── utils.ts                # Helpers
├── providers/
│   ├── WagmiProvider.tsx
│   └── QueryProvider.tsx
├── types/
│   ├── bounty.ts
│   ├── market.ts
│   └── contracts.ts
├── public/
│   └── ...
├── package.json
├── tailwind.config.ts
├── tsconfig.json
└── next.config.js
```

---

## Key Pages

### 1. Browse Bounties (`/`)

**Purpose:** List all open bounties, filter by market/position/amount

**Data sources:**
- Contract: `getBounty(id)` for each open bounty
- Subgraph: Query `BountyCreated` events, filter by status
- Polymarket: Gamma API for market metadata (names, current odds)

**UI Elements:**
- Filter bar (market, position, min bounty, status)
- Search box
- Bounty cards in grid/list
- Sort options (newest, highest bounty, expiring soon)

**Bounty Card shows:**
- Market question (from Polymarket)
- Position wanted (YES/NO)
- Bounty amount
- Min stake required
- Current market odds
- Calculated ROI (if YES wins / if NO wins)
- Expires in X days
- [Accept Bounty] button

### 2. Create Bounty (`/create`)

**Purpose:** Let sponsors create new bounties

**Form fields:**
1. Target Market (search Polymarket via Gamma API)
2. Desired Position (YES/NO toggle)
3. Bounty Amount (USDC input)
4. Minimum Stake Required (USDC input)
5. Expiry (date picker)
6. Proof Deadline (duration selector)

**Flow:**
1. Search and select market
2. Fill in parameters
3. Preview (show fee breakdown, what expressor receives)
4. Approve USDC (if needed)
5. Create bounty (contract call)
6. Show success + link to bounty

### 3. Bounty Detail (`/bounty/[id]`)

**Purpose:** Show full bounty info, allow accept/proof/claim

**Sections:**
- Market info (question, current odds, resolution date)
- Bounty parameters (amount, stake, expiry)
- Status timeline (created → accepted → proof → completed)
- Actions:
  - If OPEN: [Accept Bounty]
  - If CLAIMED by user: [Submit Proof]
  - If proof submitted + challenge period passed: [Claim Bounty]
  - If sponsor + OPEN: [Cancel Bounty]

### 4. My Activity (`/activity`)

**Purpose:** Show user's bounties (as sponsor and expressor)

**Tabs:**
- Bounties Created (sponsor view)
- Bounties Accepted (expressor view)
- History (completed/expired)

**Each item shows:**
- Bounty summary
- Current status
- Relevant actions
- Transaction links

---

## Contract Integration

### Addresses (from `lib/contracts.ts`)

```typescript
export const CONTRACTS = {
  // Polygon Mainnet
  137: {
    convictionMarket: "0x...", // TBD after deployment
    polymarketAdapter: "0x...", // TBD
    usdc: "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174",
    ctf: "0x4D97DCd97eC945f40cF65F87097ACe5EA0476045",
  },
  // Polygon Amoy (testnet)
  80002: {
    convictionMarket: "0x...", // TBD
    polymarketAdapter: "0x...", // TBD
    usdc: "0x41E94Eb019C0762f9Bfcf9Fb1E58725BfB0e7582",
    ctf: "0x...", // Need to find testnet CTF
  },
};
```

### Hook Example (`hooks/useConvictionMarket.ts`)

```typescript
import { useReadContract, useWriteContract } from 'wagmi';
import { CONVICTION_MARKET_ABI } from '@/lib/contracts';

export function useCreateBounty() {
  const { writeContract, isPending, isSuccess } = useWriteContract();
  
  const createBounty = async (params: {
    adapter: Address;
    conditionId: Hex;
    desiredPosition: boolean;
    bountyAmount: bigint;
    minStakeRequired: bigint;
    expiresAt: bigint;
    proofDeadline: bigint;
  }) => {
    return writeContract({
      address: CONTRACTS[chainId].convictionMarket,
      abi: CONVICTION_MARKET_ABI,
      functionName: 'createBounty',
      args: [
        params.adapter,
        params.conditionId,
        params.desiredPosition,
        params.bountyAmount,
        params.minStakeRequired,
        params.expiresAt,
        params.proofDeadline,
      ],
    });
  };
  
  return { createBounty, isPending, isSuccess };
}

export function useBounty(bountyId: bigint) {
  return useReadContract({
    address: CONTRACTS[chainId].convictionMarket,
    abi: CONVICTION_MARKET_ABI,
    functionName: 'getBounty',
    args: [bountyId],
  });
}
```

---

## Polymarket Integration

### Gamma API (`lib/polymarket.ts`)

```typescript
const GAMMA_API = 'https://gamma-api.polymarket.com';

export async function getActiveMarkets(limit = 20) {
  const res = await fetch(`${GAMMA_API}/markets?active=true&limit=${limit}`);
  return res.json();
}

export async function getMarketByConditionId(conditionId: string) {
  const res = await fetch(`${GAMMA_API}/markets?condition_id=${conditionId}`);
  return res.json();
}

export async function searchMarkets(query: string) {
  const res = await fetch(`${GAMMA_API}/markets?search=${encodeURIComponent(query)}&active=true`);
  return res.json();
}
```

### Market Type

```typescript
interface PolymarketMarket {
  id: string;
  question: string;
  description: string;
  conditionId: string;
  slug: string;
  endDate: string;
  liquidity: string;
  volume: string;
  outcomes: string[];
  outcomePrices: string[];
  // ... more fields
}
```

---

## Subgraph Integration

### Schema (for The Graph)

```graphql
type Bounty @entity {
  id: ID!
  bountyId: BigInt!
  sponsor: Bytes!
  adapter: Bytes!
  conditionId: Bytes!
  desiredPosition: Boolean!
  bountyAmount: BigInt!
  minStakeRequired: BigInt!
  createdAt: BigInt!
  expiresAt: BigInt!
  proofDeadline: BigInt!
  status: BountyStatus!
  expressor: Bytes
  acceptedAt: BigInt
  completedAt: BigInt
  payout: BigInt
  fee: BigInt
}

enum BountyStatus {
  OPEN
  CLAIMED
  COMPLETED
  EXPIRED
  CANCELLED
}

type User @entity {
  id: ID! # address
  bountiesCreated: [Bounty!]! @derivedFrom(field: "sponsor")
  bountiesAccepted: [Bounty!]! @derivedFrom(field: "expressor")
  totalSponsored: BigInt!
  totalEarned: BigInt!
}
```

### Example Query

```graphql
query GetOpenBounties($first: Int!, $skip: Int!) {
  bounties(
    first: $first
    skip: $skip
    where: { status: OPEN }
    orderBy: bountyAmount
    orderDirection: desc
  ) {
    id
    bountyId
    sponsor
    conditionId
    desiredPosition
    bountyAmount
    minStakeRequired
    expiresAt
  }
}
```

---

## Environment Variables

```bash
# .env.local
NEXT_PUBLIC_ALCHEMY_KEY=...
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=...
NEXT_PUBLIC_CHAIN_ID=137  # or 80002 for testnet
```

---

## Commands

```bash
# Install
pnpm install

# Dev
pnpm dev

# Build
pnpm build

# Lint
pnpm lint

# Type check
pnpm typecheck
```

---

## Design Notes

### Color Palette
- Primary: Blue (#3B82F6)
- Success/YES: Green (#22C55E)
- Danger/NO: Red (#EF4444)
- Background: Gray (#111827)
- Text: White (#F9FAFB)

### Typography
- Headers: Inter (600-700)
- Body: Inter (400)
- Mono: JetBrains Mono (for addresses, amounts)

### Responsive
- Mobile-first
- Breakpoints: sm (640px), md (768px), lg (1024px), xl (1280px)
- Card grid: 1 col mobile, 2 col tablet, 3 col desktop

---

## Security Considerations

1. **Never expose private keys** — use wallet connection only
2. **Validate all inputs** — Zod schemas before contract calls
3. **Show confirmations** — always show what user is signing
4. **Handle errors gracefully** — user-friendly error messages
5. **Rate limit API calls** — cache Gamma API responses

---

## Next Steps

1. `pnpm create next-app frontend`
2. Install deps: wagmi, viem, @tanstack/react-query, tailwindcss
3. Set up providers (Wagmi, Query)
4. Build layout + wallet connect
5. Build Browse Bounties page
6. Build Create Bounty form
7. Connect to deployed contracts
8. Test full flow
