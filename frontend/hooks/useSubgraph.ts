"use client";

import { useQuery } from "@tanstack/react-query";
import { useChainId } from "wagmi";
import { Address } from "viem";
import {
  querySubgraph,
  BOUNTIES_QUERY,
  BOUNTIES_WITH_STATUS_QUERY,
  BOUNTY_BY_ID_QUERY,
  USER_BOUNTIES_QUERY,
  USER_STATS_QUERY,
  PROTOCOL_STATS_QUERY,
  DAILY_STATS_QUERY,
  RECENT_EVENTS_QUERY,
  BOUNTIES_BY_CONDITIONS_QUERY,
  ALL_OPEN_BOUNTIES_QUERY,
  LEADERBOARD_QUERY,
  SubgraphBounty,
  SubgraphUser,
  SubgraphProtocolStats,
  SubgraphDailyStats,
  BountyCreatedEvent,
  BountyCompletedEvent,
  SUBGRAPH_ENDPOINTS,
} from "@/lib/subgraph";

// Check if subgraph is available for the current chain
export function useSubgraphAvailable() {
  const chainId = useChainId();
  return !!SUBGRAPH_ENDPOINTS[chainId];
}

// Fetch bounties with pagination and filtering
export function useSubgraphBounties(options?: {
  first?: number;
  skip?: number;
  status?: string;
  orderBy?: string;
  orderDirection?: "asc" | "desc";
}) {
  const chainId = useChainId();
  const {
    first = 20,
    skip = 0,
    status,
    orderBy = "createdAt",
    orderDirection = "desc",
  } = options || {};

  return useQuery({
    queryKey: ["subgraph", "bounties", chainId, first, skip, status, orderBy, orderDirection],
    queryFn: async () => {
      // Use different query based on whether status filter is provided
      if (status) {
        const data = await querySubgraph<{ bounties: SubgraphBounty[] }>(
          chainId,
          BOUNTIES_WITH_STATUS_QUERY,
          {
            first,
            skip,
            status,
            orderBy,
            orderDirection,
          }
        );
        return data.bounties;
      } else {
        const data = await querySubgraph<{ bounties: SubgraphBounty[] }>(
          chainId,
          BOUNTIES_QUERY,
          {
            first,
            skip,
            orderBy,
            orderDirection,
          }
        );
        return data.bounties;
      }
    },
    enabled: !!SUBGRAPH_ENDPOINTS[chainId],
    staleTime: 5_000, // 5 seconds - faster updates
    refetchInterval: 15_000, // 15 seconds - more frequent polling
  });
}

// Fetch a single bounty by ID
export function useSubgraphBounty(bountyId: string | number | undefined) {
  const chainId = useChainId();
  const id = bountyId?.toString();

  return useQuery({
    queryKey: ["subgraph", "bounty", chainId, id],
    queryFn: async () => {
      const data = await querySubgraph<{ bounty: SubgraphBounty | null }>(
        chainId,
        BOUNTY_BY_ID_QUERY,
        { id }
      );
      return data.bounty;
    },
    enabled: !!SUBGRAPH_ENDPOINTS[chainId] && !!id,
    staleTime: 10_000,
  });
}

// Fetch user's bounties (both sponsored and expressed)
export function useSubgraphUserBounties(address: Address | undefined) {
  const chainId = useChainId();

  return useQuery({
    queryKey: ["subgraph", "userBounties", chainId, address],
    queryFn: async () => {
      const data = await querySubgraph<{
        sponsored: SubgraphBounty[];
        expressed: SubgraphBounty[];
      }>(chainId, USER_BOUNTIES_QUERY, {
        address: address?.toLowerCase(),
      });
      return data;
    },
    enabled: !!SUBGRAPH_ENDPOINTS[chainId] && !!address,
    staleTime: 10_000,
    refetchInterval: 30_000,
  });
}

// Fetch user stats
export function useSubgraphUserStats(address: Address | undefined) {
  const chainId = useChainId();

  return useQuery({
    queryKey: ["subgraph", "userStats", chainId, address],
    queryFn: async () => {
      const data = await querySubgraph<{ user: SubgraphUser | null }>(
        chainId,
        USER_STATS_QUERY,
        { address: address?.toLowerCase() }
      );
      return data.user;
    },
    enabled: !!SUBGRAPH_ENDPOINTS[chainId] && !!address,
    staleTime: 30_000,
  });
}

// Fetch protocol-wide stats
export function useSubgraphProtocolStats() {
  const chainId = useChainId();

  return useQuery({
    queryKey: ["subgraph", "protocolStats", chainId],
    queryFn: async () => {
      const data = await querySubgraph<{
        protocolStats: SubgraphProtocolStats | null;
      }>(chainId, PROTOCOL_STATS_QUERY);
      return data.protocolStats;
    },
    enabled: !!SUBGRAPH_ENDPOINTS[chainId],
    staleTime: 60_000, // 1 minute
    refetchInterval: 60_000,
  });
}

