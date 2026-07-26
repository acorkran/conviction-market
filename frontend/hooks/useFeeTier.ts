"use client";

import { useAccount, useReadContract } from "wagmi";
import { Address, formatUnits } from "viem";
import {
  CONVICTION_MARKET_ABI,
  FEE_TIERS,
  FeeTier,
  getTierFromCP,
  getNextTier,
} from "@/lib/contracts";
import { useContracts } from "./useConvictionMarket";
import { usePointsBalance } from "./useConvictionPoints";

export interface FeeTierInfo {
  // Current tier info
  tier: FeeTier;
  tierName: string;
  feeRate: number; // basis points
  feePercent: string;

  // VP balance
  cpBalance: bigint | undefined;
  formattedCpBalance: string;

  // Progress to next tier
  nextTier: FeeTier | null;
  cpToNextTier: bigint;
  progressPercent: number;

  // Savings calculation
  baseFeePercent: string;
  savings: string; // e.g., "saving 1%"

  // Loading state
  isLoading: boolean;
}

/**
 * Hook to get user's fee tier information based on their VP balance
 */
export function useFeeTier(address?: Address): FeeTierInfo {
  const { address: connectedAddress } = useAccount();
  const targetAddress = address || connectedAddress;
  const contracts = useContracts();

  // Get VP balance
  const { data: cpBalance, isLoading: balanceLoading } = usePointsBalance(targetAddress);

  // Get on-chain fee rate (optional - can use local calculation instead)
  const { data: onChainFeeRate, isLoading: feeLoading } = useReadContract({
    address: contracts.convictionMarket,
    abi: CONVICTION_MARKET_ABI,
    functionName: "getFeeRate",
    args: targetAddress ? [targetAddress] : undefined,
    query: { enabled: !!targetAddress },
  });

  // Calculate tier locally (doesn't need contract call)
  const tier = getTierFromCP(cpBalance);
  const nextTier = getNextTier(tier);

  // Calculate progress to next tier
  let cpToNextTier = 0n;
  let progressPercent = 100;

  if (nextTier && cpBalance !== undefined) {
    cpToNextTier = nextTier.threshold - cpBalance;
    if (cpToNextTier < 0n) cpToNextTier = 0n;

    // Progress within current tier range
    const tierRangeStart = tier.threshold;
    const tierRangeEnd = nextTier.threshold;
    const tierRange = tierRangeEnd - tierRangeStart;
    const progressInTier = cpBalance - tierRangeStart;

    if (tierRange > 0n) {
      progressPercent = Number((progressInTier * 100n) / tierRange);
      if (progressPercent > 100) progressPercent = 100;
      if (progressPercent < 0) progressPercent = 0;
    }
  }

  // Calculate savings vs base rate
  const baseTier = FEE_TIERS[0];
  const savingsBps = baseTier.feeBps - tier.feeBps;
  const savingsPercent = savingsBps / 100;

  return {
    tier,
    tierName: tier.name,
    feeRate: tier.feeBps,
    feePercent: tier.feePercent,
    cpBalance,
    formattedCpBalance: cpBalance
      ? Number(formatUnits(cpBalance, 18)).toLocaleString(undefined, {
          maximumFractionDigits: 0,
        })
      : "0",
    nextTier,
    cpToNextTier,
    progressPercent,
    baseFeePercent: baseTier.feePercent,
    savings: savingsBps > 0 ? `saving ${savingsPercent.toFixed(2)}%` : "",
    isLoading: balanceLoading || feeLoading,
  };
}

/**
 * Hook to calculate payout for a given bounty amount with user's tier
 */
export function useCalculatePayoutForUser(bountyAmount: bigint, address?: Address) {
  const { address: connectedAddress } = useAccount();
  const targetAddress = address || connectedAddress;
  const contracts = useContracts();

  return useReadContract({
    address: contracts.convictionMarket,
    abi: CONVICTION_MARKET_ABI,
    functionName: "calculatePayoutForUser",
    args: targetAddress && bountyAmount > 0n ? [bountyAmount, targetAddress] : undefined,
    query: { enabled: !!targetAddress && bountyAmount > 0n },
  });
}

/**
 * Get formatted tier display for a given VP amount
 */
export function formatTierProgress(cpBalance: bigint | undefined): string {
  const tier = getTierFromCP(cpBalance);
  const nextTier = getNextTier(tier);

  if (!nextTier) {
    return `${tier.name} (Max tier)`;
  }

  if (!cpBalance) {
    const needed = Number(formatUnits(nextTier.threshold, 18)).toLocaleString();
    return `${needed} VP to ${nextTier.name}`;
  }

  const cpToNext = nextTier.threshold - cpBalance;
  const needed = Number(formatUnits(cpToNext, 18)).toLocaleString();
  return `${needed} VP to ${nextTier.name} (${nextTier.feePercent})`;
}
