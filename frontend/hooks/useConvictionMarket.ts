"use client";

import { useState, useCallback } from "react";
import { useReadContract, useWriteContract, useAccount, useChainId, useWaitForTransactionReceipt, usePublicClient, useWalletClient } from "wagmi";
import { Address, Hex } from "viem";
import { CONTRACTS, CONVICTION_MARKET_ABI, ERC20_ABI } from "@/lib/contracts";
import { Bounty } from "@/types/bounty";

// Get contract addresses for current chain
export function useContracts() {
  const chainId = useChainId();
  const contracts = CONTRACTS[chainId];
  // If chain not found or has zero address, fall back to Amoy
  if (!contracts || contracts.convictionMarket === "0x0000000000000000000000000000000000000000") {
    return CONTRACTS[80002];
  }
  return contracts;
}

// Read contract owner
export function useContractOwner() {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionMarket,
    abi: CONVICTION_MARKET_ABI,
    functionName: "owner",
  });
}

// ============ Admin Read Hooks ============

// Read fee collector address
export function useFeeCollector() {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionMarket,
    abi: CONVICTION_MARKET_ABI,
    functionName: "feeCollector",
  });
}

// Read allow self-dealing flag
export function useAllowSelfDealing() {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionMarket,
    abi: CONVICTION_MARKET_ABI,
    functionName: "allowSelfDealing",
  });
}

// Read conviction points contract address
export function useConvictionPointsAddress() {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionMarket,
    abi: CONVICTION_MARKET_ABI,
    functionName: "convictionPoints",
  });
}

// Read trusted attestor address
export function useTrustedAttestor() {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionMarket,
    abi: CONVICTION_MARKET_ABI,
    functionName: "trustedAttestor",
  });
}

// Read min UMA stake
export function useMinUmaStake() {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionMarket,
    abi: CONVICTION_MARKET_ABI,
    functionName: "minUmaStake",
  });
}

// Read paused state
export function usePaused() {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionMarket,
    abi: CONVICTION_MARKET_ABI,
    functionName: "paused",
  });
}

// Read adapter enabled status
export function useAdapterEnabled(adapter: Address | undefined) {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionMarket,
    abi: CONVICTION_MARKET_ABI,
    functionName: "enabledAdapters",
    args: adapter ? [adapter] : undefined,
    query: { enabled: !!adapter },
  });
}

// ============ Admin Write Hooks ============

// Set fee collector
export function useSetFeeCollector() {
  const contracts = useContracts();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const setFeeCollector = (feeCollector: Address) => {
    writeContract({
      address: contracts.convictionMarket,
      abi: CONVICTION_MARKET_ABI,
      functionName: "setFeeCollector",
      args: [feeCollector],
    });
  };

  return { setFeeCollector, isPending, isConfirming, isSuccess, error, hash };
}

// Set allow self-dealing
export function useSetAllowSelfDealing() {
  const contracts = useContracts();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const setAllowSelfDealing = (allow: boolean) => {
    writeContract({
      address: contracts.convictionMarket,
      abi: CONVICTION_MARKET_ABI,
      functionName: "setAllowSelfDealing",
      args: [allow],
    });
  };

  return { setAllowSelfDealing, isPending, isConfirming, isSuccess, error, hash };
}

// Set conviction points contract
export function useSetConvictionPoints() {
  const contracts = useContracts();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const setConvictionPoints = (convictionPoints: Address) => {
    writeContract({
      address: contracts.convictionMarket,
      abi: CONVICTION_MARKET_ABI,
      functionName: "setConvictionPoints",
      args: [convictionPoints],
    });
  };

  return { setConvictionPoints, isPending, isConfirming, isSuccess, error, hash };
}

// Set trusted attestor
export function useSetTrustedAttestor() {
  const contracts = useContracts();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const setTrustedAttestor = (attestor: Address) => {
    writeContract({
      address: contracts.convictionMarket,
      abi: CONVICTION_MARKET_ABI,
      functionName: "setTrustedAttestor",
      args: [attestor],
    });
  };

  return { setTrustedAttestor, isPending, isConfirming, isSuccess, error, hash };
}

// Set min UMA stake
export function useSetMinUmaStake() {
  const contracts = useContracts();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const setMinUmaStake = (minStake: bigint) => {
    writeContract({
      address: contracts.convictionMarket,
      abi: CONVICTION_MARKET_ABI,
      functionName: "setMinUmaStake",
      args: [minStake],
    });
  };

  return { setMinUmaStake, isPending, isConfirming, isSuccess, error, hash };
}

