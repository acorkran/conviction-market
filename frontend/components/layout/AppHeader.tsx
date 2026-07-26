"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useAccount } from "wagmi";
import { useUSDCBalance, useContractOwner } from "@/hooks/useConvictionMarket";
import { formatUSDC } from "@/lib/utils";
import { PointsDisplay } from "@/components/points/PointsDisplay";

export function AppHeader() {
  const { address, isConnected } = useAccount();
  const { data: balance } = useUSDCBalance(address);
  const { data: owner } = useContractOwner();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isOwner =
    !!address &&
    !!owner &&
    address.toLowerCase() === (owner as string).toLowerCase();

  return (
    <header className="border-b border-gray-800 bg-gray-900/80 backdrop-blur-sm sticky top-0 z-50">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          {/* Logo + Home Link */}
          <div className="flex items-center gap-4">
            <Link
              href="/"
              className="text-gray-500 hover:text-gray-300 transition"
              title="Back to Home"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
            </Link>
            <Link href="/app" className="flex items-center gap-2">
              <Image src="/logo.png" alt="Verum" width={32} height={32} className="rounded-full" />
              <span className="text-lg sm:text-xl font-bold text-white">Verum</span>
              <span className="text-xs text-gray-500 font-mono hidden sm:inline">conviction market</span>
            </Link>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-6">
            <Link href="/app" className="text-gray-400 hover:text-white transition">
              Browse
            </Link>
            <Link href="/app/create" className="text-gray-400 hover:text-white transition">
              Create Bounty
            </Link>
            <Link href="/app/leaderboard" className="text-gray-400 hover:text-white transition">
              Leaderboard
            </Link>
            {isConnected && (
              <Link href="/app/activity" className="text-gray-400 hover:text-white transition">
                My Activity
              </Link>
            )}
            {isOwner && (
              <Link href="/app/admin" className="text-amber-400 hover:text-amber-300 transition">
                Admin
              </Link>
            )}
          </nav>

          {/* Right side */}
          <div className="flex items-center gap-3">
            {/* Points Display (desktop only) */}
            {isConnected && (
              <div className="hidden lg:block">
                <PointsDisplay compact />
              </div>
            )}

            {/* USDC Balance (desktop only) */}
            {isConnected && balance !== undefined && (
              <div className="hidden lg:block text-sm text-gray-400">
                <span className="text-white font-mono">${formatUSDC(balance)}</span> USDC
              </div>
            )}

            {/* Wallet Connect */}
            <div className="hidden sm:block">
              <ConnectButton
                chainStatus="icon"
                showBalance={false}
                accountStatus={{
                  smallScreen: "avatar",
                  largeScreen: "full",
                }}
              />
            </div>

            {/* Mobile: Small wallet button */}
            <div className="sm:hidden">
              <ConnectButton
                chainStatus="none"
                showBalance={false}
                accountStatus="avatar"
              />
            </div>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 text-gray-400 hover:text-white"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? (
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              ) : (
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {mobileMenuOpen && (
          <nav className="md:hidden mt-4 pb-2 border-t border-gray-800 pt-4">
            <div className="flex flex-col gap-3">
              <Link
                href="/app"
                onClick={() => setMobileMenuOpen(false)}
                className="text-gray-400 hover:text-white transition py-2"
              >
                Browse Bounties
              </Link>
              <Link
                href="/app/create"
                onClick={() => setMobileMenuOpen(false)}
                className="text-gray-400 hover:text-white transition py-2"
              >
                Create Bounty
              </Link>
              <Link
                href="/app/leaderboard"
                onClick={() => setMobileMenuOpen(false)}
                className="text-gray-400 hover:text-white transition py-2"
              >
                Leaderboard
              </Link>
              {isConnected && (
                <Link
                  href="/app/activity"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-gray-400 hover:text-white transition py-2"
                >
                  My Activity
                </Link>
              )}
              {isOwner && (
                <Link
                  href="/app/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-amber-400 hover:text-amber-300 transition py-2"
                >
                  Admin
                </Link>
              )}
              <Link
                href="/"
                onClick={() => setMobileMenuOpen(false)}
                className="text-gray-500 hover:text-white transition py-2 border-t border-gray-800 mt-2 pt-4"
              >
                Back to Home
              </Link>
              {isConnected && (
                <div className="border-t border-gray-800 mt-2 pt-4">
                  <PointsDisplay />
                </div>
              )}
              {isConnected && balance !== undefined && (
                <div className="text-sm text-gray-400 py-2">
                  Balance: <span className="text-white font-mono">${formatUSDC(balance)}</span> USDC
                </div>
              )}
            </div>
          </nav>
        )}
      </div>
    </header>
  );
}
