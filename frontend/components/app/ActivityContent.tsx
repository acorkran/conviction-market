"use client";

import { useState, useEffect } from "react";
import { useAccount } from "wagmi";
import { useSponsorBounties, useExpressorBounties, useBounty } from "@/hooks/useConvictionMarket";
import { useUserPointsInfo, getMultiplierText, getStreakTier } from "@/hooks/useConvictionPoints";
import { BountyCard } from "@/components/bounty/BountyCard";
import { Bounty } from "@/types/bounty";
import { getTierFromCP, getNextTier, FEE_TIERS } from "@/lib/contracts";
import { formatUnits } from "viem";
import Link from "next/link";

type Tab = "sponsored" | "expressed";

// Streak info modal component
function StreakInfoCard({ onDismiss }: { onDismiss: () => void }) {
  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-gray-900 border border-gray-700 rounded-xl max-w-md w-full p-6 shadow-2xl">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-amber-500/20 flex items-center justify-center">
            <svg className="w-5 h-5 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-white">Daily Streaks</h2>
        </div>

        <div className="space-y-4 text-gray-300">
          <p>
            Streaks reward <span className="text-white font-medium">consistent participation</span>, not just logging in.
          </p>

          <div className="bg-gray-800/50 rounded-lg p-4 border border-gray-700">
            <p className="text-sm font-medium text-amber-400 mb-2">To maintain your streak:</p>
            <ul className="text-sm space-y-2">
              <li className="flex items-start gap-2">
                <span className="text-green-400 mt-0.5">✓</span>
                <span>Create a bounty, <span className="text-gray-400">or</span></span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-green-400 mt-0.5">✓</span>
                <span>Claim a bounty</span>
              </li>
            </ul>
          </div>

          <div className="text-sm text-gray-400">
            <p className="mb-2">Streak multipliers boost your VP earnings:</p>
            <div className="grid grid-cols-2 gap-2">
              <span className="bg-gray-800 px-2 py-1 rounded text-xs">3+ days = 2x</span>
              <span className="bg-gray-800 px-2 py-1 rounded text-xs">5+ days = 3x</span>
              <span className="bg-gray-800 px-2 py-1 rounded text-xs">7+ days = 4x</span>
              <span className="bg-gray-800 px-2 py-1 rounded text-xs text-orange-400">48h window</span>
            </div>
          </div>

          <p className="text-xs text-gray-500">
            You have 48 hours between activities to maintain your streak.
          </p>
        </div>

        <button
          onClick={onDismiss}
          className="w-full mt-6 px-4 py-3 bg-amber-600 hover:bg-amber-500 text-white font-medium rounded-lg transition"
        >
          Got it
        </button>
      </div>
    </div>
  );
}

function BountyCardWrapper({ bountyId }: { bountyId: bigint }) {
  const { data: bounty, isLoading } = useBounty(bountyId);

  if (isLoading || !bounty) {
    return (
      <div className="bg-gray-800 rounded-lg p-6 animate-pulse">
        <div className="h-8 bg-gray-700 rounded w-24 mb-4"></div>
        <div className="h-6 bg-gray-700 rounded w-full mb-2"></div>
        <div className="h-4 bg-gray-700 rounded w-3/4"></div>
      </div>
    );
  }

  return <BountyCard bounty={bounty as unknown as Bounty} />;
}

