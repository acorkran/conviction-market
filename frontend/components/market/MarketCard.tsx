"use client";

import Link from "next/link";
import Image from "next/image";
import {
  PolymarketMarket,
  formatOdds,
  formatVolume,
  formatLiquidity,
  suggestBounty,
  BountySuggestion,
  getCardType,
  getDisplayTags,
  CardType
} from "@/lib/polymarket";
import { formatUSDC } from "@/lib/utils";

// Simplified bounty type for display
interface ActiveBounty {
  bountyId: string;
  desiredOutcome: number;
  bountyAmount: bigint;
  minStakeRequired: bigint;
}

interface MarketCardProps {
  market: PolymarketMarket;
  activeBounties?: ActiveBounty[];
}

// Category color mapping (Polymarket-style)
const CATEGORY_COLORS: Record<string, string> = {
  politics: "bg-purple-500/20 text-purple-300 border-purple-500/30",
  crypto: "bg-orange-500/20 text-orange-300 border-orange-500/30",
  bitcoin: "bg-orange-500/20 text-orange-300 border-orange-500/30",
  sports: "bg-green-500/20 text-green-300 border-green-500/30",
  nfl: "bg-green-500/20 text-green-300 border-green-500/30",
  nba: "bg-green-500/20 text-green-300 border-green-500/30",
  "pop-culture": "bg-pink-500/20 text-pink-300 border-pink-500/30",
  economy: "bg-blue-500/20 text-blue-300 border-blue-500/30",
  science: "bg-cyan-500/20 text-cyan-300 border-cyan-500/30",
  default: "bg-gray-500/20 text-gray-300 border-gray-500/30",
};

function getCategoryColor(slug: string): string {
  return CATEGORY_COLORS[slug.toLowerCase()] || CATEGORY_COLORS.default;
}

// Format time remaining
function formatTimeRemaining(endDate: string): string {
  const end = new Date(endDate);
  const now = new Date();
  const diff = end.getTime() - now.getTime();

  if (diff < 0) return "Ended";

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

  if (days > 30) {
    const months = Math.floor(days / 30);
    return `${months}mo`;
  } else if (days > 0) {
    return `${days}d`;
  } else if (hours > 0) {
    return `${hours}h`;
  }
  return "< 1h";
}

