import { Router, Request, Response } from 'express';
import { getRecentResolvedRequests } from '../services/subgraph';
import { getCacheStats, clearAllCaches } from '../utils/cache';
import { getAttestorAddress } from '../services/attestation';
import { config } from '../config';

const router = Router();

/**
 * GET /dashboard/recent-votes
 * Get recent resolved price requests with vote data
 * This can be used to analyze voting patterns
 */
router.get('/recent-votes', async (req: Request, res: Response) => {
  try {
    const { limit } = req.query;
    const first = limit ? Math.min(parseInt(limit as string, 10), 100) : 50;

    const recentRequests = await getRecentResolvedRequests(first);

    // Transform to dashboard format
    const dashboardData = recentRequests.map((request) => {
      const totalVoters = request.revealedVotes?.length || 0;
      const yesVotes = request.revealedVotes?.filter(
        (v) => v.price === '1000000000000000000'
      ).length || 0;
      const noVotes = request.revealedVotes?.filter(
        (v) => v.price === '0'
      ).length || 0;

      return {
        requestId: request.id,
        isResolved: request.isResolved,
        resolvedPrice: request.price,
        resolutionTimestamp: request.resolutionTimestamp,
        ancillaryData: request.ancillaryData,
        voting: {
          totalVoters,
          yesVotes,
          noVotes,
          unknownVotes: totalVoters - yesVotes - noVotes,
        },
      };
    });

    return res.json({
      success: true,
      data: {
        count: dashboardData.length,
        requests: dashboardData,
      },
    });
  } catch (error) {
    console.error('Error fetching recent votes:', error);
    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /dashboard/stats
 * Get service statistics and cache info
 */
router.get('/stats', async (_req: Request, res: Response) => {
  try {
    const cacheStats = getCacheStats();

    return res.json({
      success: true,
      data: {
        attestorAddress: getAttestorAddress(),
        config: {
          minUmaStake: config.attestation.minUmaStake.toString(),
          attestationValiditySeconds: config.attestation.validitySeconds,
          ethereumChainId: config.ethereum.chainId,
          polygonChainId: config.polygon.chainId,
        },
        cache: {
          staker: {
            hits: cacheStats.staker.hits,
            misses: cacheStats.staker.misses,
            keys: cacheStats.staker.keys,
          },
          dispute: {
            hits: cacheStats.dispute.hits,
            misses: cacheStats.dispute.misses,
            keys: cacheStats.dispute.keys,
          },
          subgraph: {
            hits: cacheStats.subgraph.hits,
            misses: cacheStats.subgraph.misses,
            keys: cacheStats.subgraph.keys,
          },
        },
        timestamp: Date.now(),
      },
    });
  } catch (error) {
    console.error('Error fetching stats:', error);
    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /dashboard/cache/clear
 * Clear all caches (admin endpoint)
 */
router.post('/cache/clear', async (req: Request, res: Response) => {
  try {
    // Simple API key check (should be more robust in production)
    const apiKey = req.headers['x-api-key'];
    if (apiKey !== config.server.apiKey) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Valid API key required',
      });
    }

    clearAllCaches();

    return res.json({
      success: true,
      message: 'All caches cleared',
      timestamp: Date.now(),
    });
  } catch (error) {
    console.error('Error clearing caches:', error);
    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /dashboard/config
 * Get public configuration values
 */
router.get('/config', async (_req: Request, res: Response) => {
  try {
    return res.json({
      success: true,
      data: {
        attestorAddress: getAttestorAddress(),
        minUmaStake: {
          wei: config.attestation.minUmaStake.toString(),
          formatted: (Number(config.attestation.minUmaStake) / 1e18).toString(),
        },
        attestationValiditySeconds: config.attestation.validitySeconds,
        contracts: {
          ethereum: {
            chainId: config.ethereum.chainId,
            votingV2: config.ethereum.votingV2Address,
          },
          polygon: {
            chainId: config.polygon.chainId,
            umaCtfAdapterV2: config.polygon.umaCtfAdapterV2,
            umaCtfAdapterV3: config.polygon.umaCtfAdapterV3,
          },
        },
      },
    });
  } catch (error) {
    console.error('Error fetching config:', error);
    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
