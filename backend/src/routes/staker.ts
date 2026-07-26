import { Router, Request, Response } from 'express';
import { ethers } from 'ethers';
import {
  createStakerAttestation,
  checkStakerQualification,
  encodeAttestationForContract,
  getAttestorAddress,
} from '../services/attestation';
import { getStakerInfo, isUmaStaker } from '../services/ethereum';
import { config } from '../config';

const router = Router();

/**
 * GET /staker/:address
 * Get staker info for an address
 */
router.get('/:address', async (req: Request, res: Response) => {
  try {
    const { address } = req.params;

    if (!ethers.isAddress(address)) {
      return res.status(400).json({
        error: 'Invalid address',
        message: 'Please provide a valid Ethereum address',
      });
    }

    const stakerInfo = await getStakerInfo(address);

    return res.json({
      success: true,
      data: stakerInfo,
    });
  } catch (error) {
    console.error('Error fetching staker info:', error);
    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /staker/:address/qualified
 * Check if an address qualifies for UMA staker bonus
 */
router.get('/:address/qualified', async (req: Request, res: Response) => {
  try {
    const { address } = req.params;
    const { minStake } = req.query;

    if (!ethers.isAddress(address)) {
      return res.status(400).json({
        error: 'Invalid address',
        message: 'Please provide a valid Ethereum address',
      });
    }

    let minStakeWei: bigint | undefined;
    if (minStake) {
      try {
        minStakeWei = ethers.parseUnits(minStake as string, 18);
      } catch {
        return res.status(400).json({
          error: 'Invalid minStake',
          message: 'minStake must be a valid number',
        });
      }
    }

    const qualification = await checkStakerQualification(address, minStakeWei);

    return res.json({
      success: true,
      data: qualification,
    });
  } catch (error) {
    console.error('Error checking qualification:', error);
    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * POST /staker/:address/attestation
 * Create a signed attestation for UMA staker status
 */
router.post('/:address/attestation', async (req: Request, res: Response) => {
  try {
    const { address } = req.params;
    const { minStakeRequired, bountyId, contractAddress } = req.body;

    if (!ethers.isAddress(address)) {
      return res.status(400).json({
        error: 'Invalid address',
        message: 'Please provide a valid Ethereum address',
      });
    }

    if (bountyId === undefined || bountyId === null) {
      return res.status(400).json({
        error: 'Missing bountyId',
        message: 'bountyId is required to bind attestation to a specific bounty',
      });
    }

    if (!contractAddress || !ethers.isAddress(contractAddress)) {
      return res.status(400).json({
        error: 'Invalid contractAddress',
        message: 'contractAddress must be a valid ConvictionMarket contract address',
      });
    }

    let minStakeWei: bigint | undefined;
    if (minStakeRequired) {
      try {
        minStakeWei = ethers.parseUnits(minStakeRequired, 18);
      } catch {
        return res.status(400).json({
          error: 'Invalid minStakeRequired',
          message: 'minStakeRequired must be a valid number',
        });
      }
    }

    const signedAttestation = await createStakerAttestation(address, Number(bountyId), contractAddress, minStakeWei);
    const contractData = encodeAttestationForContract(signedAttestation);

    return res.json({
      success: true,
      data: {
        attestation: signedAttestation.attestation,
        signature: signedAttestation.signature,
        contractData,
        attestorAddress: getAttestorAddress(),
      },
    });
  } catch (error) {
    console.error('Error creating attestation:', error);
    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /staker/attestor/address
 * Get the attestor's public address (for contract configuration)
 */
router.get('/attestor/address', async (_req: Request, res: Response) => {
  try {
    const address = getAttestorAddress();
    return res.json({
      success: true,
      data: {
        attestorAddress: address,
        minUmaStake: ethers.formatUnits(config.attestation.minUmaStake, 18),
        attestationValiditySeconds: config.attestation.validitySeconds,
      },
    });
  } catch (error) {
    console.error('Error getting attestor address:', error);
    return res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

export default router;
