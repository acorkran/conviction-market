import { Router, Request, Response } from 'express';
import { ethers } from 'ethers';
import {
  getQuestionData,
  getDisputeStatus,
  wasQuestionDisputed,
  isQuestionResolved,
} from '../services/polygon';
import {
  getVoteInfo,
  checkVoteAlignment,
  getPriceRequest,
} from '../services/subgraph';
import {
  createVoteAlignmentAttestation,
  getAttestorAddress,
} from '../services/attestation';

const router = Router();

/**
 * GET /market/:questionId
 * Get market data including dispute status
 */
router.get('/:questionId', async (req: Request, res: Response) => {
  try {
    const { questionId } = req.params;

    if (!questionId.startsWith('0x') || questionId.length !== 66) {
      return res.status(400).json({
        error: 'Invalid questionId',
        message: 'questionId must be a valid bytes32 hex string',
      });
    }

    const [questionData, disputeStatus] = await Promise.all([
      getQuestionData(questionId),
      getDisputeStatus(questionId),
    ]);

    return res.json({
      success: true,
      data: {
        questionId,
        questionData,
        disputeStatus,
      },
    });
  } catch (error) {
    console.error('Error fetching market data:', error);
    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /market/:questionId/disputed
 * Check if a market was disputed (went to DVM)
 */
router.get('/:questionId/disputed', async (req: Request, res: Response) => {
  try {
    const { questionId } = req.params;

    if (!questionId.startsWith('0x') || questionId.length !== 66) {
      return res.status(400).json({
        error: 'Invalid questionId',
        message: 'questionId must be a valid bytes32 hex string',
      });
    }

    const isDisputed = await wasQuestionDisputed(questionId);
    const disputeStatus = await getDisputeStatus(questionId);

    return res.json({
      success: true,
      data: {
        questionId,
        isDisputed,
        disputeCount: disputeStatus.disputeCount,
        isResolved: disputeStatus.isResolved,
      },
    });
  } catch (error) {
    console.error('Error checking dispute status:', error);
    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /market/:questionId/vote/:address
 * Get vote info for a specific voter on a market
 */
router.get('/:questionId/vote/:address', async (req: Request, res: Response) => {
  try {
    const { questionId, address } = req.params;
    const { umaRequestId } = req.query;

    if (!questionId.startsWith('0x') || questionId.length !== 66) {
      return res.status(400).json({
        error: 'Invalid questionId',
        message: 'questionId must be a valid bytes32 hex string',
      });
    }

    if (!ethers.isAddress(address)) {
      return res.status(400).json({
        error: 'Invalid address',
        message: 'Please provide a valid Ethereum address',
      });
    }

    // Use umaRequestId if provided, otherwise try questionId
    const requestId = (umaRequestId as string) || questionId;

    const voteInfo = await getVoteInfo(address, requestId);

    return res.json({
      success: true,
      data: {
        questionId,
        umaRequestId: requestId,
        voteInfo,
      },
    });
  } catch (error) {
    console.error('Error fetching vote info:', error);
    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /market/:questionId/vote-alignment
 * Create a vote alignment attestation for UMA bonus claims
 */
router.post('/:questionId/vote-alignment', async (req: Request, res: Response) => {
  try {
    const { questionId } = req.params;
    const { address, expressedOutcome, umaRequestId } = req.body;

    if (!questionId.startsWith('0x') || questionId.length !== 66) {
      return res.status(400).json({
        error: 'Invalid questionId',
        message: 'questionId must be a valid bytes32 hex string',
      });
    }

    if (!ethers.isAddress(address)) {
      return res.status(400).json({
        error: 'Invalid address',
        message: 'Please provide a valid Ethereum address',
      });
    }

    if (expressedOutcome !== 0 && expressedOutcome !== 1) {
      return res.status(400).json({
        error: 'Invalid expressedOutcome',
        message: 'expressedOutcome must be 0 (NO) or 1 (YES)',
      });
    }

    // UMA request ID may differ from questionId
    const requestId = umaRequestId || questionId;

    const signedAttestation = await createVoteAlignmentAttestation(
      address,
      questionId,
      expressedOutcome,
      requestId
    );

    return res.json({
      success: true,
      data: {
        attestation: signedAttestation.attestation,
        signature: signedAttestation.signature,
        attestorAddress: getAttestorAddress(),
      },
    });
  } catch (error) {
    console.error('Error creating vote alignment attestation:', error);

    // Check for specific error about market not being disputed
    if (error instanceof Error && error.message.includes('not disputed')) {
      return res.status(400).json({
        error: 'Market not disputed',
        message: 'Vote alignment attestations are only available for disputed markets',
      });
    }

    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /market/:questionId/alignment/:address
 * Check vote alignment without creating attestation
 */
router.get('/:questionId/alignment/:address', async (req: Request, res: Response) => {
  try {
    const { questionId, address } = req.params;
    const { expressedOutcome, umaRequestId } = req.query;

    if (!questionId.startsWith('0x') || questionId.length !== 66) {
      return res.status(400).json({
        error: 'Invalid questionId',
        message: 'questionId must be a valid bytes32 hex string',
      });
    }

    if (!ethers.isAddress(address)) {
      return res.status(400).json({
        error: 'Invalid address',
        message: 'Please provide a valid Ethereum address',
      });
    }

    const outcome = parseInt(expressedOutcome as string, 10);
    if (outcome !== 0 && outcome !== 1) {
      return res.status(400).json({
        error: 'Invalid expressedOutcome',
        message: 'expressedOutcome query param must be 0 (NO) or 1 (YES)',
      });
    }

    const requestId = (umaRequestId as string) || questionId;

    const [wasDisputed, alignment] = await Promise.all([
      wasQuestionDisputed(questionId),
      checkVoteAlignment(address, requestId, outcome),
    ]);

    return res.json({
      success: true,
      data: {
        questionId,
        address,
        expressedOutcome: outcome,
        wasDisputed,
        ...alignment,
        eligibleForUmaBonus: wasDisputed && alignment.votedAligned,
      },
    });
  } catch (error) {
    console.error('Error checking vote alignment:', error);
    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
