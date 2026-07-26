"use client";

import { useQuery } from "@tanstack/react-query";
import {
  searchMarkets,
  getActiveMarkets,
  getMarketByConditionId,
  PolymarketMarket,
} from "@/lib/polymarket";

// Hook to search markets
export function useSearchMarkets(query: string) {
  return useQuery({
    queryKey: ["polymarket", "search", query],
    queryFn: () => searchMarkets(query),
    enabled: query.length >= 2,
    staleTime: 60 * 1000, // 1 minute
  });
}

// Hook to get active markets
export function useActiveMarkets(limit = 20) {
  return useQuery({
    queryKey: ["polymarket", "active", limit],
    queryFn: () => getActiveMarkets(limit),
    staleTime: 60 * 1000,
  });
}

// Hook to get market by condition ID
export function useMarketByConditionId(conditionId: string | undefined) {
  return useQuery({
    queryKey: ["polymarket", "condition", conditionId],
    queryFn: () => getMarketByConditionId(conditionId!),
    enabled: !!conditionId && conditionId.length > 10,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
