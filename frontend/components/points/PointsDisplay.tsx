"use client";

import { useUserPointsInfo, getMultiplierText, getStreakTier } from "@/hooks/useConvictionPoints";
import Link from "next/link";

interface PointsDisplayProps {
  compact?: boolean;
}

export function PointsDisplay({ compact = false }: PointsDisplayProps) {
  const { balance, formattedBalance, streakInfo, isLoading } = useUserPointsInfo();

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-gray-500">
        <div className="animate-pulse h-4 w-16 bg-gray-700 rounded" />
      </div>
    );
  }

  if (!balance) {
    return null;
  }

  const multiplierText = getMultiplierText(streakInfo?.multiplier);
  const streakDays = streakInfo?.currentStreak ? Number(streakInfo.currentStreak) : 0;

  if (compact) {
    return (
      <Link
        href="/app/activity"
        className="flex items-center gap-2 px-3 py-1.5 bg-gradient-to-r from-amber-900/30 to-orange-900/30 border border-amber-600/30 rounded-full hover:border-amber-500/50 transition group"
      >
        <span className="text-amber-400 text-sm font-medium">
          {parseFloat(formattedBalance).toLocaleString(undefined, { maximumFractionDigits: 0 })} VP
        </span>
        {streakDays > 0 && (
          <span className="text-xs px-1.5 py-0.5 bg-orange-500/20 text-orange-300 rounded-full">
            {multiplierText}
          </span>
        )}
      </Link>
    );
  }

  return (
    <Link
      href="/app/activity"
      className="flex items-center gap-3 px-4 py-2 bg-gradient-to-r from-amber-900/20 to-orange-900/20 border border-amber-600/20 rounded-lg hover:border-amber-500/40 transition"
    >
      <div className="flex flex-col">
        <span className="text-xs text-gray-400">Verum Points</span>
        <span className="text-amber-400 font-bold text-lg">
          {parseFloat(formattedBalance).toLocaleString(undefined, { maximumFractionDigits: 0 })}
        </span>
      </div>
      {streakDays > 0 && (
        <div className="flex flex-col items-center px-2 border-l border-amber-600/20">
          <span className="text-xs text-gray-400">{streakDays} day streak</span>
          <span className="text-orange-400 font-bold">{multiplierText}</span>
        </div>
      )}
    </Link>
  );
}
