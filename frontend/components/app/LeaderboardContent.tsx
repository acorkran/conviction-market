"use client";

import { useSubgraphLeaderboard, useSubgraphProtocolStats } from "@/hooks/useSubgraph";
import { usePointsBalance } from "@/hooks/useConvictionPoints";
import { getTierFromCP } from "@/lib/contracts";
import { formatUnits } from "viem";
import { Address } from "viem";
import { useAccount } from "wagmi";

// Leaderboard entry with VP balance
function LeaderboardEntry({
  rank,
  address,
  totalEarned,
  totalBounties,
  isCurrentUser,
}: {
  rank: number;
  address: string;
  totalEarned: string;
  totalBounties: number;
  isCurrentUser: boolean;
}) {
  const { data: vpBalance } = usePointsBalance(address as Address);
  const tier = getTierFromCP(vpBalance);
  const formattedVP = vpBalance
    ? Number(formatUnits(vpBalance, 18)).toLocaleString(undefined, { maximumFractionDigits: 0 })
    : "0";
  const formattedEarned = (Number(totalEarned) / 1_000_000).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  // Rank styling
  const getRankStyle = () => {
    if (rank === 1) return "bg-yellow-500/20 text-yellow-400 border-yellow-500/50";
    if (rank === 2) return "bg-gray-400/20 text-gray-300 border-gray-400/50";
    if (rank === 3) return "bg-amber-700/20 text-amber-500 border-amber-600/50";
    return "bg-gray-800/50 text-gray-400 border-gray-700";
  };

  const getRankIcon = () => {
    if (rank === 1) return "🥇";
    if (rank === 2) return "🥈";
    if (rank === 3) return "🥉";
    return `#${rank}`;
  };

  // Discord perk badges
  const getDiscordPerk = () => {
    if (rank === 1) return { label: "Verum Legend", color: "text-yellow-400" };
    if (rank <= 3) return { label: "Verum Elite", color: "text-purple-400" };
    if (rank <= 10) return { label: "Top Hunter", color: "text-blue-400" };
    return null;
  };

  const discordPerk = getDiscordPerk();

  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4 p-3 sm:p-4 rounded-lg border ${getRankStyle()} ${
        isCurrentUser ? "ring-2 ring-blue-500" : ""
      }`}
    >
      {/* Top row: Rank + Address + Stats (mobile: stacked) */}
      <div className="flex items-center gap-3 sm:gap-4 flex-1 min-w-0">
        {/* Rank */}
        <div className="w-10 sm:w-12 text-center font-bold text-base sm:text-lg flex-shrink-0">{getRankIcon()}</div>

        {/* Address */}
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="font-mono text-xs sm:text-sm text-white truncate">
              {address.slice(0, 6)}...{address.slice(-4)}
            </span>
            {isCurrentUser && (
              <span className="px-1.5 sm:px-2 py-0.5 bg-blue-500/20 text-blue-400 text-[10px] sm:text-xs rounded-full">You</span>
            )}
            {discordPerk && (
              <span className={`px-1.5 sm:px-2 py-0.5 bg-gray-800 ${discordPerk.color} text-[10px] sm:text-xs rounded-full hidden sm:inline`}>
                {discordPerk.label}
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 mt-1 text-[10px] sm:text-xs text-gray-500">
            <span>{totalBounties} bounties</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[10px] sm:text-xs ${
                tier.name === "Bitcoin"
                  ? "bg-orange-500/20 text-orange-300"
                  : tier.name === "Diamond"
                  ? "bg-cyan-500/20 text-cyan-300"
                  : tier.name === "Platinum"
                  ? "bg-purple-500/20 text-purple-300"
                  : tier.name === "Gold"
                  ? "bg-yellow-500/20 text-yellow-300"
                  : tier.name === "Silver"
                  ? "bg-gray-400/20 text-gray-300"
                  : tier.name === "Bronze"
                  ? "bg-amber-700/20 text-amber-500"
                  : "bg-gray-700/50 text-gray-400"
              }`}
            >
              {tier.name}
            </span>
          </div>
        </div>

        {/* Stats */}
        <div className="text-right flex-shrink-0">
          <div className="text-amber-400 font-bold text-sm sm:text-base">{formattedVP} VP</div>
          <div className="text-gray-500 text-xs sm:text-sm">${formattedEarned}</div>
        </div>
      </div>
    </div>
  );
}

