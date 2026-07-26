import { ethers } from 'ethers';
import { config, VOTING_V2_ABI } from '../config';
import { VoterStake, StakerInfo } from '../types';
import { stakerCache, getOrSet } from '../utils/cache';

let ethereumProvider: ethers.JsonRpcProvider | null = null;
let votingV2Contract: ethers.Contract | null = null;

/**
 * Get or create Ethereum provider
 */
export function getEthereumProvider(): ethers.JsonRpcProvider {
  if (!ethereumProvider) {
    ethereumProvider = new ethers.JsonRpcProvider(config.ethereum.rpcUrl);
  }
  return ethereumProvider;
}

/**
 * Get VotingV2 contract instance
 */
export function getVotingV2Contract(): ethers.Contract {
  if (!votingV2Contract) {
    const provider = getEthereumProvider();
    votingV2Contract = new ethers.Contract(
      config.ethereum.votingV2Address,
      VOTING_V2_ABI,
      provider
    );
  }
  return votingV2Contract;
}

/**
 * Get raw voter stake data from VotingV2 contract
 */
export async function getVoterStakeRaw(address: string): Promise<VoterStake> {
  const contract = getVotingV2Contract();

  const result = await contract.voterStakes(address);

  return {
    stake: BigInt(result.stake),
    pendingUnstake: BigInt(result.pendingUnstake),
    rewardsPaidPerToken: BigInt(result.rewardsPaidPerToken),
    outstandingRewards: BigInt(result.outstandingRewards),
    unappliedSlash: BigInt(result.unappliedSlash),
    nextIndexToProcess: BigInt(result.nextIndexToProcess),
    unstakeTime: BigInt(result.unstakeTime),
    delegate: result.delegate,
  };
}

/**
 * Get staker info with caching
 */
export async function getStakerInfo(address: string): Promise<StakerInfo> {
  const normalizedAddress = address.toLowerCase();
  const cacheKey = `staker:${normalizedAddress}`;

  return getOrSet(stakerCache, cacheKey, async () => {
    const voterStake = await getVoterStakeRaw(address);
    const stakeWei = voterStake.stake.toString();
    const stakeFormatted = ethers.formatUnits(voterStake.stake, 18);

    return {
      address: normalizedAddress,
      stake: stakeFormatted,
      stakeWei,
      isStaker: voterStake.stake > 0n,
      delegate: voterStake.delegate !== ethers.ZeroAddress ? voterStake.delegate : null,
      lastUpdated: Date.now(),
    };
  });
}

/**
 * Check if address is a UMA staker meeting minimum requirements
 */
export async function isUmaStaker(
  address: string,
  minStake: bigint = config.attestation.minUmaStake
): Promise<boolean> {
  const stakerInfo = await getStakerInfo(address);
  return BigInt(stakerInfo.stakeWei) >= minStake;
}

/**
 * Get the actual voter address (resolves delegation)
 */
export async function getVoterFromDelegate(delegateAddress: string): Promise<string> {
  const contract = getVotingV2Contract();
  try {
    const voter = await contract.getVoterFromDelegate(delegateAddress);
    return voter;
  } catch {
    // If not a delegate, return the original address
    return delegateAddress;
  }
}

/**
 * Get current voting round ID
 */
export async function getCurrentRoundId(): Promise<number> {
  const contract = getVotingV2Contract();
  const roundId = await contract.getCurrentRoundId();
  return Number(roundId);
}

/**
 * Health check for Ethereum connection
 */
export async function checkEthereumHealth(): Promise<{
  connected: boolean;
  blockNumber: number | null;
  error: string | null;
}> {
  try {
    const provider = getEthereumProvider();
    const blockNumber = await provider.getBlockNumber();
    return {
      connected: true,
      blockNumber,
      error: null,
    };
  } catch (error) {
    return {
      connected: false,
      blockNumber: null,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
