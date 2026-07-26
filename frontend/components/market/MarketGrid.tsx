"use client";

import { useState, useMemo } from "react";
import { MarketCard, MarketCardSkeleton } from "./MarketCard";
import { CategoryTabs, MarketCategory } from "./CategoryTabs";
import { useMarketsWithBounties, MarketWithBounties } from "@/hooks/useMarketsWithBounties";
import { useSearchMarkets } from "@/hooks/usePolymarket";
import { suggestBounty } from "@/lib/polymarket";

// Category keywords for client-side filtering
const CATEGORY_KEYWORDS: Record<MarketCategory, string[]> = {
  all: [],
  trending: [], // Show all for trending
  crypto: ["bitcoin", "btc", "ethereum", "eth", "crypto", "token", "coin", "defi", "nft", "blockchain", "solana", "xrp", "doge"],
  sports: ["nfl", "nba", "mlb", "nhl", "super bowl", "champion", "win", "playoff", "football", "basketball", "baseball", "soccer", "premier league", "world cup", "ufc", "boxing", "tennis", "golf"],
  politics: ["president", "election", "trump", "biden", "congress", "senate", "governor", "vote", "republican", "democrat", "political", "government", "fed", "federal reserve", "interest rate"],
  "pop-culture": ["movie", "oscar", "grammy", "celebrity", "album", "artist", "music", "film", "tv", "show", "netflix", "spotify", "tiktok", "youtube", "influencer"],
};

function matchesCategory(market: MarketWithBounties, category: MarketCategory): boolean {
  if (category === "all" || category === "trending") return true;

  const keywords = CATEGORY_KEYWORDS[category];
  const question = market.market.question.toLowerCase();
  const description = (market.market.description || "").toLowerCase();

  return keywords.some(keyword =>
    question.includes(keyword) || description.includes(keyword)
  );
}

export function MarketGrid() {
  const [category, setCategory] = useState<MarketCategory>("all");
  const [searchQuery, setSearchQuery] = useState("");

  // Use search if query is entered, otherwise use trending markets
  const isSearching = searchQuery.length >= 2;

  const {
    markets: trendingMarkets,
    isLoading: trendingLoading,
    totalMarketsWithBounties,
    totalActiveBounties,
  } = useMarketsWithBounties(100); // Fetch more to allow for filtering

  const { data: searchResults, isLoading: searchLoading } = useSearchMarkets(searchQuery);

  // For search results, we need to add bounty info (simplified - just show suggestions)
  const allMarkets = isSearching
    ? (searchResults || []).map((market) => ({
        market,
        activeBounties: [],
        suggestedBountyYes: suggestBounty(market, 0),
        suggestedBountyNo: suggestBounty(market, 1),
        hasActiveBounty: false,
        bestBounty: null,
      }))
    : trendingMarkets;

  // Apply category filter
  const displayMarkets = useMemo(() => {
    if (isSearching) return allMarkets;
    return allMarkets.filter(m => matchesCategory(m, category));
  }, [allMarkets, category, isSearching]);

  const isLoading = isSearching ? searchLoading : trendingLoading;

  return (
    <div className="space-y-6">
      {/* Search Bar */}
      <div className="relative">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search markets..."
          className="w-full px-4 py-3 pl-10 bg-gray-800 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
        />
        <svg
          className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
          />
        </svg>
        {searchQuery && (
          <button
            onClick={() => setSearchQuery("")}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>

      {/* Category Tabs - only show when not searching */}
      {!isSearching && (
        <CategoryTabs selected={category} onChange={setCategory} />
      )}

      {/* Stats Bar - Only show when there are active bounties */}
      {!isSearching && totalActiveBounties > 0 && (
        <div className="flex flex-wrap gap-4 text-sm">
          <div className="px-3 py-1.5 bg-gray-800 rounded-lg">
            <span className="text-gray-400">Markets with Bounties: </span>
            <span className="text-green-400 font-medium">{totalMarketsWithBounties}</span>
          </div>
          <div className="px-3 py-1.5 bg-gray-800 rounded-lg">
            <span className="text-gray-400">Active Bounties: </span>
            <span className="text-blue-400 font-medium">{totalActiveBounties}</span>
          </div>
        </div>
      )}

      {/* Search Results Header */}
      {isSearching && searchResults && (
        <div className="text-sm text-gray-400">
          Found {searchResults.length} markets for &quot;{searchQuery}&quot;
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="grid gap-3 sm:gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <MarketCardSkeleton key={i} />
          ))}
        </div>
      )}

      {/* Markets Grid */}
      {!isLoading && displayMarkets.length > 0 && (
        <div className="grid gap-3 sm:gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-3">
          {displayMarkets.map((item) => (
            <MarketCard
              key={item.market.conditionId}
              market={item.market}
              activeBounties={item.activeBounties.map((b) => ({
                bountyId: b.bountyId,
                desiredOutcome: b.desiredOutcome,
                bountyAmount: b.bountyAmount,
                minStakeRequired: b.minStakeRequired,
              }))}
            />
          ))}
        </div>
      )}

      {/* Empty State */}
      {!isLoading && displayMarkets.length === 0 && (
        <div className="text-center py-12 bg-gray-800/50 rounded-lg">
          {isSearching ? (
            <>
              <p className="text-gray-400">No markets found for &quot;{searchQuery}&quot;</p>
              <p className="text-sm text-gray-500 mt-2">Try a different search term</p>
            </>
          ) : (
            <>
              <p className="text-gray-400">No markets available</p>
              <p className="text-sm text-gray-500 mt-2">Check back later for trending markets</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