export function MarketCard({ market, activeBounties = [] }: MarketCardProps) {
  const odds = formatOdds(market.outcomePrices);
  const volume = formatVolume(market.volume);
  const liquidity = formatLiquidity(market.liquidity);
  const cardType = getCardType(market);
  const displayTags = getDisplayTags(market, 2);

  // Get best active bounty or compute suggestion
  const bestBounty = activeBounties.length > 0
    ? activeBounties.sort((a, b) => Number(b.bountyAmount - a.bountyAmount))[0]
    : null;

  // Compute suggestions for both outcomes
  const yesSuggestion = suggestBounty(market, 0);
  const noSuggestion = suggestBounty(market, 1);

  const hasActiveBounty = bestBounty !== null;
  const bountyCount = activeBounties.length;

  // Determine if this is a sports matchup
  const isSportsMatchup = cardType === 'sports' && (market.question.includes(' vs ') || market.question.includes(' vs. '));

  return (
    <div className="group bg-[#1a1b23] rounded-2xl border border-gray-800 hover:border-gray-700 transition-all duration-200 hover:shadow-xl hover:shadow-black/20 overflow-hidden">
      {/* Card Header with Image */}
      <div className="relative">
        {/* Market Image - Full width banner style */}
        {market.image && (
          <div className="h-28 w-full overflow-hidden bg-gradient-to-br from-gray-800 to-gray-900">
            <Image
              src={market.image}
              alt=""
              width={400}
              height={112}
              className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
              unoptimized
            />
            {/* Gradient overlay */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#1a1b23] via-transparent to-transparent" />
          </div>
        )}

        {/* Tags overlay */}
        {displayTags.length > 0 && (
          <div className="absolute top-3 left-3 flex gap-1.5">
            {displayTags.map((tag) => (
              <span
                key={tag.slug}
                className={`px-2 py-0.5 text-[10px] font-medium rounded-full border ${getCategoryColor(tag.slug)}`}
              >
                {tag.label}
              </span>
            ))}
          </div>
        )}

        {/* Active bounty indicator */}
        {hasActiveBounty && (
          <div className="absolute top-3 right-3">
            <span className="px-2 py-0.5 bg-green-500 text-white text-[10px] font-bold rounded-full shadow-lg shadow-green-500/30">
              BOUNTY
            </span>
          </div>
        )}
      </div>

      {/* Market Content */}
      <div className="p-4">
        {/* Question */}
        <h3 className="text-white font-semibold text-[15px] leading-snug line-clamp-2 mb-3 group-hover:text-blue-100 transition-colors">
          {market.question}
        </h3>

        {/* Odds Display - Polymarket Style */}
        {isSportsMatchup ? (
          <SportsOddsDisplay market={market} odds={odds} />
        ) : (
          <StandardOddsDisplay odds={odds} cardType={cardType} />
        )}

        {/* Stats Row */}
        <div className="flex items-center gap-3 mt-3 text-xs text-gray-500">
          <span className="flex items-center gap-1">
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
            {volume}
          </span>
          <span className="text-gray-700">|</span>
          <span>{liquidity} Liq</span>
          {market.endDate && (
            <>
              <span className="text-gray-700">|</span>
              <span className="flex items-center gap-1">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                {formatTimeRemaining(market.endDate)}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Bounty Section */}
      <div className="border-t border-gray-800 p-4 bg-[#15161d]">
        {hasActiveBounty ? (
          <ActiveBountyDisplay
            bounty={bestBounty!}
            bountyCount={bountyCount}
          />
        ) : (
          <SuggestedBountyDisplay
            market={market}
            yesSuggestion={yesSuggestion}
            noSuggestion={noSuggestion}
          />
        )}
      </div>
    </div>
  );
}

// Standard odds display for binary/general markets
function StandardOddsDisplay({ odds, cardType }: { odds: { yes: number; no: number }; cardType: CardType }) {
  const leadingOutcome = odds.yes >= odds.no ? 'yes' : 'no';
  const leadingPercent = leadingOutcome === 'yes' ? odds.yes : odds.no;

  return (
    <div className="space-y-2">
      {/* Large probability display */}
      <div className="flex items-baseline gap-2">
        <span className={`text-3xl font-bold ${leadingOutcome === 'yes' ? 'text-green-400' : 'text-red-400'}`}>
          {leadingPercent}%
        </span>
        <span className="text-sm text-gray-500 font-medium">
          {leadingOutcome === 'yes' ? 'Yes' : 'No'}
        </span>
      </div>

      {/* Odds bar */}
      <div className="h-2 w-full rounded-full overflow-hidden flex bg-gray-800">
        <div
          className="bg-gradient-to-r from-green-500 to-green-400 transition-all duration-300"
          style={{ width: `${odds.yes}%` }}
        />
        <div
          className="bg-gradient-to-r from-red-500 to-red-400 transition-all duration-300"
          style={{ width: `${odds.no}%` }}
        />
      </div>

      {/* Labels */}
      <div className="flex justify-between text-xs">
        <span className="text-green-400 font-medium">Yes {odds.yes}%</span>
        <span className="text-red-400 font-medium">No {odds.no}%</span>
      </div>
    </div>
  );
}

// Sports-specific odds display with team matchup
function SportsOddsDisplay({ market, odds }: { market: PolymarketMarket; odds: { yes: number; no: number } }) {
  // Try to extract team names from question
  const vsMatch = market.question.match(/(.+?)\s+vs\.?\s+(.+?)(\?|$)/i);
  const team1 = vsMatch?.[1]?.trim() || 'Team 1';
  const team2 = vsMatch?.[2]?.trim().replace(/\?$/, '') || 'Team 2';

  return (
    <div className="space-y-2">
      {/* Team matchup display */}
      <div className="flex items-center justify-between">
        <div className="flex-1 text-center">
          <div className="text-white font-semibold text-sm truncate">{team1}</div>
          <div className="text-2xl font-bold text-green-400">{odds.yes}%</div>
        </div>
        <div className="px-3 text-gray-600 font-bold text-xs">VS</div>
        <div className="flex-1 text-center">
          <div className="text-white font-semibold text-sm truncate">{team2}</div>
          <div className="text-2xl font-bold text-red-400">{odds.no}%</div>
        </div>
      </div>

      {/* Odds bar */}
      <div className="h-1.5 w-full rounded-full overflow-hidden flex bg-gray-800">
        <div
          className="bg-green-500 transition-all duration-300"
          style={{ width: `${odds.yes}%` }}
        />
        <div
          className="bg-red-500 transition-all duration-300"
          style={{ width: `${odds.no}%` }}
        />
      </div>
    </div>
  );
}

// Active bounty display component
function ActiveBountyDisplay({ bounty, bountyCount }: { bounty: ActiveBounty; bountyCount: number }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 bg-green-500/20 text-green-400 text-xs font-semibold rounded-full border border-green-500/30">
            Active Bounty
          </span>
          {bountyCount > 1 && (
            <span className="text-xs text-gray-500">+{bountyCount - 1} more</span>
          )}
        </div>
        <span className={`text-xs font-semibold px-2 py-0.5 rounded ${
          bounty.desiredOutcome === 0
            ? 'bg-green-500/20 text-green-400'
            : 'bg-red-500/20 text-red-400'
        }`}>
          {bounty.desiredOutcome === 0 ? 'YES' : 'NO'}
        </span>
      </div>
      <div className="flex items-center justify-between">
        <div>
          <span className="text-2xl font-bold text-white">${formatUSDC(bounty.bountyAmount)}</span>
          <span className="text-gray-500 text-sm ml-2">
            for ${formatUSDC(bounty.minStakeRequired)} stake
          </span>
        </div>
        <Link
          href={`/app/bounty/${bounty.bountyId}`}
          className="px-4 py-2 bg-green-600 hover:bg-green-500 text-white text-sm font-semibold rounded-xl transition-colors shadow-lg shadow-green-600/20"
        >
          Claim
        </Link>
      </div>
    </div>
  );
}

// Suggested bounty display component
function SuggestedBountyDisplay({
  market,
  yesSuggestion,
  noSuggestion
}: {
  market: PolymarketMarket;
  yesSuggestion: BountySuggestion;
  noSuggestion: BountySuggestion;
}) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <span className="px-2 py-0.5 bg-blue-500/20 text-blue-400 text-xs font-semibold rounded-full border border-blue-500/30">
          Suggested
        </span>
        <span className="text-[11px] text-gray-500 truncate">{yesSuggestion.reasoning}</span>
      </div>

      {/* Two-column suggestion for YES and NO */}
      <div className="grid grid-cols-2 gap-2 mb-3">
        <SuggestionBox outcome="YES" suggestion={yesSuggestion} />
        <SuggestionBox outcome="NO" suggestion={noSuggestion} />
      </div>

      <Link
        href={`/app/create?market=${encodeURIComponent(market.conditionId)}`}
        className="block w-full py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-xl transition-colors text-center shadow-lg shadow-blue-600/20"
      >
        Create Bounty
      </Link>
    </div>
  );
}

