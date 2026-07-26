"use client";

import { MarketGrid } from "@/components/market/MarketGrid";
import { useSubgraphProtocolStats } from "@/hooks/useSubgraph";
import { formatUnits } from "viem";
import Link from "next/link";
import { useAccount } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";

export default function AppHomeContent() {
  const { isConnected } = useAccount();
  const { data: protocolStats } = useSubgraphProtocolStats();

  const totalBounties = protocolStats ? Number(protocolStats.totalBounties) : null;
  const totalVolume = protocolStats
    ? formatUnits(BigInt(protocolStats.totalVolume), 6)
    : null;

  // Show connect wallet prompt if not connected
  if (!isConnected) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-6">
        <div className="text-center space-y-4">
          <div className="w-20 h-20 mx-auto bg-gray-800 rounded-full flex items-center justify-center">
            <svg className="w-10 h-10 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 12a2.25 2.25 0 00-2.25-2.25H15a3 3 0 11-6 0H5.25A2.25 2.25 0 003 12m18 0v6a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 18v-6m18 0V9M3 12V9m18 0a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 9m18 0V6a2.25 2.25 0 00-2.25-2.25H5.25A2.25 2.25 0 003 6v3" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-white">Connect Your Wallet</h1>
          <p className="text-gray-400 max-w-md">
            Connect your wallet to browse prediction markets, place incentives on positions, and participate in the experiment.
          </p>
        </div>
        <ConnectButton />
        <p className="text-gray-500 text-sm">
          Supported networks: Polygon Amoy Testnet
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white">Browse Markets</h1>
          <p className="text-gray-400 text-sm mt-1">
            Find prediction markets and create bounties
          </p>
        </div>
        <Link
          href="/app/create"
          className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition flex items-center gap-2 w-fit"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Create Bounty
        </Link>
      </div>

      {/* Protocol Stats - Only show when there's actual activity */}
      {totalBounties !== null && totalBounties > 0 && (
        <div className="flex flex-wrap gap-4">
          <div className="bg-gray-800 rounded-lg px-4 py-3">
            <span className="text-gray-400 text-sm">Total Bounties: </span>
            <span className="text-white font-bold">{totalBounties}</span>
          </div>
          {totalVolume && Number(totalVolume) > 0 && (
            <div className="bg-gray-800 rounded-lg px-4 py-3">
              <span className="text-gray-400 text-sm">Volume: </span>
              <span className="text-white font-bold">${Number(totalVolume).toLocaleString()}</span>
            </div>
          )}
          <div className="bg-gray-800 rounded-lg px-4 py-3">
            <span className="text-gray-400 text-sm">Network: </span>
            <span className="text-green-400 font-bold">Amoy</span>
          </div>
        </div>
      )}

      {/* Market Grid */}
      <MarketGrid />
    </div>
  );
}
