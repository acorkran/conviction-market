"use client";

import { useState, useEffect } from "react";
import { useAccount } from "wagmi";
import { useRouter } from "next/navigation";
import { parseUSDC, formatUSDC } from "@/lib/utils";
import { formatOdds, formatVolume, PolymarketMarket, suggestBounty, BountySuggestion, getMarketByConditionId } from "@/lib/polymarket";
import { MarketSearch } from "@/components/market/MarketSearch";
import { useToast } from "@/components/ui/Toast";
import {
  useApproveUSDC,
  useCreateBounty,
  useCreateBountyBatch,
  useUSDCBalance,
  useUSDCAllowance,
  BountyType,
} from "@/hooks/useConvictionMarket";
import { useFeeTier, useCalculatePayoutForUser, formatTierProgress } from "@/hooks/useFeeTier";
import { FEE_TIERS } from "@/lib/contracts";
import { Hex } from "viem";

interface CreateBountyFormProps {
  preselectedConditionId?: string;
}

export function CreateBountyForm({ preselectedConditionId }: CreateBountyFormProps) {
  const router = useRouter();
  const { address, isConnected } = useAccount();
  const toast = useToast();
  const [step, setStep] = useState<"form" | "approve" | "create" | "success">("form");

  // Mode toggle: single or batch
  const [mode, setMode] = useState<"single" | "batch">("batch");

  // Form state - common
  const [selectedMarket, setSelectedMarket] = useState<PolymarketMarket | null>(null);
  const [conditionId, setConditionId] = useState("");
  const [desiredOutcome, setDesiredOutcome] = useState<0 | 1>(0);
  const [expiresInDays, setExpiresInDays] = useState("7");
  const [bountyType, setBountyType] = useState<BountyType>(BountyType.NEW_POSITION);

  // Form state - single mode
  const [bountyAmount, setBountyAmount] = useState("");
  const [minStake, setMinStake] = useState("");

  // Form state - batch mode
  const [totalBudget, setTotalBudget] = useState("");
  const [bountyPerPosition, setBountyPerPosition] = useState("");
  const [minStakePerPosition, setMinStakePerPosition] = useState("");

  // Contract hooks
  const { data: balance } = useUSDCBalance(address);
  const { data: allowance, refetch: refetchAllowance } = useUSDCAllowance(address);
  const { approve, isPending: isApproving, isSuccess: approveSuccess, error: approveError, hash: approveHash } = useApproveUSDC();
  const { createBounty, isPending: isCreating, isSuccess: createSuccess, error: createError, hash: createHash } = useCreateBounty();
  const { createBountyBatch, progress: batchProgress, reset: resetBatch, isApproving: isBatchApproving, isCreating: isBatchCreating, isComplete: isBatchComplete, isError: isBatchError } = useCreateBountyBatch();

  // Calculate batch count
  const batchCount = totalBudget && bountyPerPosition && parseFloat(bountyPerPosition) > 0
    ? Math.floor(parseFloat(totalBudget) / parseFloat(bountyPerPosition))
    : 0;

  const bountyAmountBigInt = mode === "single"
    ? (bountyAmount ? parseUSDC(bountyAmount) : 0n)
    : (bountyPerPosition ? parseUSDC(bountyPerPosition) : 0n);

  // Fee tier info
  const feeTierInfo = useFeeTier();
  const { data: payoutData } = useCalculatePayoutForUser(bountyAmountBigInt);

  // Calculate total amount needed
  const totalAmountNeeded = mode === "single"
    ? bountyAmountBigInt
    : (totalBudget ? parseUSDC(totalBudget) : 0n);

  // Calculate if approval is needed
  const needsApproval = allowance !== undefined && totalAmountNeeded > allowance;

  // Handle market selection
  const handleMarketSelect = (market: PolymarketMarket) => {
    setSelectedMarket(market);
    setConditionId(market.conditionId);
  };

  // Load preselected market if provided
  useEffect(() => {
    if (preselectedConditionId && !selectedMarket) {
      getMarketByConditionId(preselectedConditionId).then((market) => {
        if (market) {
          setSelectedMarket(market);
          setConditionId(market.conditionId);
        }
      });
    }
  }, [preselectedConditionId, selectedMarket]);

  // Handle approve success (single mode only)
  useEffect(() => {
    if (mode === "single" && approveSuccess && approveHash) {
      toast.success("USDC Approved", "You can now create the bounty", approveHash);
      refetchAllowance();
      setStep("create");
      submitCreateBounty();
    }
  }, [approveSuccess, approveHash, mode]);

  // Handle approve error
  useEffect(() => {
    if (approveError) {
      toast.error("Approval Failed", approveError.message.slice(0, 100));
      setStep("form");
    }
  }, [approveError]);

  // Handle create success (single mode)
  useEffect(() => {
    if (mode === "single" && createSuccess && createHash) {
      toast.success("Bounty Created!", "Your bounty is now live", createHash);
      setStep("success");
    }
  }, [createSuccess, createHash, mode]);

  // Handle create error
  useEffect(() => {
    if (createError) {
      toast.error("Creation Failed", createError.message.slice(0, 100));
      setStep("form");
    }
  }, [createError]);

  // Handle batch completion
  useEffect(() => {
    if (isBatchComplete) {
      toast.success("Batch Complete!", `Created ${batchProgress.successfulTxs.length} bounties`);
      setStep("success");
    }
  }, [isBatchComplete, batchProgress.successfulTxs.length]);

  // Handle batch error
  useEffect(() => {
    if (isBatchError && batchProgress.error) {
      toast.error("Batch Creation Failed", batchProgress.error);
      setStep("form");
    }
  }, [isBatchError, batchProgress.error]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (expiresInDays === "market" && (!selectedMarket || !selectedMarket.endDate)) {
      toast.error("No Market Selected", "Please select a market to use 'At market resolution' expiry");
      return;
    }

    if (mode === "single") {
      // Single bounty validation
      if (!conditionId || !bountyAmount || !minStake) {
        toast.warning("Missing Fields", "Please fill in all required fields");
        return;
      }

      if (balance && bountyAmountBigInt > balance) {
        toast.error("Insufficient Balance", "You don't have enough USDC");
        return;
      }

      if (needsApproval) {
        setStep("approve");
        toast.info("Approval Required", "Please approve USDC spending");
        approve(bountyAmountBigInt);
      } else {
        setStep("create");
        submitCreateBounty();
      }
    } else {
      // Batch mode validation
      if (!conditionId || !totalBudget || !bountyPerPosition || !minStakePerPosition) {
        toast.warning("Missing Fields", "Please fill in all required fields");
        return;
      }

      if (batchCount < 1) {
        toast.error("Invalid Amount", "Budget must be at least equal to one bounty amount");
        return;
      }

      if (batchCount > 100) {
        toast.warning("Large Batch", "Creating more than 100 bounties. This may take a while.");
      }

      const totalRequired = parseUSDC(totalBudget);
      if (balance && totalRequired > balance) {
        toast.error("Insufficient Balance", "You don't have enough USDC");
        return;
      }

      setStep("create");
      submitBatchBounties();
    }
  };

  const submitCreateBounty = () => {
    const now = BigInt(Math.floor(Date.now() / 1000));
    const expiresAt = expiresInDays === "market" && selectedMarket?.endDate
      ? BigInt(Math.floor(new Date(selectedMarket.endDate).getTime() / 1000))
      : now + BigInt(parseInt(expiresInDays) * 86400);

    createBounty({
      conditionId: conditionId as Hex,
      desiredOutcome: BigInt(desiredOutcome),
      bountyAmount: parseUSDC(bountyAmount),
      minStakeRequired: parseUSDC(minStake),
      expiresAt,
      bountyType,
    });
  };

  const submitBatchBounties = async () => {
    const now = BigInt(Math.floor(Date.now() / 1000));
    const expiresAt = expiresInDays === "market" && selectedMarket?.endDate
      ? BigInt(Math.floor(new Date(selectedMarket.endDate).getTime() / 1000))
      : now + BigInt(parseInt(expiresInDays) * 86400);

    try {
      await createBountyBatch({
        conditionId: conditionId as Hex,
        desiredOutcome: BigInt(desiredOutcome),
        bountyAmountPerBounty: parseUSDC(bountyPerPosition),
        minStakeRequired: parseUSDC(minStakePerPosition),
        expiresAt,
        bountyType,
        count: batchCount,
      });
    } catch {
      // Error handled by useEffect
    }
  };

  if (!isConnected) {
    return (
      <div className="bg-gray-800 rounded-lg p-8 text-center">
        <p className="text-gray-400">Please connect your wallet to create a bounty.</p>
      </div>
    );
  }

  if (step === "success") {
    const isBatchSuccess = mode === "batch" && batchProgress.successfulTxs.length > 0;
    return (
      <div className="bg-gray-800 rounded-lg p-8 text-center">
        <div className="w-16 h-16 bg-green-600 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">
          {isBatchSuccess ? `${batchProgress.successfulTxs.length} Bounties Created!` : "Bounty Created!"}
        </h2>
        <p className="text-gray-400 mb-4">
          {isBatchSuccess
            ? `Successfully created ${batchProgress.successfulTxs.length} bounties.`
            : "Your bounty has been created successfully."}
        </p>
        {mode === "single" && createHash && (
          <a
            href={`https://amoy.polygonscan.com/tx/${createHash}`}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-400 hover:text-blue-300 text-sm"
          >
            View transaction on PolygonScan
          </a>
        )}
        {isBatchSuccess && (
          <div className="text-sm text-gray-400 max-h-32 overflow-y-auto mb-4">
            {batchProgress.successfulTxs.slice(0, 5).map((tx, i) => (
              <a
                key={tx}
                href={`https://amoy.polygonscan.com/tx/${tx}`}
                target="_blank"
                rel="noopener noreferrer"
                className="block text-blue-400 hover:text-blue-300 truncate"
              >
                Bounty {i + 1}: {tx.slice(0, 10)}...{tx.slice(-8)}
              </a>
            ))}
            {batchProgress.successfulTxs.length > 5 && (
              <p className="text-gray-500 mt-1">...and {batchProgress.successfulTxs.length - 5} more</p>
            )}
          </div>
        )}
        <div className="mt-6 flex gap-4 justify-center">
          <button
            onClick={() => router.push("/app")}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition"
          >
            Back to Home
          </button>
          <button
            onClick={() => {
              setStep("form");
              setSelectedMarket(null);
              setConditionId("");
              setBountyAmount("");
              setMinStake("");
              setTotalBudget("");
              setBountyPerPosition("");
              setMinStakePerPosition("");
              setExpiresInDays("7");
              setBountyType(BountyType.NEW_POSITION);
              resetBatch();
            }}
            className="px-6 py-3 bg-gray-700 text-white rounded-lg font-medium hover:bg-gray-600 transition"
          >
            Create More
          </button>
        </div>
      </div>
    );
  }

  const odds = selectedMarket ? formatOdds(selectedMarket.outcomePrices) : null;
  const isProcessing = isApproving || isCreating || isBatchApproving || isBatchCreating;

  // Market end date helpers
  const marketEndDate = selectedMarket?.endDate ? new Date(selectedMarket.endDate) : null;
  const marketEndPassed = marketEndDate ? marketEndDate.getTime() <= Date.now() : false;
  const marketEndSoon = marketEndDate ? (!marketEndPassed && marketEndDate.getTime() - Date.now() < 24 * 60 * 60 * 1000) : false;

  // Calculate bounty suggestion based on selected market and outcome
  const suggestion: BountySuggestion | null = selectedMarket
    ? suggestBounty(selectedMarket, desiredOutcome)
    : null;

  // Apply suggestion values to form
  const applySuggestion = () => {
    if (!suggestion) return;
    if (mode === "single") {
      setBountyAmount(suggestion.bountyAmount.toString());
      setMinStake(suggestion.minStake.toString());
    } else {
      setBountyPerPosition(suggestion.bountyAmount.toString());
      setMinStakePerPosition(suggestion.minStake.toString());
    }
  };

  return (
    <form onSubmit={handleSubmit} className="bg-gray-800 rounded-lg p-6 space-y-6">
      {/* Mode Toggle */}
      <div className="flex gap-2 p-1 bg-gray-900 rounded-lg">
        <button
          type="button"
          onClick={() => setMode("single")}
          className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition ${
            mode === "single"
              ? "bg-blue-600 text-white"
              : "text-gray-400 hover:text-white"
          }`}
        >
          Single Bounty
        </button>
        <button
          type="button"
          onClick={() => setMode("batch")}
          className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition ${
            mode === "batch"
              ? "bg-purple-600 text-white"
              : "text-gray-400 hover:text-white"
          }`}
        >
          Multiple Bounties
        </button>
      </div>

      {/* Market Search */}
      <MarketSearch onSelect={handleMarketSelect} selectedConditionId={conditionId} />

      {/* Selected Market Preview */}
      {selectedMarket && (
        <div className="bg-gray-900 rounded-lg p-4 border border-gray-700">
          <h3 className="text-sm font-medium text-gray-300 mb-2">Selected Market</h3>
          <p className="text-white font-medium mb-2">{selectedMarket.question}</p>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-gray-400">Volume: {formatVolume(selectedMarket.volume)}</span>
            {odds && (
              <>
                <span className="text-green-400">YES {odds.yes}%</span>
                <span className="text-red-400">NO {odds.no}%</span>
              </>
            )}
          </div>
        </div>
      )}

      {/* Manual Condition ID (fallback) */}
      {!selectedMarket && (
        <div>
          <label className="block text-sm font-medium text-gray-300 mb-2">
            Or Enter Condition ID Manually
          </label>
          <input
            type="text"
            value={conditionId}
            onChange={(e) => setConditionId(e.target.value)}
            placeholder="0x..."
            className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 font-mono text-sm"
          />
        </div>
      )}

      {/* Desired Outcome */}
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-2">
          Desired Position
        </label>
        <div className="flex gap-4">
          <button
            type="button"
            onClick={() => setDesiredOutcome(0)}
            className={`flex-1 py-3 rounded-lg font-medium transition ${
              desiredOutcome === 0
                ? "bg-green-600 text-white"
                : "bg-gray-700 text-gray-400 hover:bg-gray-600"
            }`}
          >
            YES {odds && `(${odds.yes}%)`}
          </button>
          <button
            type="button"
            onClick={() => setDesiredOutcome(1)}
            className={`flex-1 py-3 rounded-lg font-medium transition ${
              desiredOutcome === 1
                ? "bg-red-600 text-white"
                : "bg-gray-700 text-gray-400 hover:bg-gray-600"
            }`}
          >
            NO {odds && `(${odds.no}%)`}
          </button>
        </div>
      </div>

      {/* Bounty Suggestion */}
      {suggestion && (
        <div className="bg-gradient-to-r from-emerald-900/30 to-teal-900/30 border border-emerald-500/30 rounded-lg p-3 sm:p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs sm:text-sm font-semibold text-emerald-400 flex items-center gap-2">
              <svg className="w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
              <span className="hidden sm:inline">Suggested Values</span>
              <span className="sm:hidden">Suggested</span>
            </h3>
            <button
              type="button"
              onClick={applySuggestion}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium rounded transition min-h-[36px]"
            >
              Apply
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:gap-4 text-sm mb-2">
            <div>
              <span className="text-gray-400 block text-[10px] sm:text-xs">Min Stake</span>
              <span className="text-white font-medium text-sm sm:text-base">${suggestion.minStake}</span>
            </div>
            <div>
              <span className="text-gray-400 block text-[10px] sm:text-xs">Bounty</span>
              <span className="text-white font-medium text-sm sm:text-base">${suggestion.bountyAmount}</span>
            </div>
            <div>
              <span className="text-gray-400 block text-[10px] sm:text-xs">ROI</span>
              <span className="text-emerald-400 font-medium text-sm sm:text-base">{suggestion.roi.toFixed(1)}%</span>
            </div>
          </div>
          <p className="text-[10px] sm:text-xs text-gray-400 line-clamp-2">{suggestion.reasoning}</p>
        </div>
      )}

      {/* Bounty Type Selector */}
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-2">
          Position Requirement
          <span className="block text-gray-500 font-normal text-xs mt-0.5">
            Choose how position is verified
          </span>
        </label>
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() => setBountyType(BountyType.NEW_POSITION)}
            className={`flex-1 py-3 px-4 rounded-lg font-medium transition border-2 min-h-[60px] ${
              bountyType === BountyType.NEW_POSITION
                ? "bg-blue-600/20 border-blue-500 text-blue-400"
                : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600"
            }`}
          >
            <div className="text-sm font-semibold">New Position</div>
            <div className="text-xs mt-1 opacity-75">Must acquire after accepting</div>
          </button>
          <button
            type="button"
            onClick={() => setBountyType(BountyType.HOLDING)}
            className={`flex-1 py-3 px-4 rounded-lg font-medium transition border-2 min-h-[60px] ${
              bountyType === BountyType.HOLDING
                ? "bg-amber-600/20 border-amber-500 text-amber-400"
                : "bg-gray-800 border-gray-700 text-gray-400 hover:border-gray-600"
            }`}
          >
            <div className="text-sm font-semibold">Holding</div>
            <div className="text-xs mt-1 opacity-75">Can use existing position</div>
          </button>
        </div>
        {bountyType === BountyType.HOLDING && (
          <p className="mt-2 text-xs text-amber-400/80">
            Votium-like: Rewards users who already hold positions. Great for incentivizing existing conviction holders.
          </p>
        )}
        {bountyType === BountyType.NEW_POSITION && (
          <p className="mt-2 text-xs text-blue-400/80">
            Requires expressors to acquire new positions after accepting. Best for driving new market activity.
          </p>
        )}
      </div>

      {/* How This Works - Explainer */}
      <div className={`border rounded-lg p-4 ${mode === "batch" ? "bg-purple-900/20 border-purple-500/30" : "bg-blue-900/20 border-blue-500/30"}`}>
        <h3 className={`text-sm font-semibold mb-2 ${mode === "batch" ? "text-purple-400" : "text-blue-400"}`}>
          {mode === "batch" ? "How Multiple Bounties Work" : "How Bounties Work"}
        </h3>
        <p className="text-xs text-gray-400">
          {mode === "batch" ? (
            <>
              <strong className="text-gray-300">Multiple people</strong> can claim bounties - one per bounty. Each expressor must take the position with your required stake. Great for incentivizing many participants!
            </>
          ) : (
            <>
              <strong className="text-gray-300">One person</strong> will claim your entire bounty. They must take the position you specify on Polymarket with at least your required stake. After a 1-hour holding period, they receive their payout (protocol fee: 3% base, as low as 1% with VP).
            </>
          )}
        </p>
      </div>

      {/* Single Mode Fields */}
      {mode === "single" && (
        <>
          {/* Bounty Amount */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Bounty Amount (USDC)
              <span className="text-gray-500 font-normal ml-2">- The reward you&apos;re offering</span>
            </label>
            <input
              type="number"
              value={bountyAmount}
              onChange={(e) => setBountyAmount(e.target.value)}
              placeholder="100.00"
              min="1"
              step="0.01"
              className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
              required
            />
            {balance !== undefined && (
              <div className="flex justify-between mt-1 text-xs">
                <span className="text-gray-500">Balance: ${formatUSDC(balance)} USDC</span>
                <button
                  type="button"
                  onClick={() => setBountyAmount((Number(balance) / 1_000_000).toString())}
                  className="text-blue-400 hover:text-blue-300"
                >
                  Max
                </button>
              </div>
            )}
          </div>

          {/* Min Stake */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Minimum Stake Required (USDC)
              <span className="text-gray-500 font-normal ml-2">- Position size on Polymarket</span>
            </label>
            <input
              type="number"
              value={minStake}
              onChange={(e) => setMinStake(e.target.value)}
              placeholder="500.00"
              min="1"
              step="0.01"
              className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
              required
            />
            {bountyAmount && minStake && parseFloat(minStake) > 0 && (
              <p className="mt-1 text-xs text-blue-400">
                Effective rate: {((parseFloat(bountyAmount) * (1 - feeTierInfo.feeRate / 10000) / parseFloat(minStake)) * 100).toFixed(1)}% return for expressor
              </p>
            )}
          </div>
        </>
      )}

      {/* Batch Mode Fields */}
      {mode === "batch" && (
        <>
          {/* Total Budget */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Total Budget (USDC)
              <span className="text-gray-500 font-normal ml-2">- Total amount to distribute</span>
            </label>
            <input
              type="number"
              value={totalBudget}
              onChange={(e) => setTotalBudget(e.target.value)}
              placeholder="100.00"
              min="1"
              step="0.01"
              className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500"
              required
            />
            {balance !== undefined && (
              <div className="flex justify-between mt-1 text-xs">
                <span className="text-gray-500">Balance: ${formatUSDC(balance)} USDC</span>
                <button
                  type="button"
                  onClick={() => setTotalBudget((Number(balance) / 1_000_000).toString())}
                  className="text-purple-400 hover:text-purple-300"
                >
                  Max
                </button>
              </div>
            )}
          </div>

          {/* Bounty Per Position */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Bounty Per Position (USDC)
              <span className="text-gray-500 font-normal ml-2">- Each expressor receives this</span>
            </label>
            <input
              type="number"
              value={bountyPerPosition}
              onChange={(e) => setBountyPerPosition(e.target.value)}
              placeholder="1.00"
              min="1"
              step="0.01"
              className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500"
              required
            />
          </div>

          {/* Min Stake Per Position */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-2">
              Min Stake Per Position (USDC)
              <span className="text-gray-500 font-normal ml-2">- Required position size</span>
            </label>
            <input
              type="number"
              value={minStakePerPosition}
              onChange={(e) => setMinStakePerPosition(e.target.value)}
              placeholder="10.00"
              min="1"
              step="0.01"
              className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-purple-500"
              required
            />
            {bountyPerPosition && minStakePerPosition && parseFloat(minStakePerPosition) > 0 && (
              <p className="mt-1 text-xs text-purple-400">
                Effective rate: {((parseFloat(bountyPerPosition) * (1 - feeTierInfo.feeRate / 10000) / parseFloat(minStakePerPosition)) * 100).toFixed(1)}% return per expressor
              </p>
            )}
          </div>

          {/* Batch Summary */}
          {batchCount > 0 && (
            <div className="bg-purple-900/30 border border-purple-500/30 rounded-lg p-4">
              <h3 className="text-sm font-semibold text-purple-400 mb-2">Batch Summary</h3>
              <div className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-400">Number of bounties:</span>
                  <span className="text-white font-medium">{batchCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Each bounty:</span>
                  <span className="text-white">${bountyPerPosition} USDC</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">Total cost:</span>
                  <span className="text-white">${(batchCount * parseFloat(bountyPerPosition)).toFixed(2)} USDC</span>
                </div>
                {totalBudget && bountyPerPosition && (
                  <div className="flex justify-between text-xs pt-1 border-t border-purple-500/20">
                    <span className="text-gray-500">Remainder (not used):</span>
                    <span className="text-gray-500">
                      ${(parseFloat(totalBudget) - batchCount * parseFloat(bountyPerPosition)).toFixed(2)}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Expiry */}
      <div>
        <label className="block text-sm font-medium text-gray-300 mb-2">
          Bounty Expires In
          <span className="block text-gray-500 font-normal text-xs mt-0.5">Time for expressors to accept and claim</span>
        </label>
        <select
          value={expiresInDays}
          onChange={(e) => setExpiresInDays(e.target.value)}
          className="w-full px-4 py-3 bg-gray-900 border border-gray-700 rounded-lg text-white focus:outline-none focus:border-blue-500"
        >
          <option value="1">1 day</option>
          <option value="3">3 days</option>
          <option value="7">7 days</option>
          <option value="14">14 days</option>
          <option value="30">30 days</option>
          <option value="market" disabled={!selectedMarket || !marketEndDate}>At market resolution</option>
        </select>
        {expiresInDays === "market" && marketEndDate && (
          <div className="mt-2">
            <p className="text-xs text-gray-400">
              Expires: {marketEndDate.toLocaleString()}
            </p>
            {marketEndPassed && (
              <p className="text-xs text-red-400 mt-1">
                Warning: This market&apos;s resolution date has already passed.
              </p>
            )}
            {marketEndSoon && (
              <p className="text-xs text-yellow-400 mt-1">
                Warning: This market resolves in less than 24 hours.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Fee Preview - Single Mode */}
      {mode === "single" && payoutData && bountyAmount && (
        <div className="bg-gray-900 rounded-lg p-4">
          <h3 className="text-sm font-medium text-gray-300 mb-3">Protocol Contribution</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-400">Bounty Amount</span>
              <span className="text-white">${bountyAmount}</span>
            </div>
            <div className="flex justify-between items-center">
              <div className="flex items-center gap-2">
                <span className="text-gray-400">Your Rate</span>
                <span className={`px-2 py-0.5 text-xs rounded-full ${
                  feeTierInfo.tierName === "Base" ? "bg-gray-700 text-gray-300" :
                  feeTierInfo.tierName === "Bronze" ? "bg-amber-900/50 text-amber-300" :
                  feeTierInfo.tierName === "Silver" ? "bg-slate-600/50 text-slate-200" :
                  feeTierInfo.tierName === "Gold" ? "bg-yellow-900/50 text-yellow-300" :
                  feeTierInfo.tierName === "Platinum" ? "bg-purple-900/50 text-purple-300" :
                  feeTierInfo.tierName === "Diamond" ? "bg-cyan-900/50 text-cyan-300" :
                  feeTierInfo.tierName === "Bitcoin" ? "bg-orange-900/50 text-orange-300" :
                  "bg-gray-700 text-gray-300"
                }`}>
                  {feeTierInfo.tierName}
                </span>
              </div>
              <span className={feeTierInfo.savings ? "text-green-400" : "text-gray-400"}>
                {feeTierInfo.feePercent} {feeTierInfo.savings && `(${feeTierInfo.savings})`}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Fee</span>
              <span className="text-amber-400">-${formatUSDC(payoutData[1])}</span>
            </div>
            <div className="flex justify-between border-t border-gray-700 pt-2">
              <span className="text-gray-300 font-medium">Expressor Receives</span>
              <span className="text-green-400 font-medium">${formatUSDC(payoutData[0])}</span>
            </div>
          </div>

          {/* Tier Progress */}
          {feeTierInfo.nextTier && (
            <div className="mt-3 pt-3 border-t border-gray-700">
              <div className="flex justify-between text-xs text-gray-500 mb-1">
                <span>{feeTierInfo.formattedCpBalance} VP</span>
                <span>{formatTierProgress(feeTierInfo.cpBalance)}</span>
              </div>
              <div className="h-1.5 bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-amber-500 to-amber-400 transition-all"
                  style={{ width: `${feeTierInfo.progressPercent}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Batch Progress Indicator */}
      {mode === "batch" && (isBatchApproving || isBatchCreating) && (
        <div className="bg-purple-900/30 border border-purple-500/30 rounded-lg p-4">
          <h3 className="text-sm font-semibold text-purple-400 mb-3">
            {isBatchApproving ? "Approving USDC..." : "Creating Bounties..."}
          </h3>
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-400">Progress:</span>
              <span className="text-white">{batchProgress.current} / {batchProgress.total}</span>
            </div>
            <div className="w-full bg-gray-700 rounded-full h-2">
              <div
                className="bg-purple-500 h-2 rounded-full transition-all duration-300"
                style={{ width: `${batchProgress.total > 0 ? (batchProgress.current / batchProgress.total) * 100 : 0}%` }}
              />
            </div>
            {isBatchCreating && batchProgress.current > 0 && (
              <p className="text-xs text-gray-500">
                {batchProgress.successfulTxs.length} transactions confirmed
              </p>
            )}
          </div>
        </div>
      )}

      {/* Submit Button */}
      <button
        type="submit"
        disabled={
          isProcessing ||
          !conditionId ||
          (mode === "single" && (!bountyAmount || !minStake)) ||
          (mode === "batch" && (!totalBudget || !bountyPerPosition || !minStakePerPosition || batchCount < 1))
        }
        className={`w-full py-4 text-white rounded-lg font-medium transition disabled:opacity-50 disabled:cursor-not-allowed ${
          mode === "batch" ? "bg-purple-600 hover:bg-purple-700" : "bg-blue-600 hover:bg-blue-700"
        }`}
      >
        {mode === "single" ? (
          isApproving
            ? "Approving USDC..."
            : isCreating
            ? "Creating Bounty..."
            : needsApproval
            ? "Approve & Create Bounty"
            : "Create Bounty"
        ) : (
          isBatchApproving
            ? "Approving USDC..."
            : isBatchCreating
            ? `Creating ${batchProgress.current}/${batchProgress.total}...`
            : `Create ${batchCount} Bounties`
        )}
      </button>

      {step === "approve" && mode === "single" && (
        <p className="text-center text-sm text-yellow-400">
          Please approve the USDC transaction in your wallet...
        </p>
      )}
      {step === "create" && mode === "single" && (
        <p className="text-center text-sm text-blue-400">
          Please confirm the bounty creation in your wallet...
        </p>
      )}
      {step === "create" && mode === "batch" && !isBatchApproving && !isBatchCreating && (
        <p className="text-center text-sm text-purple-400">
          Preparing batch creation...
        </p>
      )}
    </form>
  );
}