// Set adapter enabled/disabled
export function useSetAdapterEnabled() {
  const contracts = useContracts();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const setAdapterEnabled = (adapter: Address, enabled: boolean) => {
    writeContract({
      address: contracts.convictionMarket,
      abi: CONVICTION_MARKET_ABI,
      functionName: "setAdapterEnabled",
      args: [adapter, enabled],
    });
  };

  return { setAdapterEnabled, isPending, isConfirming, isSuccess, error, hash };
}

// Pause contract
export function usePauseContract() {
  const contracts = useContracts();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const pause = () => {
    writeContract({
      address: contracts.convictionMarket,
      abi: CONVICTION_MARKET_ABI,
      functionName: "pause",
    });
  };

  return { pause, isPending, isConfirming, isSuccess, error, hash };
}

// Unpause contract
export function useUnpauseContract() {
  const contracts = useContracts();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const unpause = () => {
    writeContract({
      address: contracts.convictionMarket,
      abi: CONVICTION_MARKET_ABI,
      functionName: "unpause",
    });
  };

  return { unpause, isPending, isConfirming, isSuccess, error, hash };
}

// Read next bounty ID
export function useNextBountyId() {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionMarket,
    abi: CONVICTION_MARKET_ABI,
    functionName: "nextBountyId",
  });
}

// Read base protocol fee (constant 300 bps = 3%)
export function useProtocolFee() {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionMarket,
    abi: CONVICTION_MARKET_ABI,
    functionName: "FEE_BASE",
  });
}

// Read bounty by ID
export function useBounty(bountyId: bigint) {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionMarket,
    abi: CONVICTION_MARKET_ABI,
    functionName: "getBounty",
    args: [bountyId],
  });
}

// Read bounties by status
export function useBountiesByStatus(status: number, offset: bigint, limit: bigint) {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionMarket,
    abi: CONVICTION_MARKET_ABI,
    functionName: "getBountiesByStatus",
    args: [status, offset, limit],
  });
}

// Read sponsor's bounties
export function useSponsorBounties(sponsor: Address | undefined) {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionMarket,
    abi: CONVICTION_MARKET_ABI,
    functionName: "getSponsorBounties",
    args: sponsor ? [sponsor] : undefined,
    query: { enabled: !!sponsor },
  });
}

// Read expressor's bounties
export function useExpressorBounties(expressor: Address | undefined) {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionMarket,
    abi: CONVICTION_MARKET_ABI,
    functionName: "getExpressorBounties",
    args: expressor ? [expressor] : undefined,
    query: { enabled: !!expressor },
  });
}

// Calculate payout
export function useCalculatePayout(bountyAmount: bigint) {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionMarket,
    abi: CONVICTION_MARKET_ABI,
    functionName: "calculatePayout",
    args: [bountyAmount],
  });
}

// Check if can claim
export function useCanClaim(bountyId: bigint) {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionMarket,
    abi: CONVICTION_MARKET_ABI,
    functionName: "canClaim",
    args: [bountyId],
  });
}

// USDC balance
export function useUSDCBalance(address: Address | undefined) {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.usdc,
    abi: ERC20_ABI,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });
}

// USDC allowance
export function useUSDCAllowance(owner: Address | undefined) {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.usdc,
    abi: ERC20_ABI,
    functionName: "allowance",
    args: owner ? [owner, contracts.convictionMarket] : undefined,
    query: { enabled: !!owner },
  });
}

// Write hooks

// Approve USDC
export function useApproveUSDC() {
  const contracts = useContracts();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const approve = (amount: bigint) => {
    writeContract({
      address: contracts.usdc,
      abi: ERC20_ABI,
      functionName: "approve",
      args: [contracts.convictionMarket, amount],
    });
  };

  return { approve, isPending, isConfirming, isSuccess, error, hash };
}

// BountyType enum (matches contract)
export enum BountyType {
  NEW_POSITION = 0,  // Expressor must acquire new position after acceptance
  HOLDING = 1,       // Expressor just needs to hold minStake at proof time (Votium-like)
}

// Create bounty
export function useCreateBounty() {
  const contracts = useContracts();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const createBounty = (params: {
    conditionId: Hex;
    desiredOutcome: bigint;
    bountyAmount: bigint;
    minStakeRequired: bigint;
    expiresAt: bigint;
    bountyType?: BountyType;
  }) => {
    writeContract({
      address: contracts.convictionMarket,
      abi: CONVICTION_MARKET_ABI,
      functionName: "createBounty",
      args: [
        contracts.polymarketAdapter,
        params.conditionId,
        params.desiredOutcome,
        params.bountyAmount,
        params.minStakeRequired,
        params.expiresAt,
        params.bountyType ?? BountyType.NEW_POSITION,
      ],
    });
  };

  return { createBounty, isPending, isConfirming, isSuccess, error, hash };
}

