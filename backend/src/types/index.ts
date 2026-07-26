// ===================
// UMA Staker Types
// ===================

export interface VoterStake {
  stake: bigint;
  pendingUnstake: bigint;
  rewardsPaidPerToken: bigint;
  outstandingRewards: bigint;
  unappliedSlash: bigint;
  nextIndexToProcess: bigint;
  unstakeTime: bigint;
  delegate: string;
}

export interface StakerInfo {
  address: string;
  stake: string; // String representation of bigint for JSON
  stakeWei: string;
  isStaker: boolean;
  delegate: string | null;
  lastUpdated: number;
}

// ===================
// Dispute Types
// ===================

export interface QuestionData {
  questionId: string;
  requestTimestamp: number;
  reward: string;
  proposalBond: string;
  liveness: number;
  resolved: boolean;
  paused: boolean;
  reset: boolean; // Indicates dispute occurred
  ancillaryData: string;
  creator: string;
}

export interface DisputeStatus {
  questionId: string;
  conditionId: string;
  isDisputed: boolean;
  disputeCount: number;
  isResolved: boolean;
  resolution: number | null; // 0 = NO, 1 = YES, 0.5 = UNKNOWN
  lastUpdated: number;
}

// ===================
// UMA Subgraph Types
// ===================

export interface RevealedVote {
  id: string;
  voter: {
    id: string;
  };
  price: string;
  numTokens: string;
  request: {
    id: string;
    isResolved: boolean;
    price: string | null;
    ancillaryData: string | null;
  };
  round: {
    id: string;
  };
}

export interface PriceRequest {
  id: string;
  isResolved: boolean;
  price: string | null;
  time: string;
  ancillaryData: string | null;
  resolutionTimestamp: string | null;
  revealedVotes: RevealedVote[];
}

export interface VoteInfo {
  voter: string;
  requestId: string;
  votedPrice: string;
  votedYes: boolean;
  votedNo: boolean;
  numTokens: string;
  isResolved: boolean;
  resolvedPrice: string | null;
  votedCorrectly: boolean | null;
}

// ===================
// Attestation Types
// ===================

export interface StakerAttestation {
  type: 'uma_staker';
  address: string;
  contractAddress: string;
  bountyId: number;
  stake: string;
  isQualified: boolean;
  timestamp: number;
  expiresAt: number;
  chainId: number;
}

export interface VoteAlignmentAttestation {
  type: 'vote_alignment';
  address: string;
  questionId: string;
  expressedOutcome: number; // 0 = NO, 1 = YES
  actualVote: number | null; // null if didn't vote
  votedAligned: boolean;
  timestamp: number;
  expiresAt: number;
  chainId: number;
}

export type Attestation = StakerAttestation | VoteAlignmentAttestation;

export interface SignedAttestation<T extends Attestation> {
  attestation: T;
  signature: string;
}

// ===================
// API Response Types
// ===================

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  timestamp: number;
}

export interface StakerResponse {
  address: string;
  stake: string;
  stakeFormatted: string;
  isStaker: boolean;
  meetsMinimum: boolean;
  minRequired: string;
  delegate: string | null;
}

export interface AttestationResponse {
  attestation: Attestation;
  signature: string;
  message: string; // Human-readable message
  expiresIn: number; // Seconds until expiry
}

// ===================
// Dashboard Types
// ===================

export interface ConvictionPressure {
  conditionId: string;
  marketTitle: string;
  yesBounties: string;
  noBounties: string;
  totalBounties: string;
  pressureDifferential: string;
  dominantSide: 'YES' | 'NO' | 'NEUTRAL';
  pressureRatio: number; // 0-1, how one-sided
}

export interface SecurityAnalysis {
  conditionId: string;
  convictionPressure: string;
  estimatedUmaStake: string;
  securityRatio: number; // pressure / stake
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  warning: string | null;
}

export interface UmaStakerActivity {
  conditionId: string;
  yesStakers: number;
  noStakers: number;
  yesStake: string;
  noStake: string;
  totalStakers: number;
  preCommittedPower: number; // Percentage
}

export interface MarketRisk {
  conditionId: string;
  marketTitle: string;
  convictionPressure: string;
  securityBudget: string;
  riskRatio: number;
  riskLevel: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  isDisputed: boolean;
  expressorsCount: number;
}

// ===================
// Event Types (Polygon)
// ===================

export interface QuestionInitializedEvent {
  questionId: string;
  ancillaryData: string;
  requestTimestamp: number;
  rewardToken: string;
  reward: string;
  proposalBond: string;
  liveness: number;
  blockNumber: number;
  transactionHash: string;
}

export interface QuestionResolvedEvent {
  questionId: string;
  payouts: number[];
  blockNumber: number;
  transactionHash: string;
}

export interface QuestionResetEvent {
  questionId: string;
  blockNumber: number;
  transactionHash: string;
}