// Fetch daily stats for charts
export function useSubgraphDailyStats(days: number = 30) {
  const chainId = useChainId();

  return useQuery({
    queryKey: ["subgraph", "dailyStats", chainId, days],
    queryFn: async () => {
      const data = await querySubgraph<{ dailyStats: SubgraphDailyStats[] }>(
        chainId,
        DAILY_STATS_QUERY,
        { first: days }
      );
      return data.dailyStats;
    },
    enabled: !!SUBGRAPH_ENDPOINTS[chainId],
    staleTime: 300_000, // 5 minutes
  });
}

// Fetch recent events for activity feed
export function useSubgraphRecentEvents(limit: number = 10) {
  const chainId = useChainId();

  return useQuery({
    queryKey: ["subgraph", "recentEvents", chainId, limit],
    queryFn: async () => {
      const data = await querySubgraph<{
        bountyCreatedEvents: BountyCreatedEvent[];
        bountyCompletedEvents: BountyCompletedEvent[];
      }>(chainId, RECENT_EVENTS_QUERY, { first: limit });
      return data;
    },
    enabled: !!SUBGRAPH_ENDPOINTS[chainId],
    staleTime: 10_000,
    refetchInterval: 30_000,
  });
}

// Fetch leaderboard - top users by earnings
export function useSubgraphLeaderboard(limit: number = 50) {
  const chainId = useChainId();

  return useQuery({
    queryKey: ["subgraph", "leaderboard", chainId, limit],
    queryFn: async () => {
      const data = await querySubgraph<{ users: SubgraphUser[] }>(
        chainId,
        LEADERBOARD_QUERY,
        { first: limit }
      );
      return data.users;
    },
    enabled: !!SUBGRAPH_ENDPOINTS[chainId],
    staleTime: 60_000, // 1 minute
    refetchInterval: 60_000,
  });
}

// Helper to convert subgraph bounty to frontend format
export function subgraphBountyToFrontend(bounty: SubgraphBounty) {
  return {
    bountyId: BigInt(bounty.bountyId),
    sponsor: bounty.sponsor as Address,
    adapter: bounty.adapter as Address,
    conditionId: bounty.conditionId as `0x${string}`,
    desiredOutcome: Number(bounty.desiredOutcome),
    bountyAmount: BigInt(bounty.bountyAmount),
    minStakeRequired: BigInt(bounty.minStakeRequired),
    createdAt: BigInt(bounty.createdAt),
    expiresAt: BigInt(bounty.expiresAt),
    status: statusStringToEnum(bounty.status),
    expressor: (bounty.expressor || "0x0000000000000000000000000000000000000000") as Address,
    holderAddress: (bounty.holderAddress || "0x0000000000000000000000000000000000000000") as Address,
    acceptedAt: BigInt(bounty.acceptedAt || "0"),
    claimableAfter: BigInt(bounty.claimableAfter || "0"),
    priorBalance: BigInt(bounty.priorBalance || "0"),
    bountyType: bounty.bountyType ? Number(bounty.bountyType) : 0,
    umaBonus: BigInt(bounty.umaBonus || "0"),
    requiresUmaStaker: bounty.requiresUmaStaker || false,
    umaBonusClaimed: bounty.umaBonusClaimed || false,
    completedAt: BigInt(bounty.completedAt || "0"),
    // Additional subgraph fields
    payout: bounty.payout ? BigInt(bounty.payout) : undefined,
    fee: bounty.fee ? BigInt(bounty.fee) : undefined,
  };
}

// Updated status mapping for simplified contract
function statusStringToEnum(status: string): number {
  const statusMap: Record<string, number> = {
    OPEN: 0,
    ACCEPTED: 1,  // Changed from CLAIMED
    COMPLETED: 2,
    EXPIRED: 3,
    CANCELLED: 4,
  };
  return statusMap[status] ?? 0;
}

// Simplified bounty type for market cards
export interface SimpleBounty {
  bountyId: string;
  conditionId: string;
  desiredOutcome: number;
  bountyAmount: bigint;
  minStakeRequired: bigint;
  expiresAt: bigint;
}

// Fetch all open bounties (for matching with markets)
export function useSubgraphOpenBounties(limit: number = 100) {
  const chainId = useChainId();

  return useQuery({
    queryKey: ["subgraph", "openBounties", chainId, limit],
    queryFn: async () => {
      const data = await querySubgraph<{ bounties: SubgraphBounty[] }>(
        chainId,
        ALL_OPEN_BOUNTIES_QUERY,
        { first: limit }
      );

      // Convert to simplified format and group by conditionId
      const bountyMap = new Map<string, SimpleBounty[]>();

      for (const b of data.bounties) {
        const conditionId = b.conditionId.toLowerCase();
        const simplified: SimpleBounty = {
          bountyId: b.bountyId,
          conditionId: b.conditionId,
          desiredOutcome: Number(b.desiredOutcome),
          bountyAmount: BigInt(b.bountyAmount),
          minStakeRequired: BigInt(b.minStakeRequired),
          expiresAt: BigInt(b.expiresAt),
        };

        if (!bountyMap.has(conditionId)) {
          bountyMap.set(conditionId, []);
        }
        bountyMap.get(conditionId)!.push(simplified);
      }

      return bountyMap;
    },
    enabled: !!SUBGRAPH_ENDPOINTS[chainId],
    staleTime: 10_000,
    refetchInterval: 30_000,
  });
}
