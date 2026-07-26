"use client";

import { getMultiplierText, getStreakTier } from "@/hooks/useConvictionPoints";

interface StreakBadgeProps {
  streakDays: number;
  multiplier: bigint;
  isActive: boolean;
  size?: "sm" | "md" | "lg";
}

export function StreakBadge({ streakDays, multiplier, isActive, size = "md" }: StreakBadgeProps) {
  const tier = getStreakTier(BigInt(streakDays));
  const multiplierText = getMultiplierText(multiplier);

  // Tier-based styling
  const tierStyles: Record<string, { bg: string; border: string; text: string; icon: string }> = {
    Newcomer: {
      bg: "from-gray-800/50 to-gray-700/50",
      border: "border-gray-600/50",
      text: "text-gray-300",
      icon: "text-gray-400",
    },
    Bronze: {
      bg: "from-amber-900/30 to-orange-900/30",
      border: "border-amber-700/50",
      text: "text-amber-300",
      icon: "text-amber-500",
    },
    Silver: {
      bg: "from-slate-700/50 to-slate-600/50",
      border: "border-slate-400/50",
      text: "text-slate-200",
      icon: "text-slate-300",
    },
    Gold: {
      bg: "from-yellow-900/40 to-amber-800/40",
      border: "border-yellow-500/50",
      text: "text-yellow-200",
      icon: "text-yellow-400",
    },
    Diamond: {
      bg: "from-cyan-900/40 to-blue-900/40",
      border: "border-cyan-400/50",
      text: "text-cyan-200",
      icon: "text-cyan-300",
    },
  };

  const style = tierStyles[tier] || tierStyles.Newcomer;

  const sizeClasses = {
    sm: "px-2 py-1 text-xs gap-1",
    md: "px-3 py-1.5 text-sm gap-2",
    lg: "px-4 py-2 text-base gap-3",
  };

  if (!isActive && streakDays === 0) {
    return (
      <div className={`inline-flex items-center rounded-full bg-gray-800/50 border border-gray-700/50 ${sizeClasses[size]}`}>
        <span className="text-gray-500">No streak</span>
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center rounded-full bg-gradient-to-r ${style.bg} border ${style.border} ${sizeClasses[size]}`}
    >
      {/* Fire icon */}
      <span className={style.icon}>
        {streakDays >= 7 ? (
          // Multi-flame for 7+ days
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 23c-4.418 0-8-3.582-8-8 0-3.098 1.641-5.83 4.102-7.358-.082.494-.102.996-.102 1.358 0 2.475 1.024 4.711 2.668 6.312C9.527 17.053 8.5 18.903 8.5 21c0 .167.008.333.024.496A7.955 7.955 0 0012 23zm0-15c0 2.21-1.79 4-4 4 1.5-2 3-4 4-7 1 3 2.5 5 4 7-2.21 0-4-1.79-4-4z"/>
          </svg>
        ) : (
          // Single flame for 1-6 days
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 23c-4.418 0-8-3.582-8-8 0-3.098 1.641-5.83 4.102-7.358-.082.494-.102.996-.102 1.358 0 2.475 1.024 4.711 2.668 6.312C9.527 17.053 8.5 18.903 8.5 21c0 .167.008.333.024.496A7.955 7.955 0 0012 23z"/>
          </svg>
        )}
      </span>

      {/* Streak count */}
      <span className={`font-semibold ${style.text}`}>{streakDays}</span>

      {/* Multiplier */}
      <span className={`font-bold ${Number(multiplier) >= 200 ? "text-green-400" : style.text}`}>
        {multiplierText}
      </span>

      {/* Inactive indicator */}
      {!isActive && streakDays > 0 && (
        <span className="text-red-400 text-xs ml-1">(expiring)</span>
      )}
    </div>
  );
}

// Standalone streak progress component
export function StreakProgress({ streakDays }: { streakDays: number }) {
  const milestones = [
    { day: 3, multiplier: "2x", color: "bg-amber-500" },
    { day: 5, multiplier: "3x", color: "bg-orange-500" },
    { day: 7, multiplier: "4x", color: "bg-red-500" },
  ];

  const nextMilestone = milestones.find(m => m.day > streakDays) || milestones[milestones.length - 1];
  const progressToNext = streakDays >= 7 ? 100 : (streakDays / nextMilestone.day) * 100;

  return (
    <div className="space-y-2">
      <div className="flex justify-between text-sm">
        <span className="text-gray-400">Day {streakDays}</span>
        {streakDays < 7 && (
          <span className="text-gray-400">
            {nextMilestone.day - streakDays} days to {nextMilestone.multiplier}
          </span>
        )}
      </div>

      <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
        <div
          className={`h-full ${nextMilestone.color} transition-all duration-500`}
          style={{ width: `${progressToNext}%` }}
        />
      </div>

      <div className="flex justify-between">
        {milestones.map((m) => (
          <div
            key={m.day}
            className={`flex flex-col items-center ${streakDays >= m.day ? "text-white" : "text-gray-600"}`}
          >
            <div
              className={`w-3 h-3 rounded-full ${
                streakDays >= m.day ? m.color : "bg-gray-700"
              }`}
            />
            <span className="text-xs mt-1">{m.multiplier}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