// Accept bounty (v0.6.0: holder is always msg.sender - no parameter needed)
export function useAcceptBounty() {
  const contracts = useContracts();
  const { address } = useAccount();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const acceptBounty = (bountyId: bigint) => {
    if (!address) return;
    writeContract({
      address: contracts.convictionMarket,
      abi: CONVICTION_MARKET_ABI,
      functionName: "acceptBounty",
      args: [bountyId],
    });
  };

  return { acceptBounty, isPending, isConfirming, isSuccess, error, hash };
}

// Claim bounty
export function useClaimBounty() {
  const contracts = useContracts();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const claimBounty = (bountyId: bigint) => {
    writeContract({
      address: contracts.convictionMarket,
      abi: CONVICTION_MARKET_ABI,
      functionName: "claimBounty",
      args: [bountyId],
    });
  };

  return { claimBounty, isPending, isConfirming, isSuccess, error, hash };
}

// Cancel bounty
export function useCancelBounty() {
  const contracts = useContracts();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const cancelBounty = (bountyId: bigint) => {
    writeContract({
      address: contracts.convictionMarket,
      abi: CONVICTION_MARKET_ABI,
      functionName: "cancelBounty",
      args: [bountyId],
    });
  };

  return { cancelBounty, isPending, isConfirming, isSuccess, error, hash };
}

// ============ UMA Integration (v0.9.0 / v0.9.1) ============

// Create bounty with UMA bonus
export function useCreateBountyWithUmaBonus() {
  const contracts = useContracts();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const createBountyWithUmaBonus = (params: {
    conditionId: Hex;
    desiredOutcome: bigint;
    bountyAmount: bigint;
    umaBonus: bigint;
    minStakeRequired: bigint;
    expiresAt: bigint;
    bountyType?: BountyType;
    requiresUmaStaker?: boolean;
  }) => {
    writeContract({
      address: contracts.convictionMarket,
      abi: CONVICTION_MARKET_ABI,
      functionName: "createBountyWithUmaBonus",
      args: [
        contracts.polymarketAdapter,
        params.conditionId,
        params.desiredOutcome,
        params.bountyAmount,
        params.umaBonus,
        params.minStakeRequired,
        params.expiresAt,
        params.bountyType ?? BountyType.NEW_POSITION,
        params.requiresUmaStaker ?? false,
      ],
    });
  };

  return { createBountyWithUmaBonus, isPending, isConfirming, isSuccess, error, hash };
}

// Claim bounty with UMA attestation
export function useClaimBountyWithAttestation() {
  const contracts = useContracts();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const claimBountyWithAttestation = (params: {
    bountyId: bigint;
    stakedAmount: bigint;
    attestationTimestamp: bigint;
    expiresAt: bigint;
    signature: Hex;
  }) => {
    writeContract({
      address: contracts.convictionMarket,
      abi: CONVICTION_MARKET_ABI,
      functionName: "claimBountyWithAttestation",
      args: [
        params.bountyId,
        params.stakedAmount,
        params.attestationTimestamp,
        params.expiresAt,
        params.signature,
      ],
    });
  };

  return { claimBountyWithAttestation, isPending, isConfirming, isSuccess, error, hash };
}

// Claim UMA bonus after base bounty was claimed
export function useClaimUmaBonus() {
  const contracts = useContracts();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const claimUmaBonus = (params: {
    bountyId: bigint;
    stakedAmount: bigint;
    attestationTimestamp: bigint;
    expiresAt: bigint;
    signature: Hex;
  }) => {
    writeContract({
      address: contracts.convictionMarket,
      abi: CONVICTION_MARKET_ABI,
      functionName: "claimUmaBonus",
      args: [
        params.bountyId,
        params.stakedAmount,
        params.attestationTimestamp,
        params.expiresAt,
        params.signature,
      ],
    });
  };

  return { claimUmaBonus, isPending, isConfirming, isSuccess, error, hash };
}

// Read bounty UMA info
export function useBountyUmaInfo(bountyId: bigint) {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionMarket,
    abi: CONVICTION_MARKET_ABI,
    functionName: "getBountyUmaInfo",
    args: [bountyId],
  });
}

