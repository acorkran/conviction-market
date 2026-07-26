import { ethers } from 'ethers';
import { config, UMA_CTF_ADAPTER_ABI } from '../config';
import {
  QuestionData,
  DisputeStatus,
  QuestionInitializedEvent,
  QuestionResolvedEvent,
  QuestionResetEvent,
} from '../types';
import { disputeCache, getOrSet } from '../utils/cache';

let polygonProvider: ethers.JsonRpcProvider | null = null;
let adapterV2Contract: ethers.Contract | null = null;
let adapterV3Contract: ethers.Contract | null = null;

/**
 * Get or create Polygon provider
 */
export function getPolygonProvider(): ethers.JsonRpcProvider {
  if (!polygonProvider) {
    polygonProvider = new ethers.JsonRpcProvider(config.polygon.rpcUrl);
  }
  return polygonProvider;
}

/**
 * Get UmaCtfAdapter V2 contract instance
 */
export function getAdapterV2Contract(): ethers.Contract {
  if (!adapterV2Contract) {
    const provider = getPolygonProvider();
    adapterV2Contract = new ethers.Contract(
      config.polygon.umaCtfAdapterV2,
      UMA_CTF_ADAPTER_ABI,
      provider
    );
  }
  return adapterV2Contract;
}

/**
 * Get UmaCtfAdapter V3 contract instance
 */
export function getAdapterV3Contract(): ethers.Contract {
  if (!adapterV3Contract) {
    const provider = getPolygonProvider();
    adapterV3Contract = new ethers.Contract(
      config.polygon.umaCtfAdapterV3,
      UMA_CTF_ADAPTER_ABI,
      provider
    );
  }
  return adapterV3Contract;
}

/**
 * Get question data from UmaCtfAdapter
 * Tries V3 first, then V2
 */
export async function getQuestionData(questionId: string): Promise<QuestionData | null> {
  // Try V3 adapter first
  try {
    const contractV3 = getAdapterV3Contract();
    const isInitialized = await contractV3.isInitialized(questionId);
    if (isInitialized) {
      const data = await contractV3.getQuestion(questionId);
      return parseQuestionData(questionId, data);
    }
  } catch (error) {
    // V3 doesn't have this question, try V2
  }

  // Try V2 adapter
  try {
    const contractV2 = getAdapterV2Contract();
    const isInitialized = await contractV2.isInitialized(questionId);
    if (isInitialized) {
      const data = await contractV2.getQuestion(questionId);
      return parseQuestionData(questionId, data);
    }
  } catch (error) {
    // Question not found in either adapter
  }

  return null;
}

/**
 * Parse raw question data from contract
 */
function parseQuestionData(questionId: string, data: any): QuestionData {
  return {
    questionId,
    requestTimestamp: Number(data.requestTimestamp),
    reward: data.reward.toString(),
    proposalBond: data.proposalBond.toString(),
    liveness: Number(data.liveness),
    resolved: data.resolved,
    paused: data.paused,
    reset: data.reset,
    ancillaryData: data.ancillaryData,
    creator: data.creator,
  };
}

/**
 * Get dispute status for a question with caching
 */
export async function getDisputeStatus(questionId: string): Promise<DisputeStatus> {
  const cacheKey = `dispute:${questionId}`;

  return getOrSet(disputeCache, cacheKey, async () => {
    const questionData = await getQuestionData(questionId);

    if (!questionData) {
      return {
        questionId,
        conditionId: questionId, // In UmaCtfAdapter, questionId ≈ conditionId
        isDisputed: false,
        disputeCount: 0,
        isResolved: false,
        resolution: null,
        lastUpdated: Date.now(),
      };
    }

    // The 'reset' flag indicates a dispute occurred
    // Multiple resets = multiple disputes
    const disputeCount = questionData.reset ? 1 : 0; // We'd need event scanning for exact count

    return {
      questionId,
      conditionId: questionId,
      isDisputed: questionData.reset,
      disputeCount,
      isResolved: questionData.resolved,
      resolution: null, // Would need to query resolution event for this
      lastUpdated: Date.now(),
    };
  });
}

/**
 * Check if a question was disputed (sent to DVM)
 */
export async function wasQuestionDisputed(questionId: string): Promise<boolean> {
  const status = await getDisputeStatus(questionId);
  return status.isDisputed;
}

/**
 * Check if a question is resolved
 */
export async function isQuestionResolved(questionId: string): Promise<boolean> {
  const status = await getDisputeStatus(questionId);
  return status.isResolved;
}

/**
 * Scan for QuestionReset events (disputes) in a block range
 */
export async function scanForDisputes(
  fromBlock: number,
  toBlock: number,
  adapterVersion: 'v2' | 'v3' = 'v3'
): Promise<QuestionResetEvent[]> {
  const contract = adapterVersion === 'v3' ? getAdapterV3Contract() : getAdapterV2Contract();
  const provider = getPolygonProvider();

  const filter = contract.filters.QuestionReset();
  const events = await contract.queryFilter(filter, fromBlock, toBlock);

  return events.map((event) => {
    const args = 'args' in event ? event.args : null;
    return {
      questionId: args?.[0] || '',
      blockNumber: event.blockNumber,
      transactionHash: event.transactionHash,
    };
  });
}

/**
 * Scan for QuestionResolved events in a block range
 */
export async function scanForResolutions(
  fromBlock: number,
  toBlock: number,
  adapterVersion: 'v2' | 'v3' = 'v3'
): Promise<QuestionResolvedEvent[]> {
  const contract = adapterVersion === 'v3' ? getAdapterV3Contract() : getAdapterV2Contract();

  const filter = contract.filters.QuestionResolved();
  const events = await contract.queryFilter(filter, fromBlock, toBlock);

  return events.map((event) => {
    const args = 'args' in event ? event.args : null;
    return {
      questionId: args?.[0] || '',
      payouts: args?.[2]?.map((p: bigint) => Number(p)) || [],
      blockNumber: event.blockNumber,
      transactionHash: event.transactionHash,
    };
  });
}

/**
 * Health check for Polygon connection
 */
export async function checkPolygonHealth(): Promise<{
  connected: boolean;
  blockNumber: number | null;
  error: string | null;
}> {
  try {
    const provider = getPolygonProvider();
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