export default function ActivityContent() {
  const { address, isConnected } = useAccount();
  const [activeTab, setActiveTab] = useState<Tab>("sponsored");
  const [showStreakInfo, setShowStreakInfo] = useState(false);

  // Show streak info modal on first visit
  useEffect(() => {
    if (isConnected) {
      const hasSeenStreakInfo = localStorage.getItem("verum_streak_info_seen");
      if (!hasSeenStreakInfo) {
        setShowStreakInfo(true);
      }
    }
  }, [isConnected]);

  const dismissStreakInfo = () => {
    setShowStreakInfo(false);
    localStorage.setItem("verum_streak_info_seen", "true");
  };

  const { data: sponsorIds, isLoading: sponsorLoading } = useSponsorBounties(address);
  const { data: expressorIds, isLoading: expressorLoading } = useExpressorBounties(address);
  const {
    balance,
    formattedBalance,
    streakInfo,
    hasReceivedBonus,
    lastActivity,
    streakExpiresAt,
    isLoading: pointsLoading
  } = useUserPointsInfo();

  if (!isConnected) {
    return (
      <div className="max-w-4xl mx-auto text-center py-12">
        <h1 className="text-2xl font-bold text-white mb-4">My Activity</h1>
        <p className="text-gray-400">Please connect your wallet to view your activity.</p>
      </div>
    );
  }

  const currentIds = activeTab === "sponsored" ? sponsorIds : expressorIds;
  const isLoading = activeTab === "sponsored" ? sponsorLoading : expressorLoading;

  // Calculate streak and tier info
  const currentTier = getTierFromCP(balance);
  const nextTier = getNextTier(currentTier);
  const streakDays = streakInfo?.currentStreak ? Number(streakInfo.currentStreak) : 0;
  const multiplier = streakInfo?.multiplier ? Number(streakInfo.multiplier) : 100;
  const isStreakActive = streakInfo?.isActive ?? false;

  // Time until streak expires
  const now = Math.floor(Date.now() / 1000);
  const timeUntilExpiry = streakExpiresAt ? streakExpiresAt - now : 0;
  const hoursUntilExpiry = Math.max(0, Math.floor(timeUntilExpiry / 3600));
  const minutesUntilExpiry = Math.max(0, Math.floor((timeUntilExpiry % 3600) / 60));

  // Progress to next tier
  const cpBalance = balance ? Number(formatUnits(balance, 18)) : 0;
  const nextTierThreshold = nextTier ? Number(formatUnits(nextTier.threshold, 18)) : cpBalance;
  const currentTierThreshold = Number(formatUnits(currentTier.threshold, 18));
  const progressToNextTier = nextTier
    ? Math.min(100, ((cpBalance - currentTierThreshold) / (nextTierThreshold - currentTierThreshold)) * 100)
    : 100;

  // Format last activity time
  const lastActivityDate = lastActivity ? new Date(Number(lastActivity) * 1000) : null;
  const formatTimeAgo = (date: Date) => {
    const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
    if (seconds < 60) return "just now";
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    return `${Math.floor(seconds / 86400)}d ago`;
  };

  return (
    <div className="max-w-4xl mx-auto">
      {/* Streak Info Modal */}
      {showStreakInfo && <StreakInfoCard onDismiss={dismissStreakInfo} />}

      <h1 className="text-2xl sm:text-3xl font-bold text-white mb-6">My Activity</h1>

      {/* VP Stats Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-8">
        {/* Points & Tier Card */}
        <div className="bg-gradient-to-br from-amber-900/20 to-orange-900/20 border border-amber-600/30 rounded-lg p-4 sm:p-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <p className="text-gray-400 text-xs sm:text-sm mb-1">Verum Points</p>
              <p className="text-2xl sm:text-3xl font-bold text-amber-400">
                {pointsLoading ? "..." : cpBalance.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </p>
            </div>
            <div className="text-right">
              <span className={`inline-block px-2 sm:px-3 py-1 rounded-full text-xs sm:text-sm font-medium ${
                currentTier.name === "Bitcoin" ? "bg-orange-500/20 text-orange-300" :
                currentTier.name === "Diamond" ? "bg-cyan-500/20 text-cyan-300" :
                currentTier.name === "Platinum" ? "bg-purple-500/20 text-purple-300" :
                currentTier.name === "Gold" ? "bg-yellow-500/20 text-yellow-300" :
                currentTier.name === "Silver" ? "bg-gray-400/20 text-gray-300" :
                currentTier.name === "Bronze" ? "bg-amber-700/20 text-amber-500" :
                "bg-gray-700/50 text-gray-400"
              }`}>
                {currentTier.name}
              </span>
              <p className="text-[10px] sm:text-xs text-gray-500 mt-1">Fee: {currentTier.feePercent}</p>
            </div>
          </div>

          {/* Progress to next tier */}
          {nextTier && (
            <div className="mt-4">
              <div className="flex justify-between text-xs text-gray-400 mb-1">
                <span>Progress to {nextTier.name}</span>
                <span>{(nextTierThreshold - cpBalance).toLocaleString(undefined, { maximumFractionDigits: 0 })} VP needed</span>
              </div>
              <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-orange-500 transition-all duration-500"
                  style={{ width: `${progressToNextTier}%` }}
                />
              </div>
            </div>
          )}

          {!hasReceivedBonus && (
            <div className="mt-4 p-3 bg-green-900/20 border border-green-600/30 rounded-lg">
              <p className="text-green-400 text-sm">
                First activity bonus available: +100 VP
              </p>
            </div>
          )}
        </div>

        {/* Streak Card */}
        <div className="bg-gradient-to-br from-gray-800/50 to-gray-900/50 border border-gray-700 rounded-lg p-4 sm:p-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <div className="flex items-center gap-2">
                <p className="text-gray-400 text-xs sm:text-sm">Daily Streak</p>
                <button
                  onClick={() => setShowStreakInfo(true)}
                  className="text-gray-500 hover:text-gray-300 transition p-1"
                  title="How streaks work"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </button>
              </div>
              <p className="text-2xl sm:text-3xl font-bold text-white">
                {pointsLoading ? "..." : streakDays} <span className="text-base sm:text-lg text-gray-500">days</span>
              </p>
            </div>
            <div className="text-right">
              <span className={`inline-block px-2 sm:px-3 py-1 rounded-full text-xs sm:text-sm font-medium ${
                multiplier >= 400 ? "bg-purple-500/20 text-purple-300" :
                multiplier >= 300 ? "bg-blue-500/20 text-blue-300" :
                multiplier >= 200 ? "bg-green-500/20 text-green-300" :
                "bg-gray-700/50 text-gray-400"
              }`}>
                {getMultiplierText(BigInt(multiplier))} Multiplier
              </span>
              <p className="text-[10px] sm:text-xs text-gray-500 mt-1">{getStreakTier(BigInt(streakDays))}</p>
            </div>
          </div>

          {/* Streak status */}
          {isStreakActive && timeUntilExpiry > 0 ? (
            <div className="mt-4 p-3 bg-gray-800/50 rounded-lg">
              <div className="flex items-center justify-between">
                <span className="text-gray-400 text-sm">Streak expires in</span>
                <span className={`font-mono font-medium ${
                  hoursUntilExpiry < 6 ? "text-red-400" :
                  hoursUntilExpiry < 12 ? "text-orange-400" :
                  "text-green-400"
                }`}>
                  {hoursUntilExpiry}h {minutesUntilExpiry}m
                </span>
              </div>
              {hoursUntilExpiry < 12 && (
                <p className="text-xs text-orange-400 mt-2">
                  Create or claim a bounty to maintain your streak!
                </p>
              )}
            </div>
          ) : streakDays === 0 ? (
            <div className="mt-4 p-3 bg-gray-800/50 rounded-lg">
              <p className="text-gray-400 text-sm">
                Start your streak by creating or claiming a bounty.
              </p>
              <Link
                href="/app/create"
                className="inline-block mt-2 text-sm text-blue-400 hover:text-blue-300"
              >
                Create your first bounty →
              </Link>
            </div>
          ) : (
            <div className="mt-4 p-3 bg-red-900/20 border border-red-600/30 rounded-lg">
              <p className="text-red-400 text-sm">
                Streak expired! Create or claim a bounty to start a new streak.
              </p>
            </div>
          )}

          {/* Last activity */}
          {lastActivityDate && (
            <p className="text-xs text-gray-500 mt-3">
              Last activity: {formatTimeAgo(lastActivityDate)}
            </p>
          )}
        </div>
      </div>

      {/* Streak Multiplier Guide */}
      <div className="mb-8 p-3 sm:p-4 bg-gray-800/30 rounded-lg border border-gray-700">
        <p className="text-xs sm:text-sm text-gray-400 mb-3">Streak Multipliers</p>
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap gap-2 sm:gap-3">
          <span className={`px-2 sm:px-3 py-1 rounded text-[10px] sm:text-xs text-center ${streakDays >= 1 ? "bg-gray-600 text-white" : "bg-gray-800 text-gray-500"}`}>
            1-2 days: 1x
          </span>
          <span className={`px-2 sm:px-3 py-1 rounded text-[10px] sm:text-xs text-center ${streakDays >= 3 ? "bg-green-600 text-white" : "bg-gray-800 text-gray-500"}`}>
            3-4 days: 2x
          </span>
          <span className={`px-2 sm:px-3 py-1 rounded text-[10px] sm:text-xs text-center ${streakDays >= 5 ? "bg-blue-600 text-white" : "bg-gray-800 text-gray-500"}`}>
            5-6 days: 3x
          </span>
          <span className={`px-2 sm:px-3 py-1 rounded text-[10px] sm:text-xs text-center ${streakDays >= 7 ? "bg-purple-600 text-white" : "bg-gray-800 text-gray-500"}`}>
            7+ days: 4x
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
        <button
          onClick={() => setActiveTab("sponsored")}
          className={`px-4 sm:px-6 py-3 rounded-lg font-medium transition text-sm sm:text-base whitespace-nowrap min-h-[44px] ${
            activeTab === "sponsored"
              ? "bg-blue-600 text-white"
              : "bg-gray-800 text-gray-400 hover:bg-gray-700"
          }`}
        >
          Created
          {sponsorIds && <span className="ml-1.5 sm:ml-2 text-xs sm:text-sm opacity-75">({sponsorIds.length})</span>}
        </button>
        <button
          onClick={() => setActiveTab("expressed")}
          className={`px-4 sm:px-6 py-3 rounded-lg font-medium transition text-sm sm:text-base whitespace-nowrap min-h-[44px] ${
            activeTab === "expressed"
              ? "bg-blue-600 text-white"
              : "bg-gray-800 text-gray-400 hover:bg-gray-700"
          }`}
        >
          Accepted
          {expressorIds && <span className="ml-1.5 sm:ml-2 text-xs sm:text-sm opacity-75">({expressorIds.length})</span>}
        </button>
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-400">Loading...</p>
        </div>
      )}

      {/* Bounty List */}
      {currentIds && currentIds.length > 0 && (
        <div className="grid gap-3 sm:gap-4 grid-cols-1 md:grid-cols-2">
          {currentIds.map((id) => (
            <BountyCardWrapper key={id.toString()} bountyId={id} />
          ))}
        </div>
      )}

      {/* Empty State */}
      {currentIds && currentIds.length === 0 && (
        <div className="text-center py-12 bg-gray-800/50 rounded-lg">
          <p className="text-gray-400">
            {activeTab === "sponsored"
              ? "You haven't created any bounties yet."
              : "You haven't accepted any bounties yet."}
          </p>
          <Link
            href={activeTab === "sponsored" ? "/app/create" : "/app"}
            className="inline-block mt-4 text-blue-400 hover:text-blue-300"
          >
            {activeTab === "sponsored" ? "Create a bounty →" : "Browse bounties →"}
          </Link>
        </div>
      )}
    </div>
  );
}
