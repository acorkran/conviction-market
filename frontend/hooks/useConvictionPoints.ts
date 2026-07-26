"use client";

import { useReadContract, useWriteContract, useAccount, useWaitForTransactionReceipt } from "wagmi";
import { Address, formatUnits } from "viem";
import { CONTRACTS, CONVICTION_POINTS_ABI, CONVICTION_SHOP_ABI } from "@/lib/contracts";
import { useContracts } from "./useConvictionMarket";

// Item types from ConvictionShop
export enum ShopItemType {
  DIGITAL_BADGE = 0,
  DISCORD_ROLE = 1,
  MERCH_STICKER = 2,
  MERCH_TSHIRT = 3,
  MERCH_HOODIE = 4,
  MERCH_LIMITED = 5,
}

export interface ShopItem {
  pointsCost: bigint;
  itemType: ShopItemType;
  supply: bigint;
  redeemed: bigint;
  active: boolean;
  metadata: string;
}

export interface StreakInfo {
  currentStreak: bigint;
  multiplier: bigint;
  isActive: boolean;
}

// Get CP balance for a user
export function usePointsBalance(address: Address | undefined) {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionPoints,
    abi: CONVICTION_POINTS_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });
}

// Get streak info for a user
export function useStreakInfo(address: Address | undefined) {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionPoints,
    abi: CONVICTION_POINTS_ABI,
    functionName: "getStreakInfo",
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });
}

// Check if user has received first-time bonus
export function useHasFirstBonus(address: Address | undefined) {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionPoints,
    abi: CONVICTION_POINTS_ABI,
    functionName: "hasReceivedFirstBonus",
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });
}

// Get last activity timestamp
export function useLastActivity(address: Address | undefined) {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionPoints,
    abi: CONVICTION_POINTS_ABI,
    functionName: "lastActivityAt",
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });
}

// Get base rate and first bonus amount
export function usePointsRates() {
  const contracts = useContracts();

  const { data: baseRate } = useReadContract({
    address: contracts.convictionPoints,
    abi: CONVICTION_POINTS_ABI,
    functionName: "baseRate",
  });

  const { data: firstBonusAmount } = useReadContract({
    address: contracts.convictionPoints,
    abi: CONVICTION_POINTS_ABI,
    functionName: "firstBonusAmount",
  });

  return { baseRate, firstBonusAmount };
}

// ============ Shop Hooks ============

// Get all active shop items
export function useActiveShopItems() {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionShop,
    abi: CONVICTION_SHOP_ABI,
    functionName: "getActiveItems",
  });
}

// Get a specific shop item
export function useShopItem(itemId: bigint | undefined) {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionShop,
    abi: CONVICTION_SHOP_ABI,
    functionName: "getItem",
    args: itemId !== undefined ? [itemId] : undefined,
    query: { enabled: itemId !== undefined },
  });
}

// Get user's redemptions
export function useUserRedemptions(address: Address | undefined) {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionShop,
    abi: CONVICTION_SHOP_ABI,
    functionName: "getUserRedemptions",
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });
}

// Redeem a shop item
export function useRedeemItem() {
  const contracts = useContracts();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const redeem = (itemId: bigint) => {
    writeContract({
      address: contracts.convictionShop,
      abi: CONVICTION_SHOP_ABI,
      functionName: "redeem",
      args: [itemId],
    });
  };

  return { redeem, isPending, isConfirming, isSuccess, error, hash };
}

// ============ Formatted Hooks ============

// Get user's points info in a formatted way
export function useUserPointsInfo() {
  const { address } = useAccount();
  const { data: balance, isLoading: balanceLoading, refetch: refetchBalance } = usePointsBalance(address);
  const { data: streakData, isLoading: streakLoading, refetch: refetchStreak } = useStreakInfo(address);
  const { data: hasBonus, isLoading: bonusLoading } = useHasFirstBonus(address);
  const { data: lastActivity, isLoading: activityLoading } = useLastActivity(address);

  const isLoading = balanceLoading || streakLoading || bonusLoading || activityLoading;

  // Parse streak info
  const streakInfo: StreakInfo | undefined = streakData ? {
    currentStreak: streakData[0],
    multiplier: streakData[1],
    isActive: streakData[2],
  } : undefined;

  // Format balance (18 decimals)
  const formattedBalance = balance ? formatUnits(balance, 18) : "0";

  // Calculate time until streak expires (48h from last activity)
  const streakExpiresAt = lastActivity
    ? Number(lastActivity) + 48 * 60 * 60 // 48 hours in seconds
    : undefined;

  const refetch = () => {
    refetchBalance();
    refetchStreak();
  };

  return {
    address,
    balance,
    formattedBalance,
    streakInfo,
    hasReceivedBonus: hasBonus,
    lastActivity,
    streakExpiresAt,
    isLoading,
    refetch,
  };
}

// Get multiplier display text
export function getMultiplierText(multiplier: bigint | undefined): string {
  if (!multiplier) return "1x";
  const mult = Number(multiplier);
  if (mult >= 400) return "4x";
  if (mult >= 300) return "3x";
  if (mult >= 200) return "2x";
  return "1x";
}

// Get streak tier name
export function getStreakTier(streakDays: bigint | undefined): string {
  if (!streakDays) return "Newcomer";
  const days = Number(streakDays);
  if (days >= 30) return "Diamond";
  if (days >= 14) return "Gold";
  if (days >= 7) return "Silver";
  if (days >= 3) return "Bronze";
  return "Newcomer";
}

// Get item type display name
export function getItemTypeName(itemType: ShopItemType): string {
  switch (itemType) {
    case ShopItemType.DIGITAL_BADGE:
      return "Digital Badge";
    case ShopItemType.DISCORD_ROLE:
      return "Discord Role";
    case ShopItemType.MERCH_STICKER:
      return "Sticker Pack";
    case ShopItemType.MERCH_TSHIRT:
      return "T-Shirt";
    case ShopItemType.MERCH_HOODIE:
      return "Hoodie";
    case ShopItemType.MERCH_LIMITED:
      return "Limited Edition";
    default:
      return "Unknown";
  }
}
