import { GraphQLClient, gql } from 'graphql-request';
import { config } from '../config';
import { RevealedVote, PriceRequest, VoteInfo } from '../types';
import { subgraphCache, getOrSet } from '../utils/cache';

let graphClient: GraphQLClient | null = null;

/**
 * Get or create GraphQL client for UMA subgraph
 */
export function getGraphClient(): GraphQLClient {
  if (!graphClient) {
    graphClient = new GraphQLClient(config.subgraph.url, {
      headers: {
        // Add any required headers here
      },
    });
  }
  return graphClient;
}

/**
 * Query revealed votes for a specific voter and price request
 */
export async function getRevealedVotesForVoter(
  voterAddress: string,
  requestId?: string
): Promise<RevealedVote[]> {
  const client = getGraphClient();
  const normalizedAddress = voterAddress.toLowerCase();

  const cacheKey = `votes:${normalizedAddress}:${requestId || 'all'}`;

  return getOrSet(subgraphCache, cacheKey, async () => {
    const query = gql`
      query GetRevealedVotes($voter: String!, $requestId: String) {
        revealedVotes(
          where: {
            voter: $voter
            ${requestId ? 'request: $requestId' : ''}
          }
          orderBy: time
          orderDirection: desc
          first: 100
        ) {
          id
          voter {
            id
          }
          price
          numTokens
          request {
            id
            isResolved
            price
            ancillaryData
          }
          round {
            id
          }
        }
      }
    `;

    const variables: Record<string, string> = {
      voter: normalizedAddress,
    };
    if (requestId) {
      variables.requestId = requestId;
    }

    const result = await client.request<{ revealedVotes: RevealedVote[] }>(query, variables);
    return result.revealedVotes || [];
  });
}

/**
 * Get a specific price request by ID
 */
export async function getPriceRequest(requestId: string): Promise<PriceRequest | null> {
  const client = getGraphClient();
  const cacheKey = `request:${requestId}`;

  return getOrSet(subgraphCache, cacheKey, async () => {
    const query = gql`
      query GetPriceRequest($requestId: ID!) {
        priceRequest(id: $requestId) {
          id
          isResolved
          price
          time
          ancillaryData
          resolutionTimestamp
          revealedVotes {
            id
            voter {
              id
            }
            price
            numTokens
          }
        }
      }
    `;

    const result = await client.request<{ priceRequest: PriceRequest | null }>(query, {
      requestId,
    });
    return result.priceRequest;
  });
}

/**
 * Search for price requests by ancillary data (question text)
 */
export async function searchPriceRequestsByAncillaryData(
  searchText: string,
  first: number = 10
): Promise<PriceRequest[]> {
  const client = getGraphClient();

  const query = gql`
    query SearchPriceRequests($search: String!, $first: Int!) {
      priceRequests(
        where: { ancillaryData_contains: $search }
        orderBy: time
        orderDirection: desc
        first: $first
      ) {
        id
        isResolved
        price
        time
        ancillaryData
        resolutionTimestamp
      }
    }
  `;

  const result = await client.request<{ priceRequests: PriceRequest[] }>(query, {
    search: searchText,
    first,
  });
  return result.priceRequests || [];
}

/**
 * Get vote info for a specific voter on a specific request
 */
export async function getVoteInfo(
  voterAddress: string,
  requestId: string
): Promise<VoteInfo | null> {
  const normalizedAddress = voterAddress.toLowerCase();
  const cacheKey = `voteinfo:${normalizedAddress}:${requestId}`;

  return getOrSet(subgraphCache, cacheKey, async () => {
    // Get the price request
    const priceRequest = await getPriceRequest(requestId);
    if (!priceRequest) {
      return null;
    }

    // Get revealed votes for this voter
    const votes = await getRevealedVotesForVoter(normalizedAddress, requestId);
    const vote = votes.find((v) => v.request.id === requestId);

    if (!vote) {
      // Voter didn't vote on this request
      return {
        voter: normalizedAddress,
        requestId,
        votedPrice: '0',
        votedYes: false,
        votedNo: false,
        numTokens: '0',
        isResolved: priceRequest.isResolved,
        resolvedPrice: priceRequest.price,
        votedCorrectly: null, // Didn't vote
      };
    }

    // Parse the voted price
    // In UMA's YES_OR_NO_QUERY:
    // price = 1e18 (1000000000000000000) = YES
    // price = 0 = NO
    // price = 5e17 = UNKNOWN
    const votedPriceBigInt = BigInt(vote.price);
    const yesPrice = BigInt('1000000000000000000'); // 1e18
    const noPrice = BigInt('0');

    const votedYes = votedPriceBigInt === yesPrice;
    const votedNo = votedPriceBigInt === noPrice;

    // Check if voted correctly (if resolved)
    let votedCorrectly: boolean | null = null;
    if (priceRequest.isResolved && priceRequest.price) {
      const resolvedPriceBigInt = BigInt(priceRequest.price);
      votedCorrectly = votedPriceBigInt === resolvedPriceBigInt;
    }

    return {
      voter: normalizedAddress,
      requestId,
      votedPrice: vote.price,
      votedYes,
      votedNo,
      numTokens: vote.numTokens,
      isResolved: priceRequest.isResolved,
      resolvedPrice: priceRequest.price,
      votedCorrectly,
    };
  });
}

/**
 * Check if a voter voted aligned with a specific outcome
 * @param voterAddress The voter's address
 * @param requestId The UMA price request ID
 * @param expectedOutcome The expected outcome (0 = NO, 1 = YES)
 */
export async function checkVoteAlignment(
  voterAddress: string,
  requestId: string,
  expectedOutcome: number
): Promise<{
  voted: boolean;
  votedAligned: boolean;
  resolvedCorrectly: boolean | null;
}> {
  const voteInfo = await getVoteInfo(voterAddress, requestId);

  if (!voteInfo) {
    return {
      voted: false,
      votedAligned: false,
      resolvedCorrectly: null,
    };
  }

  // Check if they voted at all
  const voted = voteInfo.votedYes || voteInfo.votedNo;
  if (!voted) {
    return {
      voted: false,
      votedAligned: false,
      resolvedCorrectly: null,
    };
  }

  // Check alignment with expected outcome
  // expectedOutcome: 0 = NO, 1 = YES
  const votedAligned = expectedOutcome === 1 ? voteInfo.votedYes : voteInfo.votedNo;

  return {
    voted: true,
    votedAligned,
    resolvedCorrectly: voteInfo.votedCorrectly,
  };
}

/**
 * Get all resolved votes for recent price requests
 */
export async function getRecentResolvedRequests(first: number = 50): Promise<PriceRequest[]> {
  const client = getGraphClient();

  const query = gql`
    query GetRecentResolvedRequests($first: Int!) {
      priceRequests(
        where: { isResolved: true }
        orderBy: resolutionTimestamp
        orderDirection: desc
        first: $first
      ) {
        id
        isResolved
        price
        time
        ancillaryData
        resolutionTimestamp
        revealedVotes {
          id
          voter {
            id
          }
          price
          numTokens
        }
      }
    }
  `;

  const result = await client.request<{ priceRequests: PriceRequest[] }>(query, { first });
  return result.priceRequests || [];
}

/**
 * Health check for subgraph connection
 */
export async function checkSubgraphHealth(): Promise<{
  connected: boolean;
  error: string | null;
}> {
  try {
    const client = getGraphClient();
    const query = gql`
      query HealthCheck {
        _meta {
          block {
            number
          }
        }
      }
    `;

    await client.request(query);
    return {
      connected: true,
      error: null,
    };
  } catch (error) {
    return {
      connected: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}
