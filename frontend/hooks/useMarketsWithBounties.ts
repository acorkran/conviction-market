"use client";

import { useMemo } from "react";
import { useActiveMarkets } from "./usePolymarket";
import { useSubgraphOpenBounties, SimpleBounty } from "./useSubgraph";
import { PolymarketMarket, suggestBounty, BountySuggestion } from "@/lib/polymarket";

export interface MarketWithBounties {
  market: PolymarketMarket;
  activeBounties: SimpleBounty[];
  suggestedBountyYes: BountySuggestion;
  suggestedBountyNo: BountySuggestion;
  hasActiveBounty: boolean;
  bestBounty: SimpleBounty | null;
}

interface UseMarketsWithBountiesResult {
  markets: MarketWithBounties[];
  isLoading: boolean;
  error: Error | null;
  // Stats
  totalMarketsWithBounties: number;
  totalActiveBounties: number;
}

export function useMarketsWithBounties(limit: number = 20): UseMarketsWithBountiesResult {
  // Fetch trending markets from Polymarket
  const {
    data: polymarketMarkets,
    isLoading: marketsLoading,
    error: marketsError,
  } = useActiveMarkets(limit);

  // Fetch all open bounties from our protocol
  const {
    data: bountyMap,
    isLoading: bountiesLoading,
    error: bountiesError,
  } = useSubgraphOpenBounties();

  // Combine markets with bounty data
  const result = useMemo(() => {
    if (!polymarketMarkets) {
      return {
        markets: [],
        totalMarketsWithBounties: 0,
        totalActiveBounties: 0,
      };
    }

    let totalMarketsWithBounties = 0;
    let totalActiveBounties = 0;

    const markets: MarketWithBounties[] = polymarketMarkets.map((market) => {
      // Find bounties for this market's conditionId
      const conditionKey = market.conditionId.toLowerCase();
      const activeBounties = bountyMap?.get(conditionKey) || [];

      // Calculate suggestions for both outcomes
      const suggestedBountyYes = suggestBounty(market, 0);
      const suggestedBountyNo = suggestBounty(market, 1);

      // Find the best bounty (highest amount)
      const bestBounty = activeBounties.length > 0
        ? activeBounties.reduce((best, current) =>
            current.bountyAmount > best.bountyAmount ? current : best
          )
        : null;

      const hasActiveBounty = activeBounties.length > 0;
      if (hasActiveBounty) {
        totalMarketsWithBounties++;
        totalActiveBounties += activeBounties.length;
      }

      return {
        market,
        activeBounties,
        suggestedBountyYes,
        suggestedBountyNo,
        hasActiveBounty,
        bestBounty,
      };
    });

    // Sort: markets with active bounties first, then by volume
    markets.sort((a, b) => {
      // Active bounties first
      if (a.hasActiveBounty && !b.hasActiveBounty) return -1;
      if (!a.hasActiveBounty && b.hasActiveBounty) return 1;

      // Then by bounty amount if both have bounties
      if (a.hasActiveBounty && b.hasActiveBounty) {
        return Number(b.bestBounty!.bountyAmount - a.bestBounty!.bountyAmount);
      }

      // Then by volume
      const volA = parseFloat(a.market.volume) || 0;
      const volB = parseFloat(b.market.volume) || 0;
      return volB - volA;
    });

    return {
      markets,
      totalMarketsWithBounties,
      totalActiveBounties,
    };
  }, [polymarketMarkets, bountyMap]);

  return {
    ...result,
    isLoading: marketsLoading || bountiesLoading,
    error: (marketsError || bountiesError) as Error | null,
  };
}

// Hook to get markets filtered by whether they have bounties
export function useMarketsWithActiveBounties(): MarketWithBounties[] {
  const { markets } = useMarketsWithBounties(50);
  return useMemo(
    () => markets.filter((m) => m.hasActiveBounty),
    [markets]
  );
}
