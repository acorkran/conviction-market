"use client";

import { useParams } from "next/navigation";
import { useAccount, useChainId } from "wagmi";
import { useEffect } from "react";
import {
  useBounty,
  useAcceptBounty,
  useClaimBounty,
  useCancelBounty,
  useCanClaim,
  useCalculatePayout,
} from "@/hooks/useConvictionMarket";
import { useMarketByConditionId } from "@/hooks/usePolymarket";
import { useUserPositionForBounty } from "@/hooks/useUserPolymarketPositions";
import { useToast } from "@/components/ui/Toast";
import { formatOdds, formatVolume } from "@/lib/polymarket";
import {
  formatUSDC,
  formatDateTime,
  formatTimeRemaining,
  formatAddress,
  getOutcomeLabel,
  getOutcomeColor,
  calculateROI,
  getROIColor,
  getROIBgColor,
} from "@/lib/utils";
import { BountyStatus, BountyStatusLabels, BountyStatusColors, Bounty } from "@/types/bounty";
import Link from "next/link";

export default function BountyDetailPage() {
  const params = useParams();
  const bountyId = BigInt(params.id as string);
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const toast = useToast();

  const { data: bountyData, isLoading, error: loadError, refetch } = useBounty(bountyId);
  const { data: canClaimData } = useCanClaim(bountyId);

  const bounty = bountyData as unknown as Bounty | undefined;
  const { data: payoutData } = useCalculatePayout(bounty?.bountyAmount || 0n);
  const { data: marketData } = useMarketByConditionId(bounty?.conditionId);

  // Check user's position on Polymarket (only on Polygon mainnet)
  const { position: userPosition, isLoading: loadingPosition, isPolygonMainnet } = useUserPositionForBounty(bounty);

  // Write hooks
  const { acceptBounty, isPending: isAccepting, isSuccess: acceptSuccess, error: acceptError, hash: acceptHash } = useAcceptBounty();
  const { claimBounty, isPending: isClaiming, isSuccess: claimSuccess, error: claimError, hash: claimHash } = useClaimBounty();
  const { cancelBounty, isPending: isCancelling, isSuccess: cancelSuccess, error: cancelError, hash: cancelHash } = useCancelBounty();

  // Toast notifications for actions
  useEffect(() => {
    if (acceptSuccess && acceptHash) {
      toast.success("Bounty Accepted!", "Take the position on Polymarket, then wait 1 hour to claim", acceptHash);
      refetch();
    }
  }, [acceptSuccess, acceptHash]);

  useEffect(() => {
    if (acceptError) {
      toast.error("Accept Failed", acceptError.message.slice(0, 100));
    }
  }, [acceptError]);

  useEffect(() => {
    if (claimSuccess && claimHash) {
      toast.success("Bounty Claimed!", "Payment has been sent to your wallet", claimHash);
      refetch();
    }
  }, [claimSuccess, claimHash]);

  useEffect(() => {
    if (claimError) {
      toast.error("Claim Failed", claimError.message.slice(0, 100));
    }
  }, [claimError]);

  useEffect(() => {
    if (cancelSuccess && cancelHash) {
      toast.success("Bounty Cancelled", "Funds have been returned", cancelHash);
      refetch();
    }
  }, [cancelSuccess, cancelHash]);

  useEffect(() => {
    if (cancelError) {
      toast.error("Cancel Failed", cancelError.message.slice(0, 100));
    }
  }, [cancelError]);

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto px-4">
        <div className="animate-pulse">
          <div className="h-8 bg-gray-700 rounded w-48 mb-4"></div>
          <div className="h-64 bg-gray-800 rounded"></div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="max-w-3xl mx-auto px-4 text-center py-12">
        <div className="text-red-400 mb-4">Error loading bounty</div>
        <p className="text-gray-500 text-sm mb-4">{loadError.message}</p>
        <Link href="/app" className="text-blue-400 hover:text-blue-300">
          Back to Bounties
        </Link>
      </div>
    );
  }

  if (!bounty) {
    return (
      <div className="max-w-3xl mx-auto px-4 text-center py-12">
        <h1 className="text-2xl font-bold text-white mb-4">Bounty Not Found</h1>
        <Link href="/app" className="text-blue-400 hover:text-blue-300">
          Back to Bounties
        </Link>
      </div>
    );
  }

  const isExpired = bounty.expiresAt <= BigInt(Math.floor(Date.now() / 1000));
  const isSponsor = address?.toLowerCase() === bounty.sponsor.toLowerCase();
  const isExpressor = address?.toLowerCase() === bounty.expressor.toLowerCase();
  const status = bounty.status as BountyStatus;
  const statusLabel = BountyStatusLabels[status] || "Unknown";
  const statusColor = BountyStatusColors[status] || "bg-gray-500";
  const feePercent = 3; // Base protocol fee (could be fetched from contract for user-specific tier)
  const roi = calculateROI(bounty.bountyAmount, bounty.minStakeRequired, feePercent);
  const roiColor = getROIColor(roi);
  const roiBgColor = getROIBgColor(roi);
  const odds = marketData ? formatOdds(marketData.outcomePrices) : null;

  // Calculate time until claimable
  const now = BigInt(Math.floor(Date.now() / 1000));
  const isClaimable = bounty.claimableAfter > 0n && now >= bounty.claimableAfter;
  const holdingTimeRemaining = bounty.claimableAfter > 0n && bounty.claimableAfter > now
    ? Number(bounty.claimableAfter - now)
    : 0;

  const formatHoldingTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
  };

  return (
    <div className="max-w-3xl mx-auto px-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 mb-6">
        <Link href="/app" className="text-gray-400 hover:text-white">
          &larr; Back
        </Link>
        <div className="flex items-center gap-4">
          <h1 className="text-xl sm:text-2xl font-bold text-white">Bounty #{bounty.bountyId.toString()}</h1>
          <span className={`px-3 py-1 rounded text-sm font-medium ${statusColor} text-white`}>
            {statusLabel}
          </span>
        </div>
      </div>

      {/* Market Info (if available) */}
      {marketData && (
        <div className="bg-blue-900/30 border border-blue-700 rounded-lg p-4 mb-6">
          <p className="text-white font-medium mb-2">{marketData.question}</p>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <span className="text-gray-400">Vol: {formatVolume(marketData.volume)}</span>
            {odds && (
              <>
                <span className="text-green-400">YES {odds.yes}%</span>
                <span className="text-red-400">NO {odds.no}%</span>
              </>
            )}
            <a
              href={`https://polymarket.com/event/${marketData.slug}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-blue-400 hover:text-blue-300"
            >
              View on Polymarket →
            </a>
          </div>
        </div>
      )}

      {/* User's Polymarket Position Status (Polygon mainnet only, for OPEN bounties) */}
      {isConnected && isPolygonMainnet && status === BountyStatus.OPEN && !isExpired && !isSponsor && (
        <div className={`rounded-lg p-4 mb-6 border ${
          userPosition?.meetsRequirement
            ? "bg-green-900/30 border-green-500"
            : userPosition?.hasPosition
              ? "bg-yellow-900/30 border-yellow-600"
              : "bg-gray-800 border-gray-700"
        }`}>
          <div className="flex items-start gap-3">
            {loadingPosition ? (
              <>
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-500"></div>
                <div>
                  <div className="text-white font-medium">Checking your Polymarket position...</div>
                  <div className="text-sm text-gray-400">Looking for {getOutcomeLabel(bounty.desiredOutcome)} positions on this market</div>
                </div>
              </>
            ) : userPosition?.meetsRequirement ? (
              <>
                <div className="w-8 h-8 rounded-full bg-green-600 flex items-center justify-center flex-shrink-0">
                  <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <div>
                  <div className="text-green-400 font-semibold text-lg">You hold this position!</div>
                  <div className="text-sm text-gray-300">
                    You have <span className="font-medium text-white">${formatUSDC(userPosition.userBalance)}</span> of the required{" "}
                    <span className="font-medium text-white">${formatUSDC(bounty.minStakeRequired)}</span> {getOutcomeLabel(bounty.desiredOutcome)} position.
                  </div>
                  <div className="text-sm text-green-300 mt-1">
                    Accept this bounty and claim ${payoutData ? formatUSDC(payoutData[0]) : "..."} after the 1-hour holding period!
                  </div>
                </div>
              </>
            ) : userPosition?.hasPosition ? (
              <>
                <div className="w-8 h-8 rounded-full bg-yellow-600 flex items-center justify-center flex-shrink-0">
                  <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <div className="text-yellow-400 font-semibold">You hold a partial position</div>
                  <div className="text-sm text-gray-300">
                    You have <span className="font-medium text-white">${formatUSDC(userPosition.userBalance)}</span> but need{" "}
                    <span className="font-medium text-white">${formatUSDC(bounty.minStakeRequired)}</span> {getOutcomeLabel(bounty.desiredOutcome)}.
                  </div>
                  <div className="text-sm text-yellow-300 mt-1">
                    Add <span className="font-medium">${formatUSDC(bounty.minStakeRequired - userPosition.userBalance)}</span> more to claim this bounty!
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className="w-8 h-8 rounded-full bg-gray-700 flex items-center justify-center flex-shrink-0">
                  <svg className="w-5 h-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <div className="text-gray-300 font-medium">No existing position detected</div>
                  <div className="text-sm text-gray-400">
                    You&apos;ll need to take a {getOutcomeLabel(bounty.desiredOutcome)} position worth at least ${formatUSDC(bounty.minStakeRequired)} on Polymarket after accepting.
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Prominent ROI Banner for Expressors */}
      {status === BountyStatus.OPEN && !isSponsor && !isExpired && (
        <div className={`rounded-lg p-4 mb-6 border ${roiBgColor}`}>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className={`text-3xl sm:text-4xl font-bold ${roiColor}`}>{roi.toFixed(1)}%</div>
              <div>
                <div className="text-white font-medium">Return on Investment</div>
                <div className="text-sm text-gray-400">
                  Stake ${formatUSDC(bounty.minStakeRequired)} to earn ${payoutData ? formatUSDC(payoutData[0]) : "..."}
                </div>
              </div>
            </div>
            <div className="text-xs text-gray-500 sm:text-right">
              <div className="flex items-center gap-1">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                ROI = Net Payout / Required Stake
              </div>
              <div>Net payout after {feePercent}% protocol fee</div>
            </div>
          </div>
        </div>
      )}

      {/* Main Card */}
      <div className="bg-gray-800 rounded-lg p-4 sm:p-6 mb-6">
        {/* Amounts */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div>
            <div className="text-sm text-gray-400 mb-1">Bounty Amount</div>
            <div className="text-2xl sm:text-3xl font-bold text-white">${formatUSDC(bounty.bountyAmount)}</div>
            {payoutData && (
              <div className="text-sm text-gray-400 mt-1">
                Payout: <span className="text-green-400">${formatUSDC(payoutData[0])}</span>
              </div>
            )}
          </div>
          <div className="sm:text-right">
            <div className="text-sm text-gray-400 mb-1">Desired Position</div>
            <div className={`text-xl sm:text-2xl font-bold ${getOutcomeColor(bounty.desiredOutcome)}`}>
              {getOutcomeLabel(bounty.desiredOutcome)}
            </div>
          </div>
        </div>

        {/* Details Grid */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 mb-6">
          <div className="bg-gray-900 rounded-lg p-3 sm:p-4">
            <div className="text-xs sm:text-sm text-gray-400">Min Stake</div>
            <div className="text-base sm:text-lg font-semibold text-white">
              ${formatUSDC(bounty.minStakeRequired)}
            </div>
          </div>
          <div className={`rounded-lg p-3 sm:p-4 border ${roiBgColor}`}>
            <div className="text-xs sm:text-sm text-gray-400 flex items-center gap-1 group relative">
              ROI
              <svg className="w-3.5 h-3.5 text-gray-500 cursor-help" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div className="hidden group-hover:block absolute bottom-full left-0 mb-2 px-3 py-2 bg-gray-900 border border-gray-700 rounded-lg text-xs text-gray-300 whitespace-nowrap z-10 shadow-lg">
                <div className="font-medium text-white mb-1">ROI = Net Payout / Required Stake</div>
                <div>Net payout after {feePercent}% protocol fee</div>
                <div className="absolute bottom-0 left-4 transform translate-y-1/2 rotate-45 w-2 h-2 bg-gray-900 border-r border-b border-gray-700"></div>
              </div>
            </div>
            <div className={`text-base sm:text-lg font-semibold ${roiColor}`}>{roi.toFixed(1)}%</div>
          </div>
          <div className="bg-gray-900 rounded-lg p-3 sm:p-4">
            <div className="text-xs sm:text-sm text-gray-400">Expires</div>
            <div className={`text-base sm:text-lg font-semibold ${isExpired ? "text-red-400" : "text-white"}`}>
              {isExpired ? "Expired" : formatTimeRemaining(bounty.expiresAt)}
            </div>
          </div>
          <div className="bg-gray-900 rounded-lg p-3 sm:p-4">
            <div className="text-xs sm:text-sm text-gray-400">Holding Period</div>
            <div className="text-base sm:text-lg font-semibold text-white">
              1 hour
            </div>
          </div>
        </div>

        {/* Addresses */}
        <div className="space-y-3 text-sm border-t border-gray-700 pt-4">
          <div className="flex justify-between">
            <span className="text-gray-400">Sponsor</span>
            <span className="text-white font-mono">{formatAddress(bounty.sponsor)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-400">Condition ID</span>
            <span className="text-white font-mono text-xs break-all">{bounty.conditionId.slice(0, 22)}...</span>
          </div>
          {bounty.expressor !== "0x0000000000000000000000000000000000000000" && (
            <div className="flex justify-between">
              <span className="text-gray-400">Expressor</span>
              <span className="text-white font-mono">{formatAddress(bounty.expressor)}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-gray-400">Created</span>
            <span className="text-white">{formatDateTime(bounty.createdAt)}</span>
          </div>
        </div>
      </div>

      {/* Actions */}
      {isConnected && (
        <div className="bg-gray-800 rounded-lg p-4 sm:p-6">
          <h2 className="text-lg font-semibold text-white mb-4">Actions</h2>

          {/* Open: Accept button */}
          {status === BountyStatus.OPEN && !isSponsor && !isExpired && (
            <div>
              <p className="text-gray-400 text-sm mb-4">
                Accept this bounty to earn ${payoutData ? formatUSDC(payoutData[0]) : "..."} by taking a {getOutcomeLabel(bounty.desiredOutcome)} position worth at least ${formatUSDC(bounty.minStakeRequired)} on Polymarket.
              </p>
              <button
                onClick={() => acceptBounty(bountyId)}
                disabled={isAccepting}
                className="w-full py-3 bg-green-600 text-white rounded-lg font-medium hover:bg-green-700 transition disabled:opacity-50"
              >
                {isAccepting ? "Accepting..." : "Accept Bounty"}
              </button>
            </div>
          )}

          {/* Open: Cancel (sponsor only) */}
          {status === BountyStatus.OPEN && isSponsor && (
            <button
              onClick={() => cancelBounty(bountyId)}
              disabled={isCancelling}
              className="w-full py-3 bg-red-600 text-white rounded-lg font-medium hover:bg-red-700 transition disabled:opacity-50"
            >
              {isCancelling ? "Cancelling..." : "Cancel Bounty"}
            </button>
          )}

          {/* Accepted: Instructions + Claim button (expressor only) */}
          {status === BountyStatus.ACCEPTED && isExpressor && (
            <div>
              <div className="bg-yellow-900/30 border border-yellow-700 rounded-lg p-4 mb-4">
                <h3 className="text-yellow-400 font-medium mb-2">Next Steps:</h3>
                <ol className="text-sm text-gray-300 space-y-2 list-decimal list-inside">
                  <li>Go to Polymarket and take a {getOutcomeLabel(bounty.desiredOutcome)} position</li>
                  <li>Hold at least ${formatUSDC(bounty.minStakeRequired)} worth</li>
                  <li>Wait for the 1-hour holding period to pass</li>
                  <li>Click &quot;Claim Bounty&quot; to verify and receive payment</li>
                </ol>
              </div>

              {/* Holding period countdown */}
              {holdingTimeRemaining > 0 && (
                <div className="text-center mb-4">
                  <span className="text-yellow-400">Claimable in: {formatHoldingTime(holdingTimeRemaining)}</span>
                </div>
              )}

              {/* Can claim message */}
              {canClaimData && (
                <p className={`text-sm mb-4 ${canClaimData[0] ? "text-green-400" : "text-yellow-400"}`}>
                  {canClaimData[0] ? "Ready to claim!" : canClaimData[1]}
                </p>
              )}

              <button
                onClick={() => claimBounty(bountyId)}
                disabled={isClaiming || (canClaimData && !canClaimData[0])}
                className="w-full py-3 bg-purple-600 text-white rounded-lg font-medium hover:bg-purple-700 transition disabled:opacity-50"
              >
                {isClaiming ? "Claiming..." : isClaimable ? "Claim Bounty" : "Waiting for Holding Period"}
              </button>
            </div>
          )}

          {/* Completed */}
          {status === BountyStatus.COMPLETED && (
            <div className="text-center py-4">
              <div className="w-12 h-12 bg-green-600 rounded-full flex items-center justify-center mx-auto mb-3">
                <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>
              <p className="text-green-400 font-medium">Bounty Completed!</p>
              <p className="text-gray-400 text-sm mt-1">Payment has been sent to the expressor.</p>
            </div>
          )}

          {/* Expired */}
          {status === BountyStatus.EXPIRED && (
            <div className="text-center text-gray-400 py-4">
              <p>This bounty has expired.</p>
              <p className="text-sm mt-1">Funds have been returned to the sponsor.</p>
            </div>
          )}

          {/* Cancelled */}
          {status === BountyStatus.CANCELLED && (
            <div className="text-center text-gray-400 py-4">
              <p>This bounty was cancelled.</p>
            </div>
          )}
        </div>
      )}

      {!isConnected && (
        <div className="bg-gray-800 rounded-lg p-6 text-center">
          <p className="text-gray-400">Connect your wallet to interact with this bounty.</p>
        </div>
      )}
    </div>
  );
}
