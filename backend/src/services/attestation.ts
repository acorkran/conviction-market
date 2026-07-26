import { ethers } from 'ethers';
import { config } from '../config';
import {
  StakerAttestation,
  VoteAlignmentAttestation,
  SignedAttestation,
  Attestation,
} from '../types';
import { getStakerInfo, isUmaStaker } from './ethereum';
import { checkVoteAlignment, getVoteInfo } from './subgraph';
import { wasQuestionDisputed } from './polygon';

let attestorWallet: ethers.Wallet | null = null;

/**
 * Get the attestor wallet for signing
 */
function getAttestorWallet(): ethers.Wallet {
  if (!attestorWallet) {
    if (!config.attestation.privateKey) {
      throw new Error('ATTESTOR_PRIVATE_KEY not configured');
    }
    attestorWallet = new ethers.Wallet(config.attestation.privateKey);
  }
  return attestorWallet;
}

/**
 * Get the attestor's public address
 */
export function getAttestorAddress(): string {
  return getAttestorWallet().address;
}

/**
 * Create the message hash for an attestation
 * Uses a simple format that can be verified on-chain
 */
function createAttestationMessage(attestation: Attestation): string {
  if (attestation.type === 'uma_staker') {
    // v0.9.1: Uses abi.encode (not encodePacked) to prevent hash collision attacks
    // Includes chainId + contractAddress + bountyId to prevent replay across chains/contracts/bounties
    // minStakeRequired removed from hash (validated separately in contract) so admin changes don't invalidate signatures
    return ethers.keccak256(
      ethers.AbiCoder.defaultAbiCoder().encode(
        ['string', 'uint256', 'address', 'uint256', 'address', 'uint256', 'bool', 'uint256', 'uint256'],
        [
          'UMA_STAKER_ATTESTATION',
          attestation.chainId,
          attestation.contractAddress,
          attestation.bountyId,
          attestation.address,
          BigInt(attestation.stake),
          attestation.isQualified,
          attestation.timestamp,
          attestation.expiresAt,
        ]
      )
    );
  } else if (attestation.type === 'vote_alignment') {
    return ethers.solidityPackedKeccak256(
      ['string', 'address', 'bytes32', 'uint8', 'int8', 'bool', 'uint256', 'uint256'],
      [
        'VOTE_ALIGNMENT_ATTESTATION',
        attestation.address,
        attestation.questionId,
        attestation.expressedOutcome,
        attestation.actualVote ?? -1,
        attestation.votedAligned,
        attestation.timestamp,
        attestation.expiresAt,
      ]
    );
  }
  throw new Error('Unknown attestation type');
}

/**
 * Sign an attestation
 */
async function signAttestation<T extends Attestation>(
  attestation: T
): Promise<SignedAttestation<T>> {
  const wallet = getAttestorWallet();
  const messageHash = createAttestationMessage(attestation);

  // Sign the message hash using personal sign (EIP-191)
  // This adds the "\x19Ethereum Signed Message:\n32" prefix
  const signature = await wallet.signMessage(ethers.getBytes(messageHash));

  return {
    attestation,
    signature,
  };
}

/**
 * Verify an attestation signature
 * This can be used for testing or by the contract
 */
export function verifyAttestationSignature(
  attestation: Attestation,
  signature: string
): boolean {
  const messageHash = createAttestationMessage(attestation);
  const recoveredAddress = ethers.verifyMessage(ethers.getBytes(messageHash), signature);
  return recoveredAddress.toLowerCase() === getAttestorAddress().toLowerCase();
}

/**
 * Create and sign a UMA staker attestation
 */
export async function createStakerAttestation(
  address: string,
  bountyId: number,
  contractAddress: string,
  minStakeRequired: bigint = config.attestation.minUmaStake
): Promise<SignedAttestation<StakerAttestation>> {
  const stakerInfo = await getStakerInfo(address);
  const stakeWei = BigInt(stakerInfo.stakeWei);
  const isQualified = stakeWei >= minStakeRequired;

  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + config.attestation.validitySeconds;

  const attestation: StakerAttestation = {
    type: 'uma_staker',
    address: address.toLowerCase(),
    contractAddress: contractAddress.toLowerCase(),
    bountyId,
    stake: stakerInfo.stakeWei,
    isQualified,
    timestamp: now,
    expiresAt,
    chainId: config.ethereum.chainId,
  };

  return signAttestation(attestation);
}

/**
 * Create and sign a vote alignment attestation
 * Only for disputed markets where DVM voting occurred
 */
export async function createVoteAlignmentAttestation(
  address: string,
  questionId: string,
  expressedOutcome: number, // 0 = NO, 1 = YES
  umaRequestId: string // The UMA price request ID (may differ from questionId)
): Promise<SignedAttestation<VoteAlignmentAttestation>> {
  // Check if the market was actually disputed
  const wasDisputed = await wasQuestionDisputed(questionId);
  if (!wasDisputed) {
    throw new Error('Market was not disputed - no DVM vote occurred');
  }

  // Get vote info from subgraph
  const voteInfo = await getVoteInfo(address, umaRequestId);

  let actualVote: number | null = null;
  let votedAligned = false;

  if (voteInfo && (voteInfo.votedYes || voteInfo.votedNo)) {
    actualVote = voteInfo.votedYes ? 1 : 0;
    votedAligned = actualVote === expressedOutcome;
  }

  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + config.attestation.validitySeconds;

  const attestation: VoteAlignmentAttestation = {
    type: 'vote_alignment',
    address: address.toLowerCase(),
    questionId,
    expressedOutcome,
    actualVote,
    votedAligned,
    timestamp: now,
    expiresAt,
    chainId: config.polygon.chainId, // Attestation is for Polygon market
  };

  return signAttestation(attestation);
}

/**
 * Quick check if an address qualifies for UMA staker bonus
 */
export async function checkStakerQualification(
  address: string,
  minStake?: bigint
): Promise<{
  isQualified: boolean;
  stake: string;
  required: string;
  deficit: string;
}> {
  const minRequired = minStake || config.attestation.minUmaStake;
  const stakerInfo = await getStakerInfo(address);
  const stakeWei = BigInt(stakerInfo.stakeWei);
  const isQualified = stakeWei >= minRequired;

  const deficit = isQualified ? BigInt(0) : minRequired - stakeWei;

  return {
    isQualified,
    stake: ethers.formatUnits(stakeWei, 18),
    required: ethers.formatUnits(minRequired, 18),
    deficit: ethers.formatUnits(deficit, 18),
  };
}

/**
 * Generate attestation data that can be passed to smart contract
 * Returns the data in a format ready for contract verification
 */
export function encodeAttestationForContract(
  signedAttestation: SignedAttestation<StakerAttestation>
): {
  stakedAmount: string;
  attestationTimestamp: number;
  expiresAt: number;
  signature: string;
} {
  return {
    stakedAmount: signedAttestation.attestation.stake,
    attestationTimestamp: signedAttestation.attestation.timestamp,
    expiresAt: signedAttestation.attestation.expiresAt,
    signature: signedAttestation.signature,
  };
}

/**
 * Check if an attestation is still valid (not expired)
 */
export function isAttestationValid(attestation: Attestation): boolean {
  const now = Math.floor(Date.now() / 1000);
  return attestation.expiresAt > now;
}

/**
 * Get time until attestation expires (in seconds)
 */
export function getAttestationTTL(attestation: Attestation): number {
  const now = Math.floor(Date.now() / 1000);
  return Math.max(0, attestation.expiresAt - now);
}
