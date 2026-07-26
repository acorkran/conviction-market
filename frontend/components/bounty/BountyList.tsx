"use client";

import { useState } from "react";
import { useAccount, useChainId } from "wagmi";
import { useBountiesByStatus, useBounty } from "@/hooks/useConvictionMarket";
import { useSubgraphBounties, useSubgraphAvailable, subgraphBountyToFrontend } from "@/hooks/useSubgraph";
import { useUserPolymarketPositions } from "@/hooks/useUserPolymarketPositions";
import { BountyCard } from "./BountyCard";
import { BountyStatus, Bounty } from "@/types/bounty";

interface BountyListProps {
  initialStatus?: BountyStatus;
}

const statusEnumToString: Record<BountyStatus, string> = {
  [BountyStatus.OPEN]: "OPEN",
  [BountyStatus.ACCEPTED]: "ACCEPTED",
  [BountyStatus.COMPLETED]: "COMPLETED",
  [BountyStatus.EXPIRED]: "EXPIRED",
  [BountyStatus.CANCELLED]: "CANCELLED",
};

export function BountyList({ initialStatus = BountyStatus.OPEN }: BountyListProps) {
  const [status, setStatus] = useState<BountyStatus>(initialStatus);
  const { isConnected } = useAccount();
  const chainId = useChainId();
  const subgraphAvailable = useSubgraphAvailable();
  const isPolygonMainnet = chainId === 137;

  // Try subgraph first (more efficient - single query for all data)
  const {
    data: subgraphBounties,
    isLoading: subgraphLoading,
    error: subgraphError,
  } = useSubgraphBounties({
    first: 50,
    skip: 0,
    status: statusEnumToString[status],
    orderBy: "createdAt",
    orderDirection: "desc",
  });

  // Fallback to contract calls if subgraph unavailable
  const {
    data: contractBountyIds,
    isLoading: contractLoading,
    error: contractError,
  } = useBountiesByStatus(status, 0n, 50n);

  // Use subgraph if available and working, otherwise fall back to contract
  const useSubgraph = subgraphAvailable && !subgraphError;
  const isLoading = useSubgraph ? subgraphLoading : contractLoading;
  const error = useSubgraph ? subgraphError : contractError;

  const statusTabs = [
    { status: BountyStatus.OPEN, label: "Open" },
    { status: BountyStatus.ACCEPTED, label: "In Progress" },
    { status: BountyStatus.COMPLETED, label: "Completed" },
  ];

  // Convert subgraph bounties to frontend format
  const bounties = useSubgraph && subgraphBounties
    ? subgraphBounties.map(b => subgraphBountyToFrontend(b) as unknown as Bounty)
    : null;

  // Check user's Polymarket positions for all bounties (only on mainnet for OPEN bounties)
  const { positions: userPositions, isLoading: loadingPositions } = useUserPolymarketPositions(
    status === BountyStatus.OPEN && isConnected ? bounties || undefined : undefined
  );

  return (
    <div>
      {/* Data Source Indicator (dev only) */}
      {process.env.NODE_ENV === "development" && (
        <div className="text-xs text-gray-600 mb-2">
          Data source: {useSubgraph ? "Subgraph" : "Contract RPC"}
        </div>
      )}

      {/* Status Tabs */}
      <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
        {statusTabs.map((tab) => (
          <button
            key={tab.status}
            onClick={() => setStatus(tab.status)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition whitespace-nowrap ${
              status === tab.status
                ? "bg-blue-600 text-white"
                : "bg-gray-800 text-gray-400 hover:bg-gray-700"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Loading State */}
      {isLoading && (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-400">Loading bounties...</p>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="text-center py-12">
          <p className="text-red-400">Error loading bounties</p>
          <p className="text-sm text-gray-500 mt-2">{(error as Error).message}</p>
        </div>
      )}

      {/* Position Detection Info (Polygon mainnet only) */}
      {isConnected && isPolygonMainnet && status === BountyStatus.OPEN && (
        <div className="mb-4 p-3 bg-blue-900/30 border border-blue-700 rounded-lg">
          <div className="flex items-center gap-2 text-sm text-blue-300">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {loadingPositions ? (
              <span>Checking your Polymarket positions...</span>
            ) : (
              <span>Showing bounties you can claim based on your existing Polymarket positions</span>
            )}
          </div>
        </div>
      )}

      {/* Bounty Grid - Subgraph Mode (efficient) */}
      {useSubgraph && bounties && bounties.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {bounties.map((bounty) => (
            <BountyCard
              key={bounty.bountyId.toString()}
              bounty={bounty}
              positionData={userPositions.get(bounty.bountyId.toString())}
            />
          ))}
        </div>
      )}

      {/* Bounty Grid - Contract Fallback (N+1 queries) */}
      {!useSubgraph && contractBountyIds && contractBountyIds.length > 0 && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {contractBountyIds.map((id) => (
            <BountyCardWrapper key={id.toString()} bountyId={id} />
          ))}
        </div>
      )}

      {/* Empty State */}
      {((useSubgraph && bounties && bounties.length === 0) ||
        (!useSubgraph && contractBountyIds && contractBountyIds.length === 0)) && (
        <div className="text-center py-12 bg-gray-800/50 rounded-lg">
          <p className="text-gray-400">No bounties found</p>
          <p className="text-sm text-gray-500 mt-2">
            {status === BountyStatus.OPEN
              ? "Be the first to create a bounty!"
              : "No bounties with this status yet."}
          </p>
        </div>
      )}
    </div>
  );
}

// Wrapper to fetch individual bounty data (fallback when subgraph unavailable)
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
