import { Router, Request, Response } from 'express';
import { checkEthereumHealth } from '../services/ethereum';
import { checkPolygonHealth } from '../services/polygon';
import { checkSubgraphHealth } from '../services/subgraph';
import { getAttestorAddress } from '../services/attestation';

const router = Router();

/**
 * GET /health
 * Basic health check
 */
router.get('/', async (_req: Request, res: Response) => {
  return res.json({
    status: 'ok',
    timestamp: Date.now(),
    version: process.env.npm_package_version || '0.9.0',
  });
});

/**
 * GET /health/detailed
 * Detailed health check including all external services
 */
router.get('/detailed', async (_req: Request, res: Response) => {
  try {
    // Check all services in parallel
    const [ethereumHealth, polygonHealth, subgraphHealth] = await Promise.all([
      checkEthereumHealth(),
      checkPolygonHealth(),
      checkSubgraphHealth(),
    ]);

    // Check attestor wallet
    let attestorStatus = { configured: false, address: null as string | null };
    try {
      const address = getAttestorAddress();
      attestorStatus = { configured: true, address };
    } catch {
      attestorStatus = { configured: false, address: null };
    }

    const allHealthy =
      ethereumHealth.connected &&
      polygonHealth.connected &&
      subgraphHealth.connected &&
      attestorStatus.configured;

    return res.status(allHealthy ? 200 : 503).json({
      status: allHealthy ? 'healthy' : 'degraded',
      timestamp: Date.now(),
      services: {
        ethereum: {
          status: ethereumHealth.connected ? 'up' : 'down',
          blockNumber: ethereumHealth.blockNumber,
          error: ethereumHealth.error,
        },
        polygon: {
          status: polygonHealth.connected ? 'up' : 'down',
          blockNumber: polygonHealth.blockNumber,
          error: polygonHealth.error,
        },
        subgraph: {
          status: subgraphHealth.connected ? 'up' : 'down',
          error: subgraphHealth.error,
        },
        attestor: {
          status: attestorStatus.configured ? 'configured' : 'not_configured',
          address: attestorStatus.address,
        },
      },
    });
  } catch (error) {
    console.error('Error in detailed health check:', error);
    return res.status(503).json({
      status: 'error',
      timestamp: Date.now(),
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /health/ready
 * Readiness probe for kubernetes/docker
 */
router.get('/ready', async (_req: Request, res: Response) => {
  try {
    // Quick check - just verify attestor is configured
    const address = getAttestorAddress();
    return res.json({
      ready: true,
      attestorAddress: address,
    });
  } catch {
    return res.status(503).json({
      ready: false,
      error: 'Attestor not configured',
    });
  }
});

/**
 * GET /health/live
 * Liveness probe for kubernetes/docker
 */
router.get('/live', async (_req: Request, res: Response) => {
  return res.json({
    alive: true,
    timestamp: Date.now(),
  });
});

export default router;
