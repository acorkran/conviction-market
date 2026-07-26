"use client";

import Link from "next/link";
import { useState } from "react";
import { Bounty, BountyStatus, BountyStatusLabels, BountyStatusColors } from "@/types/bounty";
import { formatUSDC, formatTimeRemaining, getOutcomeLabel, getOutcomeColor, calculateROI, getROIColor } from "@/lib/utils";
import { PositionCheckResult } from "@/hooks/useUserPolymarketPositions";

interface BountyCardProps {
  bounty: Bounty;
  feePercent?: number; // Protocol fee percentage (default 3%)
  /** User's position data for this bounty (from useUserPolymarketPositions) */
  positionData?: PositionCheckResult;
}

export function BountyCard({ bounty, feePercent = 3, positionData }: BountyCardProps) {
  const [showTooltip, setShowTooltip] = useState(false);
  const isExpired = bounty.expiresAt <= BigInt(Math.floor(Date.now() / 1000));
  const roi = calculateROI(bounty.bountyAmount, bounty.minStakeRequired, feePercent);
  const roiColor = getROIColor(roi);
  const statusLabel = BountyStatusLabels[bounty.status as BountyStatus] || "Unknown";
  const statusColor = BountyStatusColors[bounty.status as BountyStatus] || "bg-gray-500";

  // Position badge logic
  const showPositionBadge = positionData && bounty.status === BountyStatus.OPEN && !isExpired;
  const meetsRequirement = positionData?.meetsRequirement;
  const hasPosition = positionData?.hasPosition;

  return (
    <Link
      href={`/app/bounty/${bounty.bountyId.toString()}`}
      className={`block bg-gray-800 rounded-lg p-4 sm:p-6 hover:bg-gray-750 transition border ${
        meetsRequirement ? "border-green-500 ring-1 ring-green-500/30" : "border-gray-700 hover:border-gray-600"
      }`}
    >
      {/* Position Badge - Shows when user holds the required position */}
      {showPositionBadge && meetsRequirement && (
        <div className="mb-3 -mt-1 sm:-mt-2">
          <span className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-full text-[10px] sm:text-xs font-semibold bg-green-600 text-white">
            <svg className="w-3 sm:w-3.5 h-3 sm:h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
            Ready to claim!
          </span>
        </div>
      )}

      {/* Partial Position Badge - Shows when user has position but not enough */}
      {showPositionBadge && hasPosition && !meetsRequirement && (
        <div className="mb-3 -mt-1 sm:-mt-2">
          <span className="inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-full text-[10px] sm:text-xs font-semibold bg-yellow-600/80 text-white">
            <svg className="w-3 sm:w-3.5 h-3 sm:h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="truncate">You hold ${formatUSDC(positionData.userBalance)} (need ${formatUSDC(bounty.minStakeRequired)})</span>
          </span>
        </div>
      )}

      <div className="flex justify-between items-start mb-3 sm:mb-4">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span className={`px-2 py-1 rounded text-[10px] sm:text-xs font-medium ${statusColor} text-white`}>
            {statusLabel}
          </span>
          <span className={`font-medium text-sm sm:text-base ${getOutcomeColor(bounty.desiredOutcome)}`}>
            {getOutcomeLabel(bounty.desiredOutcome)}
          </span>
        </div>
        <div className="text-right flex-shrink-0">
          <div className="text-xl sm:text-2xl font-bold text-white">${formatUSDC(bounty.bountyAmount)}</div>
          <div className="text-[10px] sm:text-xs text-gray-400">Bounty</div>
        </div>
      </div>

      <div className="space-y-2 text-xs sm:text-sm">
        <div className="flex justify-between">
          <span className="text-gray-400">Min Stake</span>
          <span className="text-white">${formatUSDC(bounty.minStakeRequired)}</span>
        </div>
        <div className="flex justify-between items-center">
          <span
            className="text-gray-400 flex items-center gap-1 relative cursor-help"
            onMouseEnter={() => setShowTooltip(true)}
            onMouseLeave={() => setShowTooltip(false)}
          >
            ROI
            <svg className="w-3 sm:w-3.5 h-3 sm:h-3.5 text-gray-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {showTooltip && (
              <div className="absolute bottom-full left-0 mb-2 px-2 sm:px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-[10px] sm:text-xs text-gray-300 whitespace-nowrap z-10 shadow-lg">
                <div className="font-medium text-white mb-1">ROI = Net Payout / Required Stake</div>
                <div>Net payout after {feePercent}% protocol fee</div>
                <div className="absolute bottom-0 left-4 transform translate-y-1/2 rotate-45 w-2 h-2 bg-gray-900 border-r border-b border-gray-700"></div>
              </div>
            )}
          </span>
          <span className={`font-semibold ${roiColor}`}>{roi.toFixed(1)}%</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gray-400">Expires</span>
          <span className={isExpired ? "text-red-400" : "text-white"}>
            {isExpired ? "Expired" : formatTimeRemaining(bounty.expiresAt)}
          </span>
        </div>
      </div>

      <div className="mt-3 sm:mt-4 pt-3 sm:pt-4 border-t border-gray-700">
        <div className="text-[10px] sm:text-xs text-gray-500 font-mono truncate">
          Condition: {bounty.conditionId.slice(0, 14)}...
        </div>
      </div>
    </Link>
  );
}
