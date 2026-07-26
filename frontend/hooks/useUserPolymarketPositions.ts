"use client";

import { useReadContracts, useAccount, useChainId } from "wagmi";
import { Address, Hex } from "viem";
import { useMemo } from "react";
import { Bounty } from "@/types/bounty";

// Polymarket CTF contract on Polygon Mainnet
const POLYMARKET_CTF = "0x4D97DCd97eC945f40cF65F87097ACe5EA0476045" as const;
// USDC.e collateral on Polygon Mainnet
const USDC_COLLATERAL = "0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174" as const;

// Minimal ABI for CTF position queries
const CTF_ABI = [
  {
    type: "function",
    name: "balanceOf",
    inputs: [
      { name: "owner", type: "address" },
      { name: "positionId", type: "uint256" },
    ],
    outputs: [{ type: "uint256" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getCollectionId",
    inputs: [
      { name: "parentCollectionId", type: "bytes32" },
      { name: "conditionId", type: "bytes32" },
      { name: "indexSet", type: "uint256" },
    ],
    outputs: [{ type: "bytes32" }],
    stateMutability: "view",
  },
  {
    type: "function",
    name: "getPositionId",
    inputs: [
      { name: "collateralToken", type: "address" },
      { name: "collectionId", type: "bytes32" },
    ],
    outputs: [{ type: "uint256" }],
    stateMutability: "pure",
  },
] as const;

export interface PositionCheckResult {
  bountyId: bigint;
  conditionId: Hex;
  desiredOutcome: number;
  minStakeRequired: bigint;
  userBalance: bigint;
  hasPosition: boolean;
  meetsRequirement: boolean;
}

/**
 * Hook to check if the connected user holds Polymarket positions for a list of bounties.
 *
 * For each bounty, calculates the position ID using:
 * 1. indexSet = 1 << outcomeIndex (1 for outcome 0, 2 for outcome 1, etc.)
 * 2. collectionId = CTF.getCollectionId(bytes32(0), conditionId, indexSet)
 * 3. positionId = CTF.getPositionId(USDC, collectionId)
 * 4. balance = CTF.balanceOf(userAddress, positionId)
 *
 * NOTE: This only works on Polygon Mainnet (chainId 137) where Polymarket CTF is deployed.
 * On testnet, it will return empty results.
 */
export function useUserPolymarketPositions(bounties: Bounty[] | undefined) {
  const { address } = useAccount();
  const chainId = useChainId();

  // Only works on Polygon Mainnet
  const isPolygonMainnet = chainId === 137;

  // Build multicall queries for all bounties
  // We need to:
  // 1. Get collectionId for each bounty's condition + outcome
  // 2. Then get positionId from collectionId
  // 3. Then get balance
  //
  // Since getPositionId is pure, we can't easily batch with dependent calls,
  // so we'll compute position IDs client-side after getting collection IDs

  const collectionIdCalls = useMemo(() => {
    if (!bounties || bounties.length === 0 || !isPolygonMainnet) {
      return [];
    }

    return bounties.map((bounty) => ({
      address: POLYMARKET_CTF as Address,
      abi: CTF_ABI,
      functionName: "getCollectionId" as const,
      args: [
        "0x0000000000000000000000000000000000000000000000000000000000000000" as Hex, // parentCollectionId (root)
        bounty.conditionId,
        1n << BigInt(bounty.desiredOutcome), // indexSet: 1 << outcomeIndex
      ],
    }));
  }, [bounties, isPolygonMainnet]);

  const {
    data: collectionIds,
    isLoading: loadingCollections,
  } = useReadContracts({
    contracts: collectionIdCalls,
    query: {
      enabled: collectionIdCalls.length > 0 && isPolygonMainnet,
    },
  });

  // Build position ID calls from collection IDs
  const positionIdCalls = useMemo(() => {
    if (!collectionIds || !isPolygonMainnet) {
      return [];
    }

    return collectionIds
      .filter((result) => result.status === "success" && result.result)
      .map((result) => ({
        address: POLYMARKET_CTF as Address,
        abi: CTF_ABI,
        functionName: "getPositionId" as const,
        args: [USDC_COLLATERAL as Address, result.result as Hex],
      }));
  }, [collectionIds, isPolygonMainnet]);

  const {
    data: positionIds,
    isLoading: loadingPositions,
  } = useReadContracts({
    contracts: positionIdCalls,
    query: {
      enabled: positionIdCalls.length > 0 && isPolygonMainnet,
    },
  });

  // Build balance calls from position IDs
  const balanceCalls = useMemo(() => {
    if (!positionIds || !address || !isPolygonMainnet) {
      return [];
    }

    return positionIds
      .filter((result) => result.status === "success" && result.result !== undefined)
      .map((result) => ({
        address: POLYMARKET_CTF as Address,
        abi: CTF_ABI,
        functionName: "balanceOf" as const,
        args: [address, result.result as bigint],
      }));
  }, [positionIds, address, isPolygonMainnet]);

  const {
    data: balances,
    isLoading: loadingBalances,
    refetch,
  } = useReadContracts({
    contracts: balanceCalls,
    query: {
      enabled: balanceCalls.length > 0 && !!address && isPolygonMainnet,
      // Refresh every 30 seconds
      refetchInterval: 30000,
    },
  });

  // Combine all results
  const results: Map<string, PositionCheckResult> = useMemo(() => {
    const map = new Map<string, PositionCheckResult>();

    if (!bounties || !balances || !isPolygonMainnet) {
      return map;
    }

    // Match balances back to bounties
    // This assumes the order is preserved through the multicalls
    let validIndex = 0;
    bounties.forEach((bounty, i) => {
      // Check if this bounty had valid collection/position IDs
      const collectionResult = collectionIds?.[i];
      if (collectionResult?.status !== "success") {
        return;
      }

      const balanceResult = balances[validIndex];
      validIndex++;

      if (balanceResult?.status === "success") {
        const userBalance = balanceResult.result as bigint;
        map.set(bounty.bountyId.toString(), {
          bountyId: bounty.bountyId,
          conditionId: bounty.conditionId,
          desiredOutcome: bounty.desiredOutcome,
          minStakeRequired: bounty.minStakeRequired,
          userBalance,
          hasPosition: userBalance > 0n,
          meetsRequirement: userBalance >= bounty.minStakeRequired,
        });
      }
    });

    return map;
  }, [bounties, balances, collectionIds, isPolygonMainnet]);

  return {
    positions: results,
    isLoading: loadingCollections || loadingPositions || loadingBalances,
    isPolygonMainnet,
    refetch,
  };
}

/**
 * Hook to check a single bounty's position for the connected user.
 * More efficient for single bounty pages.
 */
export function useUserPositionForBounty(bounty: Bounty | undefined) {
  const { address } = useAccount();
  const chainId = useChainId();

  const isPolygonMainnet = chainId === 137;
  const enabled = !!bounty && !!address && isPolygonMainnet;

  // Calculate indexSet: 1 << outcomeIndex
  const indexSet = bounty ? 1n << BigInt(bounty.desiredOutcome) : 0n;

  // Step 1: Get collection ID
  const { data: collectionId, isLoading: loadingCollection } = useReadContracts({
    contracts: [{
      address: POLYMARKET_CTF as Address,
      abi: CTF_ABI,
      functionName: "getCollectionId",
      args: [
        "0x0000000000000000000000000000000000000000000000000000000000000000" as Hex,
        bounty?.conditionId || "0x0000000000000000000000000000000000000000000000000000000000000000" as Hex,
        indexSet,
      ],
    }],
    query: { enabled },
  });

  const collectionIdResult = collectionId?.[0]?.status === "success"
    ? collectionId[0].result as Hex
    : undefined;

  // Step 2: Get position ID
  const { data: positionId, isLoading: loadingPosition } = useReadContracts({
    contracts: [{
      address: POLYMARKET_CTF as Address,
      abi: CTF_ABI,
      functionName: "getPositionId",
      args: [USDC_COLLATERAL as Address, collectionIdResult || "0x0000000000000000000000000000000000000000000000000000000000000000" as Hex],
    }],
    query: { enabled: !!collectionIdResult },
  });

  const positionIdResult = positionId?.[0]?.status === "success"
    ? positionId[0].result as bigint
    : undefined;

  // Step 3: Get balance
  const { data: balance, isLoading: loadingBalance, refetch } = useReadContracts({
    contracts: [{
      address: POLYMARKET_CTF as Address,
      abi: CTF_ABI,
      functionName: "balanceOf",
      args: [address || "0x0000000000000000000000000000000000000000" as Address, positionIdResult || 0n],
    }],
    query: {
      enabled: !!positionIdResult && !!address,
      refetchInterval: 30000,
    },
  });

  const userBalance = balance?.[0]?.status === "success"
    ? balance[0].result as bigint
    : 0n;

  const result: PositionCheckResult | undefined = bounty ? {
    bountyId: bounty.bountyId,
    conditionId: bounty.conditionId,
    desiredOutcome: bounty.desiredOutcome,
    minStakeRequired: bounty.minStakeRequired,
    userBalance,
    hasPosition: userBalance > 0n,
    meetsRequirement: userBalance >= bounty.minStakeRequired,
  } : undefined;

  return {
    position: result,
    isLoading: loadingCollection || loadingPosition || loadingBalance,
    isPolygonMainnet,
    refetch,
  };
}
