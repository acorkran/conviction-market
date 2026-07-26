"use client";

import { useState, useEffect } from "react";
import { useSearchMarkets, useActiveMarkets } from "@/hooks/usePolymarket";
import { PolymarketMarket, formatOdds, formatVolume } from "@/lib/polymarket";

interface MarketSearchProps {
  onSelect: (market: PolymarketMarket) => void;
  selectedConditionId?: string;
}

export function MarketSearch({ onSelect, selectedConditionId }: MarketSearchProps) {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  const { data: searchResults, isLoading: isSearching } = useSearchMarkets(query);
  const { data: activeMarkets, isLoading: isLoadingActive } = useActiveMarkets(10);

  const markets = query.length >= 2 ? searchResults : activeMarkets;
  const isLoading = query.length >= 2 ? isSearching : isLoadingActive;

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest(".market-search-container")) {
        setIsOpen(false);
      }
    };
    document.addEventListener("click", handleClick);
    return () => document.removeEventListener("click", handleClick);
  }, []);

  const handleSelect = (market: PolymarketMarket) => {
    onSelect(market);
    setIsOpen(false);
    setQuery("");
  };

  return (
    <div className="market-search-container relative">
      <label className="block text-sm font-medium text-gray-300 mb-2">
        Search Polymarket
      </label>
      <input
        type="text"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setIsOpen(true);
        }}
        onFocus={() => setIsOpen(true)}
        placeholder="Search markets (e.g., 'Bitcoin', 'Election')..."
        className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
      />

      {selectedConditionId && (
        <div className="mt-2 text-xs text-gray-500 font-mono">
          Selected: {selectedConditionId.slice(0, 22)}...
        </div>
      )}

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute z-50 w-full mt-2 bg-gray-800 border border-gray-700 rounded-lg shadow-xl max-h-96 overflow-y-auto">
          {isLoading && (
            <div className="p-4 text-center text-gray-400">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-blue-500 mx-auto"></div>
              <p className="mt-2 text-sm">Loading markets...</p>
            </div>
          )}

          {!isLoading && markets && markets.length === 0 && (
            <div className="p-4 text-center text-gray-400">
              {query.length >= 2
                ? "No markets found"
                : "Type to search markets"}
            </div>
          )}

          {!isLoading && markets && markets.length > 0 && (
            <div>
              <div className="px-4 py-2 text-xs text-gray-500 border-b border-gray-700">
                {query.length >= 2 ? "Search Results" : "Popular Markets"}
              </div>
              {markets.map((market) => (
                <MarketOption
                  key={market.id}
                  market={market}
                  onSelect={handleSelect}
                  isSelected={market.conditionId === selectedConditionId}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface MarketOptionProps {
  market: PolymarketMarket;
  onSelect: (market: PolymarketMarket) => void;
  isSelected: boolean;
}

function MarketOption({ market, onSelect, isSelected }: MarketOptionProps) {
  const odds = formatOdds(market.outcomePrices);

  return (
    <button
      type="button"
      onClick={() => onSelect(market)}
      className={`w-full px-4 py-3 text-left hover:bg-gray-700 transition border-b border-gray-700 last:border-b-0 ${
        isSelected ? "bg-gray-700" : ""
      }`}
    >
      <div className="flex justify-between items-start gap-4">
        <div className="flex-1 min-w-0">
          <p className="text-white text-sm font-medium truncate">{market.question}</p>
          <div className="flex items-center gap-3 mt-1 text-xs text-gray-400">
            <span>Vol: {formatVolume(market.volume)}</span>
            <span>|</span>
            <span className="text-green-400">YES {odds.yes}%</span>
            <span className="text-red-400">NO {odds.no}%</span>
          </div>
        </div>
        {isSelected && (
          <span className="text-green-400 text-xs">Selected</span>
        )}
      </div>
    </button>
  );
}
