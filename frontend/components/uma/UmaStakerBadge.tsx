"use client";

import { useUmaStakerInfo } from "@/hooks/useUmaStaker";

interface UmaStakerBadgeProps {
  compact?: boolean;
  showStake?: boolean;
}

export function UmaStakerBadge({ compact = false, showStake = false }: UmaStakerBadgeProps) {
  const { stakerInfo, isLoading, isStaker } = useUmaStakerInfo();

  if (isLoading) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-gray-100 text-gray-500 text-xs">
        <span className="animate-pulse">...</span>
      </span>
    );
  }

  if (!isStaker) {
    return null;
  }

  if (compact) {
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-medium"
        title={`UMA Staker: ${stakerInfo?.stake} UMA`}
      >
        <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
          <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
        </svg>
        UMA
      </span>
    );
  }

  return (
    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200">
      <svg className="w-4 h-4 text-amber-600" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
      </svg>
      <div className="flex flex-col">
        <span className="text-xs font-medium text-amber-800">UMA Staker</span>
        {showStake && stakerInfo && (
          <span className="text-xs text-amber-600">
            {parseFloat(stakerInfo.stake).toLocaleString()} UMA
          </span>
        )}
      </div>
    </div>
  );
}

export function UmaStakerRequired() {
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-medium">
      <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
      </svg>
      UMA Staker Required
    </span>
  );
}
