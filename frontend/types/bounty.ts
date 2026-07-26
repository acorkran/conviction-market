import { Address, Hex } from "viem";

// Bounty status enum matching the contract (simplified - no challenge mechanism)
export enum BountyStatus {
  OPEN = 0,       // Available for acceptance
  ACCEPTED = 1,   // Accepted, awaiting claim after holding period
  COMPLETED = 2,  // Successfully verified and paid
  EXPIRED = 3,    // Deadline passed without completion
  CANCELLED = 4,  // Cancelled by sponsor before acceptance
}

export const BountyStatusLabels: Record<BountyStatus, string> = {
  [BountyStatus.OPEN]: "Open",
  [BountyStatus.ACCEPTED]: "Accepted",
  [BountyStatus.COMPLETED]: "Completed",
  [BountyStatus.EXPIRED]: "Expired",
  [BountyStatus.CANCELLED]: "Cancelled",
};

export const BountyStatusColors: Record<BountyStatus, string> = {
  [BountyStatus.OPEN]: "bg-green-500",
  [BountyStatus.ACCEPTED]: "bg-yellow-500",
  [BountyStatus.COMPLETED]: "bg-purple-500",
  [BountyStatus.EXPIRED]: "bg-gray-500",
  [BountyStatus.CANCELLED]: "bg-red-500",
};

// BountyType enum matching the contract
export enum BountyType {
  NEW_POSITION = 0,  // Expressor must acquire new position after acceptance
  HOLDING = 1,       // Expressor just needs to hold minStake at claim time (Votium-like)
}

export const BountyTypeLabels: Record<BountyType, string> = {
  [BountyType.NEW_POSITION]: "New Position",
  [BountyType.HOLDING]: "Holding",
};

// Bounty data (v0.9.1)
// Note: bountyId is NOT in the contract struct (it's the mapping key).
// It's set by the caller (from subgraph or from the getBounty call's input parameter).
export interface Bounty {
  bountyId: bigint;
  bountyAmount: bigint;
  minStakeRequired: bigint;
  priorBalance: bigint;
  conditionId: Hex;
  sponsor: Address;
  desiredOutcome: number;
  status: BountyStatus;
  bountyType: BountyType;
  adapter: Address;
  createdAt: bigint;
  expressor: Address;
  expiresAt: bigint;
  holderAddress: Address;
  acceptedAt: bigint;
  claimableAfter: bigint;
  umaBonus: bigint;
  requiresUmaStaker: boolean;
  umaBonusClaimed: boolean;
  completedAt: bigint;
}

// Frontend display types
export interface BountyDisplay extends Bounty {
  // Derived fields for display
  payout: bigint;
  fee: bigint;
  isExpired: boolean;
  timeRemaining: string;
  statusLabel: string;
  statusColor: string;
}