export default function LeaderboardContent() {
  const { address: currentUserAddress } = useAccount();
  const { data: leaderboard, isLoading } = useSubgraphLeaderboard(50);
  const { data: protocolStats } = useSubgraphProtocolStats();

  return (
    <div className="max-w-3xl mx-auto">
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-white mb-2">Verum Hunters</h1>
        <p className="text-gray-400">Top expressors by bounties claimed</p>
      </div>

      {/* Discord Perks Info */}
      <div className="mb-8 p-4 bg-gradient-to-r from-purple-900/20 to-blue-900/20 border border-purple-600/30 rounded-lg">
        <h2 className="text-sm font-medium text-purple-400 mb-3">Discord Perks</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3 text-sm">
          <div className="flex items-center gap-2">
            <span>🥇</span>
            <span className="text-yellow-400">Verum Legend</span>
          </div>
          <div className="flex items-center gap-2">
            <span>🏆</span>
            <span className="text-purple-400">Verum Elite</span>
            <span className="text-gray-500 text-xs">(Top 3)</span>
          </div>
          <div className="flex items-center gap-2">
            <span>⭐</span>
            <span className="text-blue-400">Top Hunter</span>
            <span className="text-gray-500 text-xs">(Top 10)</span>
          </div>
        </div>
      </div>

      {/* Protocol Stats */}
      {protocolStats && (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4 mb-8">
          <div className="bg-gray-800/50 rounded-lg p-3 sm:p-4 text-center">
            <div className="text-xl sm:text-2xl font-bold text-white">{protocolStats.uniqueExpressors}</div>
            <div className="text-gray-500 text-xs sm:text-sm">Total Hunters</div>
          </div>
          <div className="bg-gray-800/50 rounded-lg p-3 sm:p-4 text-center">
            <div className="text-xl sm:text-2xl font-bold text-white">{protocolStats.totalBountiesCompleted}</div>
            <div className="text-gray-500 text-xs sm:text-sm">Bounties Claimed</div>
          </div>
          <div className="bg-gray-800/50 rounded-lg p-3 sm:p-4 text-center col-span-2 sm:col-span-1">
            <div className="text-xl sm:text-2xl font-bold text-white">
              ${(Number(protocolStats.totalPayouts) / 1_000_000).toLocaleString()}
            </div>
            <div className="text-gray-500 text-xs sm:text-sm">Total Payouts</div>
          </div>
        </div>
      )}

      {/* Loading State */}
      {isLoading && (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-500 mx-auto"></div>
          <p className="mt-4 text-gray-400">Loading leaderboard...</p>
        </div>
      )}

      {/* Leaderboard */}
      {leaderboard && leaderboard.length > 0 && (
        <div className="space-y-3">
          {leaderboard.map((user, index) => (
            <LeaderboardEntry
              key={user.id}
              rank={index + 1}
              address={user.id}
              totalEarned={user.totalAmountEarned}
              totalBounties={Number(user.totalBountiesExpressed)}
              isCurrentUser={currentUserAddress?.toLowerCase() === user.id.toLowerCase()}
            />
          ))}
        </div>
      )}

      {/* Empty State */}
      {leaderboard && leaderboard.length === 0 && (
        <div className="text-center py-12 bg-gray-800/50 rounded-lg">
          <p className="text-gray-400 mb-2">No hunters yet.</p>
          <p className="text-gray-500 text-sm">Be the first to claim a bounty!</p>
        </div>
      )}

      {/* Footer Note */}
      <div className="mt-8 text-center text-xs text-gray-600">
        <p>Leaderboard updates every minute. VP balances are live from the blockchain.</p>
      </div>
    </div>
  );
}
