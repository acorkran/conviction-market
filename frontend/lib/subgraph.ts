// Subgraph configuration and client

// Subgraph endpoints per chain
export const SUBGRAPH_ENDPOINTS: Record<number, string> = {
  // Polygon Amoy Testnet - local Graph Node
  80002: process.env.NEXT_PUBLIC_SUBGRAPH_URL || "http://localhost:6999/subgraphs/name/conviction-market/conviction-market",
  // Polygon Mainnet (TBD - will use The Graph Network or Goldsky)
  137: "",
};

// GraphQL fetch helper
export async function querySubgraph<T>(
  chainId: number,
  query: string,
  variables?: Record<string, unknown>
): Promise<T> {
  const endpoint = SUBGRAPH_ENDPOINTS[chainId];
  if (!endpoint) {
    throw new Error(`No subgraph endpoint for chain ${chainId}`);
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query,
      variables,
    }),
  });

  if (!response.ok) {
    throw new Error(`Subgraph query failed: ${response.statusText}`);
  }

  const json = await response.json();

  if (json.errors) {
    throw new Error(`Subgraph query error: ${json.errors[0].message}`);
  }

  return json.data as T;
}

// GraphQL Queries

// Query for bounties with status filter
export const BOUNTIES_WITH_STATUS_QUERY = `
  query GetBounties($first: Int!, $skip: Int!, $status: String!, $orderBy: String!, $orderDirection: String!) {
    bounties(
      first: $first
      skip: $skip
      where: { status: $status }
      orderBy: $orderBy
      orderDirection: $orderDirection
    ) {
      id
      bountyId
      sponsor
      adapter
      conditionId
      desiredOutcome
      bountyAmount
      minStakeRequired
      createdAt
      expiresAt
      status
      expressor
      holderAddress
      acceptedAt
      claimableAfter
      priorBalance
      bountyType
      completedAt
      payout
      fee
      umaBonus
      requiresUmaStaker
      umaBonusClaimed
      creationTx
    }
  }
`;

// Query for all bounties (no status filter)
export const BOUNTIES_QUERY = `
  query GetBounties($first: Int!, $skip: Int!, $orderBy: String!, $orderDirection: String!) {
    bounties(
      first: $first
      skip: $skip
      orderBy: $orderBy
      orderDirection: $orderDirection
    ) {
      id
      bountyId
      sponsor
      adapter
      conditionId
      desiredOutcome
      bountyAmount
      minStakeRequired
      createdAt
      expiresAt
      status
      expressor
      holderAddress
      acceptedAt
      claimableAfter
      priorBalance
      bountyType
      completedAt
      payout
      fee
      umaBonus
      requiresUmaStaker
      umaBonusClaimed
      creationTx
    }
  }
`;

export const BOUNTY_BY_ID_QUERY = `
  query GetBounty($id: ID!) {
    bounty(id: $id) {
      id
      bountyId
      sponsor
      adapter
      conditionId
      desiredOutcome
      bountyAmount
      minStakeRequired
      createdAt
      expiresAt
      status
      expressor
      holderAddress
      acceptedAt
      claimableAfter
      priorBalance
      bountyType
      completedAt
      payout
      fee
      umaBonus
      requiresUmaStaker
      umaBonusClaimed
      creationTx
      creationBlock
      sponsorUser {
        id
        totalBountiesSponsored
        totalAmountSponsored
      }
      expressorUser {
        id
        totalBountiesExpressed
        totalAmountEarned
      }
    }
  }
`;

export const USER_BOUNTIES_QUERY = `
  query GetUserBounties($address: String!) {
    sponsored: bounties(where: { sponsor: $address }, orderBy: createdAt, orderDirection: desc) {
      id
      bountyId
      conditionId
      desiredOutcome
      bountyAmount
      status
      createdAt
      expiresAt
    }
    expressed: bounties(where: { expressor: $address }, orderBy: acceptedAt, orderDirection: desc) {
      id
      bountyId
      conditionId
      desiredOutcome
      bountyAmount
      status
      acceptedAt
      payout
    }
  }
`;

export const USER_STATS_QUERY = `
  query GetUserStats($address: ID!) {
    user(id: $address) {
      id
      address
      totalBountiesSponsored
      totalBountiesExpressed
      totalAmountSponsored
      totalAmountEarned
      totalAmountRefunded
    }
  }
`;