// Check if UMA bonus can be claimed
export function useCanClaimUmaBonus(bountyId: bigint) {
  const contracts = useContracts();
  return useReadContract({
    address: contracts.convictionMarket,
    abi: CONVICTION_MARKET_ABI,
    functionName: "canClaimUmaBonus",
    args: [bountyId],
  });
}

// Reclaim unclaimed UMA bonus (sponsor only, after 30-day grace period)
export function useReclaimUmaBonus() {
  const contracts = useContracts();
  const { writeContract, data: hash, isPending, error } = useWriteContract();
  const { isLoading: isConfirming, isSuccess } = useWaitForTransactionReceipt({ hash });

  const reclaimUmaBonus = (bountyId: bigint) => {
    writeContract({
      address: contracts.convictionMarket,
      abi: CONVICTION_MARKET_ABI,
      functionName: "reclaimUmaBonus",
      args: [bountyId],
    });
  };

  return { reclaimUmaBonus, isPending, isConfirming, isSuccess, error, hash };
}

// Batch create bounties
export interface BatchBountyParams {
  conditionId: Hex;
  desiredOutcome: bigint;
  bountyAmountPerBounty: bigint;
  minStakeRequired: bigint;
  expiresAt: bigint;
  bountyType: BountyType;
  count: number;
}

export interface BatchProgress {
  current: number;
  total: number;
  status: "idle" | "approving" | "creating" | "complete" | "error";
  successfulTxs: Hex[];
  error?: string;
}

export function useCreateBountyBatch() {
  const contracts = useContracts();
  const publicClient = usePublicClient();
  const { data: walletClient } = useWalletClient();
  const { address } = useAccount();

  const [progress, setProgress] = useState<BatchProgress>({
    current: 0,
    total: 0,
    status: "idle",
    successfulTxs: [],
  });

  const reset = useCallback(() => {
    setProgress({
      current: 0,
      total: 0,
      status: "idle",
      successfulTxs: [],
    });
  }, []);

  const createBountyBatch = useCallback(async (params: BatchBountyParams) => {
    if (!walletClient || !publicClient || !address) {
      setProgress(p => ({ ...p, status: "error", error: "Wallet not connected" }));
      return;
    }

    const totalAmount = params.bountyAmountPerBounty * BigInt(params.count);

    setProgress({
      current: 0,
      total: params.count,
      status: "approving",
      successfulTxs: [],
    });

    try {
      // Check current allowance
      const currentAllowance = await publicClient.readContract({
        address: contracts.usdc,
        abi: ERC20_ABI,
        functionName: "allowance",
        args: [address, contracts.convictionMarket],
      }) as bigint;

      // Approve if needed
      if (currentAllowance < totalAmount) {
        const approveHash = await walletClient.writeContract({
          address: contracts.usdc,
          abi: ERC20_ABI,
          functionName: "approve",
          args: [contracts.convictionMarket, totalAmount],
        });

        // Wait for approval confirmation
        await publicClient.waitForTransactionReceipt({ hash: approveHash });
      }

      setProgress(p => ({ ...p, status: "creating" }));

      // Create bounties one by one
      const successfulTxs: Hex[] = [];

      for (let i = 0; i < params.count; i++) {
        setProgress(p => ({ ...p, current: i }));

        const hash = await walletClient.writeContract({
          address: contracts.convictionMarket,
          abi: CONVICTION_MARKET_ABI,
          functionName: "createBounty",
          args: [
            contracts.polymarketAdapter,
            params.conditionId,
            params.desiredOutcome,
            params.bountyAmountPerBounty,
            params.minStakeRequired,
            params.expiresAt,
            params.bountyType,
          ],
        });

        // Wait for confirmation before creating next
        await publicClient.waitForTransactionReceipt({ hash });
        successfulTxs.push(hash);

        setProgress(p => ({
          ...p,
          current: i + 1,
          successfulTxs: [...successfulTxs],
        }));
      }

      setProgress(p => ({ ...p, status: "complete" }));
      return successfulTxs;

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Unknown error";
      setProgress(p => ({
        ...p,
        status: "error",
        error: errorMessage.slice(0, 150),
      }));
      throw err;
    }
  }, [walletClient, publicClient, address, contracts]);

  return {
    createBountyBatch,
    progress,
    reset,
    isIdle: progress.status === "idle",
    isApproving: progress.status === "approving",
    isCreating: progress.status === "creating",
    isComplete: progress.status === "complete",
    isError: progress.status === "error",
  };
}
