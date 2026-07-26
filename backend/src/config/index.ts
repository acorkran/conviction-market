import dotenv from 'dotenv';
import path from 'path';

// Load environment variables
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// Validate required environment variables
const requiredEnvVars = [
  'ETHEREUM_RPC_URL',
  'POLYGON_RPC_URL',
  'ATTESTOR_PRIVATE_KEY',
];

for (const envVar of requiredEnvVars) {
  if (!process.env[envVar]) {
    console.warn(`Warning: ${envVar} is not set`);
  }
}

export const config = {
  // Server
  server: {
    port: parseInt(process.env.PORT || '7200', 10),
    nodeEnv: process.env.NODE_ENV || 'development',
    corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:7100').split(','),
    apiKey: process.env.API_KEY || 'dev-api-key',
  },

  // Ethereum (for VotingV2)
  ethereum: {
    rpcUrl: process.env.ETHEREUM_RPC_URL || 'https://eth.llamarpc.com',
    votingV2Address: process.env.ETHEREUM_VOTING_V2 || '0x004395edb43EFca9885CEdad51EC9fAf93Bd34ac',
    chainId: 1,
  },

  // Polygon (for UMA CTF Adapter)
  polygon: {
    rpcUrl: process.env.POLYGON_RPC_URL || 'https://polygon-rpc.com',
    umaCtfAdapterV2: process.env.UMA_CTF_ADAPTER_V2 || '0x6A9D222616C90FcA5754cd1333cFD9b7fb6a4F74',
    umaCtfAdapterV3: process.env.UMA_CTF_ADAPTER_V3 || '0x157Ce2d672854c848c9b79C49a8Cc6cc89176a49',
    oov3Address: process.env.POLYGON_OOV3 || '0x5953f2538F613E05bAED8A5AeFa8e6622467AD3D',
    chainId: 137,
  },

  // UMA Subgraph
  subgraph: {
    apiKey: process.env.UMA_SUBGRAPH_API_KEY || '',
    subgraphId: process.env.UMA_SUBGRAPH_ID || '41LCrgtCNBQyDiVVyZEuPxbvkBH9BxxLU3nEZst77V8o',
    get url() {
      if (this.apiKey) {
        return `https://gateway.thegraph.com/api/${this.apiKey}/subgraphs/id/${this.subgraphId}`;
      }
      // Fallback to hosted service (may be deprecated)
      return `https://api.thegraph.com/subgraphs/id/${this.subgraphId}`;
    },
  },

  // Attestation
  attestation: {
    privateKey: process.env.ATTESTOR_PRIVATE_KEY || '',
    validitySeconds: parseInt(process.env.ATTESTATION_VALIDITY_SECONDS || '3600', 10),
    minUmaStake: BigInt(process.env.MIN_UMA_STAKE || '100000000000000000000'), // 100 UMA
  },

  // Caching
  cache: {
    stakerTtl: parseInt(process.env.STAKER_CACHE_TTL || '300', 10),
    disputeTtl: parseInt(process.env.DISPUTE_CACHE_TTL || '60', 10),
  },
};

// VotingV2 ABI (minimal - only functions we need)
export const VOTING_V2_ABI = [
  // voterStakes mapping getter
  'function voterStakes(address voter) view returns (uint128 stake, uint128 pendingUnstake, uint128 rewardsPaidPerToken, uint128 outstandingRewards, int128 unappliedSlash, uint64 nextIndexToProcess, uint64 unstakeTime, address delegate)',
  // Get voter's pending stake for a round
  'function getVoterPendingStake(address voter, uint32 roundId) view returns (uint128)',
  // Get current round
  'function getCurrentRoundId() view returns (uint32)',
  // Get voter from delegate
  'function getVoterFromDelegate(address caller) view returns (address)',
];

// UmaCtfAdapter ABI (minimal)
export const UMA_CTF_ADAPTER_ABI = [
  // Get question data
  'function getQuestion(bytes32 questionID) view returns (tuple(uint256 requestTimestamp, uint256 reward, uint256 proposalBond, uint256 liveness, uint256 manualResolutionTimestamp, bool resolved, bool paused, bool reset, bool refund, address rewardToken, address creator, bytes ancillaryData))',
  // Check if initialized
  'function isInitialized(bytes32 questionID) view returns (bool)',
  // Check if flagged
  'function isFlagged(bytes32 questionID) view returns (bool)',
  // Check if ready to resolve
  'function ready(bytes32 questionID) view returns (bool)',
  // Events
  'event QuestionInitialized(bytes32 indexed questionID, uint256 indexed requestTimestamp, address indexed creator, bytes ancillaryData, address rewardToken, uint256 reward, uint256 proposalBond, uint256 liveness)',
  'event QuestionResolved(bytes32 indexed questionID, int256 indexed settledPrice, uint256[] payouts)',
  'event QuestionReset(bytes32 indexed questionID)',
];

export default config;