export const PROTOCOL_STATS_QUERY = `
  query GetProtocolStats {
    protocolStats(id: "protocol") {
      totalBounties
      totalBountiesCompleted
      totalBountiesCancelled
      totalBountiesExpired
      totalVolume
      totalFees
      totalPayouts
      uniqueSponsors
      uniqueExpressors
    }
  }
`;

export const DAILY_STATS_QUERY = `
  query GetDailyStats($first: Int!) {
    dailyStats(first: $first, orderBy: date, orderDirection: desc) {
      id
      date
      bountiesCreated
      bountiesCompleted
      volumeCreated
      volumeCompleted
      feesCollected
    }
  }
`;

export const RECENT_EVENTS_QUERY = `
  query GetRecentEvents($first: Int!) {
    bountyCreatedEvents(first: $first, orderBy: timestamp, orderDirection: desc) {
      id
      bountyId
      sponsor
      bountyAmount
      timestamp
      transactionHash
    }
    bountyCompletedEvents(first: $first, orderBy: timestamp, orderDirection: desc) {
      id
      bountyId
      expressor
      payout
      timestamp
      transactionHash
    }
  }
`;

// Query for OPEN bounties by multiple conditionIds
export const BOUNTIES_BY_CONDITIONS_QUERY = `
  query GetBountiesByConditions($conditionIds: [Bytes!]!) {
    bounties(
      where: { conditionId_in: $conditionIds, status: "OPEN" }
      orderBy: bountyAmount
      orderDirection: desc
    ) {
      id
      bountyId
      conditionId
      desiredOutcome
      bountyAmount
      minStakeRequired
      status
      expiresAt
    }
  }
`;

// Query for all OPEN bounties (for matching with markets)
export const ALL_OPEN_BOUNTIES_QUERY = `
  query GetAllOpenBounties($first: Int!) {
    bounties(
      first: $first
      where: { status: "OPEN" }
      orderBy: bountyAmount
      orderDirection: desc
    ) {
      id
      bountyId
      conditionId
      desiredOutcome
      bountyAmount
      minStakeRequired
      status
      expiresAt
    }
  }
`;

// Query for leaderboard - top users by earnings
export const LEADERBOARD_QUERY = `
  query GetLeaderboard($first: Int!) {
    users(
      first: $first
      orderBy: totalAmountEarned
      orderDirection: desc
      where: { totalAmountEarned_gt: "0" }
    ) {
      id
      address
      totalBountiesSponsored
      totalBountiesExpressed
      totalAmountSponsored
      totalAmountEarned
    }
  }
`;

// Type definitions for subgraph responses

export interface SubgraphBounty {
  id: string;
  bountyId: string;
  sponsor: string;
  adapter: string;
  conditionId: string;
  desiredOutcome: string;
  bountyAmount: string;
  minStakeRequired: string;
  createdAt: string;
  expiresAt: string;
  status: string;
  expressor: string | null;
  holderAddress: string | null;
  acceptedAt: string | null;
  claimableAfter: string | null;
  priorBalance: string | null;
  bountyType: string | null;
  completedAt: string | null;
  payout: string | null;
  fee: string | null;
  umaBonus: string | null;
  requiresUmaStaker: boolean;
  umaBonusClaimed: boolean;
  creationTx: string;
  creationBlock?: string;
  sponsorUser?: SubgraphUser;
  expressorUser?: SubgraphUser | null;
}

export interface SubgraphUser {
  id: string;
  address?: string;
  totalBountiesSponsored: string;
  totalBountiesExpressed: string;
  totalAmountSponsored: string;
  totalAmountEarned: string;
  totalAmountRefunded?: string;
}

export interface SubgraphProtocolStats {
  totalBounties: string;
  totalBountiesCompleted: string;
  totalBountiesCancelled: string;
  totalBountiesExpired: string;
  totalVolume: string;
  totalFees: string;
  totalPayouts: string;
  uniqueSponsors: string;
  uniqueExpressors: string;
}

export interface SubgraphDailyStats {
  id: string;
  date: string;
  bountiesCreated: string;
  bountiesCompleted: string;
  volumeCreated: string;
  volumeCompleted: string;
  feesCollected: string;
}

export interface BountyCreatedEvent {
  id: string;
  bountyId: string;
  sponsor: string;
  bountyAmount: string;
  timestamp: string;
  transactionHash: string;
}

export interface BountyCompletedEvent {
  id: string;
  bountyId: string;
  expressor: string;
  payout: string;
  timestamp: string;
  transactionHash: string;
}