// Helper component for suggestion display
function SuggestionBox({ outcome, suggestion }: { outcome: "YES" | "NO"; suggestion: BountySuggestion }) {
  const isYes = outcome === "YES";
  return (
    <div className={`rounded-xl p-3 ${
      isYes
        ? 'bg-green-500/10 border border-green-500/20'
        : 'bg-red-500/10 border border-red-500/20'
    }`}>
      <div className={`text-xs font-semibold mb-1 ${isYes ? 'text-green-400' : 'text-red-400'}`}>
        {outcome}
      </div>
      <div className="text-white font-bold text-lg">${suggestion.bountyAmount}</div>
      <div className="text-xs text-gray-500">
        ${suggestion.minStake} stake
      </div>
    </div>
  );
}

// Loading skeleton
export function MarketCardSkeleton() {
  return (
    <div className="bg-[#1a1b23] rounded-2xl border border-gray-800 overflow-hidden animate-pulse">
      {/* Image skeleton */}
      <div className="h-28 bg-gray-800" />

      {/* Content skeleton */}
      <div className="p-4">
        <div className="h-5 bg-gray-800 rounded w-4/5 mb-2" />
        <div className="h-4 bg-gray-800 rounded w-3/5 mb-4" />

        {/* Odds skeleton */}
        <div className="h-8 bg-gray-800 rounded-lg mb-2" />
        <div className="h-2 bg-gray-800 rounded-full mb-3" />

        {/* Stats skeleton */}
        <div className="flex gap-3">
          <div className="h-3 bg-gray-800 rounded w-16" />
          <div className="h-3 bg-gray-800 rounded w-16" />
          <div className="h-3 bg-gray-800 rounded w-12" />
        </div>
      </div>

      {/* Bounty section skeleton */}
      <div className="border-t border-gray-800 p-4 bg-[#15161d]">
        <div className="h-4 bg-gray-800 rounded w-24 mb-3" />
        <div className="grid grid-cols-2 gap-2 mb-3">
          <div className="h-16 bg-gray-800 rounded-xl" />
          <div className="h-16 bg-gray-800 rounded-xl" />
        </div>
        <div className="h-10 bg-gray-800 rounded-xl" />
      </div>
    </div>
  );
}
