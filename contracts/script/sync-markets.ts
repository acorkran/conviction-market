/**
 * Polymarket Market Sync Script
 *
 * Syncs real Polymarket markets to testnet MockCTF/PolymarketSimulator contracts.
 *
 * Usage:
 *   # Install dependencies first (run from contracts/script directory):
 *   npm install
 *
 *   # Dry run - show what would be synced:
 *   npx tsx sync-markets.ts --dry-run
 *
 *   # Execute mode - send transactions:
 *   npx tsx sync-markets.ts --execute
 *
 *   # With custom RPC and limit:
 *   npx tsx sync-markets.ts --execute --rpc-url http://localhost:8545 --limit 10
 *
 *   # Filter by minimum volume:
 *   npx tsx sync-markets.ts --execute --min-volume 10000
 *
 * Environment Variables:
 *   PRIVATE_KEY          - Wallet private key for signing transactions
 *   RPC_URL              - JSON-RPC endpoint (default: from --rpc-url or env)
 *   MOCK_CTF_ADDRESS     - MockCTF contract address
 *   SIMULATOR_ADDRESS    - PolymarketSimulator contract address (optional)
 *
 * The script will:
 *   1. Fetch active markets from Polymarket's Gamma API
 *   2. Filter for non-resolved markets with trading activity
 *   3. Extract conditionId, question, outcomes, endDate, image
 *   4. Generate and optionally execute transactions to:
 *      - MockCTF.prepareCondition(conditionId, outcomeCount)
 *      - PolymarketSimulator.addMarket(...) (if contract is configured)
 */

import {
  createPublicClient,
  createWalletClient,
  http,
  parseAbi,
  encodeFunctionData,
  type Address,
  type Hex,
  type PublicClient,
  type WalletClient,
  type Chain,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { polygonAmoy, polygon, localhost } from "viem/chains";

// ============ Types ============

// Gamma API response uses camelCase for most fields
interface PolymarketMarket {
  id: string;
  question: string;
  conditionId: string;  // camelCase in API
  slug: string;
  resolutionSource: string;
  endDate: string;      // ISO date string
  startDate: string;
  liquidity: string;
  volume: string;
  volumeNum: number;    // camelCase
  liquidityNum: number;
  image: string;
  icon: string;
  description: string;
  outcomes: string;     // JSON string like '["Yes", "No"]'
  outcomePrices: string; // JSON string like '["0.5", "0.5"]'
  active: boolean;
  closed: boolean;
  archived: boolean;
  new: boolean;
  featured: boolean;
  restricted: boolean;
  acceptingOrders: boolean;
  enableOrderBook: boolean;
  negRisk: boolean;
  negRiskMarketID: string;
  questionID: string;
  marketMakerAddress: string;
  clobTokenIds: string;  // JSON string of token IDs
  // Optional fields that may not always be present
  groupItemTitle?: string;
  events?: Array<{
    id: string;
    slug: string;
    title: string;
  }>;
}

interface GammaMarketsResponse {
  data?: PolymarketMarket[];
  // Sometimes the API returns markets directly at the root
  [key: string]: unknown;
}

interface MarketData {
  conditionId: Hex;
  question: string;
  outcomes: string[];
  endDate: Date;
  image: string;
  volume: number;
  liquidity: number;
  slug: string;
}

interface SyncConfig {
  dryRun: boolean;
  rpcUrl: string;
  mockCtfAddress: Address;
  simulatorAddress?: Address;
  privateKey?: Hex;
  limit: number;
  minVolume: number;
  chain: Chain;
}

interface TransactionData {
  to: Address;
  data: Hex;
  description: string;
}

// ============ Contract ABIs ============

const MOCK_CTF_ABI = parseAbi([
  "function prepareCondition(bytes32 conditionId, uint256 outcomeSlotCount) external",
  "function batchPrepareConditions(bytes32[] calldata conditionIds, uint256[] calldata outcomeCounts) external",
  "function outcomeSlotCounts(bytes32 conditionId) external view returns (uint256)",
  "function admin() external view returns (address)",
]);

// PolymarketSimulator ABI - for storing market metadata
// This contract may not exist yet, so usage is optional
const POLYMARKET_SIMULATOR_ABI = parseAbi([
  "function addMarket(bytes32 conditionId, string calldata question, string[] calldata outcomes, uint256 endDate, string calldata imageUrl) external",
  "function batchAddMarkets(bytes32[] calldata conditionIds, string[] calldata questions, string[][] calldata outcomes, uint256[] calldata endDates, string[] calldata imageUrls) external",
  "function markets(bytes32 conditionId) external view returns (string question, uint256 endDate, string imageUrl, bool exists)",
]);

// ============ Constants ============

const GAMMA_API_BASE = "https://gamma-api.polymarket.com";
const DEFAULT_LIMIT = 50;
const DEFAULT_MIN_VOLUME = 1000; // $1000 minimum volume

// ============ Gamma API Client ============

async function fetchActiveMarkets(
  limit: number = DEFAULT_LIMIT,
  minVolume: number = DEFAULT_MIN_VOLUME
): Promise<PolymarketMarket[]> {
  const url = new URL(`${GAMMA_API_BASE}/markets`);
  // Don't filter by active=true since some actively traded markets don't have this flag
  url.searchParams.set("closed", "false");
  url.searchParams.set("archived", "false");
  url.searchParams.set("limit", limit.toString());
  url.searchParams.set("order", "volumeNum"); // Sort by volume descending
  url.searchParams.set("ascending", "false");

  console.log(`Fetching markets from: ${url.toString()}`);

  const response = await fetch(url.toString(), {
    headers: {
      Accept: "application/json",
      "User-Agent": "ConvictionMarket-Sync/1.0",
    },
  });

  if (!response.ok) {
    throw new Error(
      `Gamma API error: ${response.status} ${response.statusText}`
    );
  }

  const data = (await response.json()) as GammaMarketsResponse;

  // Handle both array response and object with data property
  let markets: PolymarketMarket[];
  if (Array.isArray(data)) {
    markets = data;
  } else if (Array.isArray(data.data)) {
    markets = data.data;
  } else {
    console.warn("Unexpected API response format:", Object.keys(data));
    markets = [];
  }

  // Filter markets
  const filtered = markets.filter((m) => {
    // Must not be closed or archived
    if (m.closed || m.archived) return false;

    // Must have a valid conditionId (camelCase in API)
    if (!m.conditionId || m.conditionId === "") return false;

    // Must have outcomes
    let outcomes: string[] = [];
    try {
      outcomes = JSON.parse(m.outcomes || "[]");
    } catch {
      return false;
    }
    if (outcomes.length < 2) return false;

    // Filter by minimum volume
    const volume = m.volumeNum || parseFloat(m.volume || "0");
    if (volume < minVolume) return false;

    // Skip already resolved markets (one outcome at ~100%)
    try {
      const prices = JSON.parse(m.outcomePrices || "[]");
      const hasResolved = prices.some((p: string) => parseFloat(p) >= 0.99);
      if (hasResolved) return false;
    } catch {
      // Continue if we can't parse prices
    }

    // End date should be in the future
    const endDate = m.endDate ? new Date(m.endDate) : null;
    if (endDate && endDate < new Date()) return false;

    return true;
  });

  console.log(
    `Found ${markets.length} markets, ${filtered.length} after filtering`
  );

  return filtered;
}

function parseMarketData(market: PolymarketMarket): MarketData {
  // Ensure conditionId is properly formatted as hex
  let conditionId = market.conditionId;
  if (!conditionId.startsWith("0x")) {
    conditionId = `0x${conditionId}`;
  }
  // Pad to 32 bytes if needed
  if (conditionId.length < 66) {
    conditionId = conditionId.slice(0, 2) + conditionId.slice(2).padStart(64, "0");
  }

  // Parse outcomes from JSON string
  let outcomes: string[] = [];
  try {
    outcomes = JSON.parse(market.outcomes || "[]");
  } catch {
    outcomes = ["Yes", "No"]; // Default for binary markets
  }

  const endDate = market.endDate
    ? new Date(market.endDate)
    : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // Default 30 days

  return {
    conditionId: conditionId as Hex,
    question: market.question,
    outcomes,
    endDate,
    image: market.image || "",
    volume: market.volumeNum || parseFloat(market.volume || "0"),
    liquidity: market.liquidityNum || parseFloat(market.liquidity || "0"),
    slug: market.slug,
  };
}

// ============ Transaction Generation ============

function generatePrepareConditionTx(
  mockCtfAddress: Address,
  conditionId: Hex,
  outcomeCount: number
): TransactionData {
  const data = encodeFunctionData({
    abi: MOCK_CTF_ABI,
    functionName: "prepareCondition",
    args: [conditionId, BigInt(outcomeCount)],
  });

  return {
    to: mockCtfAddress,
    data,
    description: `MockCTF.prepareCondition(${conditionId}, ${outcomeCount})`,
  };
}

function generateBatchPrepareConditionsTx(
  mockCtfAddress: Address,
  conditionIds: Hex[],
  outcomeCounts: number[]
): TransactionData {
  const data = encodeFunctionData({
    abi: MOCK_CTF_ABI,
    functionName: "batchPrepareConditions",
    args: [conditionIds, outcomeCounts.map((c) => BigInt(c))],
  });

  return {
    to: mockCtfAddress,
    data,
    description: `MockCTF.batchPrepareConditions([${conditionIds.length} conditions])`,
  };
}

function generateAddMarketTx(
  simulatorAddress: Address,
  market: MarketData
): TransactionData {
  const endTimestamp = Math.floor(market.endDate.getTime() / 1000);

  const data = encodeFunctionData({
    abi: POLYMARKET_SIMULATOR_ABI,
    functionName: "addMarket",
    args: [
      market.conditionId,
      market.question,
      market.outcomes,
      BigInt(endTimestamp),
      market.image,
    ],
  });

  return {
    to: simulatorAddress,
    data,
    description: `PolymarketSimulator.addMarket(${market.conditionId.slice(0, 10)}..., "${market.question.slice(0, 30)}...")`,
  };
}

// ============ Blockchain Interaction ============

async function checkConditionExists(
  client: PublicClient,
  mockCtfAddress: Address,
  conditionId: Hex
): Promise<boolean> {
  try {
    const count = await client.readContract({
      address: mockCtfAddress,
      abi: MOCK_CTF_ABI,
      functionName: "outcomeSlotCounts",
      args: [conditionId],
    });
    return count > 0n;
  } catch {
    return false;
  }
}

async function executeTransaction(
  walletClient: WalletClient,
  publicClient: PublicClient,
  tx: TransactionData
): Promise<Hex> {
  const account = walletClient.account;
  if (!account) {
    throw new Error("No account configured on wallet client");
  }

  console.log(`  Executing: ${tx.description}`);

  const hash = await walletClient.sendTransaction({
    account,
    to: tx.to,
    data: tx.data,
    chain: walletClient.chain,
  });

  console.log(`  Transaction hash: ${hash}`);

  // Wait for confirmation
  const receipt = await publicClient.waitForTransactionReceipt({ hash });

  if (receipt.status === "reverted") {
    throw new Error(`Transaction reverted: ${hash}`);
  }

  console.log(`  Confirmed in block ${receipt.blockNumber}`);

  return hash;
}

// ============ Main Sync Logic ============

async function syncMarkets(config: SyncConfig): Promise<void> {
  console.log("\n=== Polymarket Market Sync ===\n");
  console.log(`Mode: ${config.dryRun ? "DRY RUN" : "EXECUTE"}`);
  console.log(`RPC URL: ${config.rpcUrl}`);
  console.log(`Chain: ${config.chain.name} (${config.chain.id})`);
  console.log(`MockCTF: ${config.mockCtfAddress}`);
  if (config.simulatorAddress) {
    console.log(`Simulator: ${config.simulatorAddress}`);
  }
  console.log(`Limit: ${config.limit} markets`);
  console.log(`Min Volume: $${config.minVolume}`);
  console.log("");

  // Create clients
  const publicClient = createPublicClient({
    chain: config.chain,
    transport: http(config.rpcUrl),
  });

  let walletClient: WalletClient | undefined;
  if (!config.dryRun && config.privateKey) {
    const account = privateKeyToAccount(config.privateKey);
    walletClient = createWalletClient({
      account,
      chain: config.chain,
      transport: http(config.rpcUrl),
    });
    console.log(`Wallet: ${account.address}\n`);
  }

  // Fetch markets from Gamma API
  console.log("Fetching active markets from Polymarket...\n");
  const markets = await fetchActiveMarkets(config.limit, config.minVolume);

  if (markets.length === 0) {
    console.log("No markets found matching criteria.");
    return;
  }

  // Parse and filter markets
  const marketData = markets.map(parseMarketData);

  // Check which conditions already exist on-chain
  console.log("Checking existing conditions on-chain...\n");
  const newMarkets: MarketData[] = [];

  for (const market of marketData) {
    const exists = await checkConditionExists(
      publicClient,
      config.mockCtfAddress,
      market.conditionId
    );
    if (!exists) {
      newMarkets.push(market);
    } else {
      console.log(`  Skipping (exists): ${market.conditionId.slice(0, 18)}...`);
    }
  }

  console.log(`\nNew markets to sync: ${newMarkets.length}\n`);

  if (newMarkets.length === 0) {
    console.log("All markets already synced. Nothing to do.");
    return;
  }

  // Display market details
  console.log("=== Markets to Sync ===\n");
  for (const market of newMarkets) {
    console.log(`Condition: ${market.conditionId}`);
    console.log(`Question: ${market.question}`);
    console.log(`Outcomes: ${market.outcomes.join(" / ")}`);
    console.log(`End Date: ${market.endDate.toISOString()}`);
    console.log(`Volume: $${market.volume.toLocaleString()}`);
    console.log(`Image: ${market.image || "(none)"}`);
    console.log("");
  }

  // Generate transactions
  const transactions: TransactionData[] = [];

  // Option 1: Batch prepare conditions (more gas efficient)
  if (newMarkets.length > 1) {
    const conditionIds = newMarkets.map((m) => m.conditionId);
    const outcomeCounts = newMarkets.map((m) => m.outcomes.length);

    transactions.push(
      generateBatchPrepareConditionsTx(
        config.mockCtfAddress,
        conditionIds,
        outcomeCounts
      )
    );
  } else if (newMarkets.length === 1) {
    transactions.push(
      generatePrepareConditionTx(
        config.mockCtfAddress,
        newMarkets[0].conditionId,
        newMarkets[0].outcomes.length
      )
    );
  }

  // Option 2: Add market metadata to simulator (if configured)
  if (config.simulatorAddress) {
    for (const market of newMarkets) {
      transactions.push(generateAddMarketTx(config.simulatorAddress, market));
    }
  }

  // Display transactions
  console.log("=== Generated Transactions ===\n");
  for (let i = 0; i < transactions.length; i++) {
    const tx = transactions[i];
    console.log(`${i + 1}. ${tx.description}`);
    console.log(`   To: ${tx.to}`);
    console.log(`   Data: ${tx.data.slice(0, 74)}...`);
    console.log("");
  }

  // Execute or show calldata
  if (config.dryRun) {
    console.log("=== Dry Run Complete ===\n");
    console.log("To execute, run with --execute flag.\n");

    // Output raw calldata for manual execution
    console.log("=== Raw Calldata for Manual Execution ===\n");
    for (const tx of transactions) {
      console.log(`// ${tx.description}`);
      console.log(`cast send ${tx.to} ${tx.data} --private-key $PRIVATE_KEY --rpc-url ${config.rpcUrl}\n`);
    }
  } else {
    if (!walletClient) {
      throw new Error(
        "Cannot execute transactions without PRIVATE_KEY environment variable"
      );
    }

    console.log("=== Executing Transactions ===\n");

    for (const tx of transactions) {
      try {
        await executeTransaction(walletClient, publicClient, tx);
      } catch (error) {
        console.error(`  Failed: ${error instanceof Error ? error.message : error}`);
        // Continue with next transaction
      }
    }

    console.log("\n=== Sync Complete ===\n");
  }

  // Generate summary JSON
  const summary = {
    timestamp: new Date().toISOString(),
    mode: config.dryRun ? "dry-run" : "execute",
    chain: config.chain.name,
    marketsFound: markets.length,
    marketsToSync: newMarkets.length,
    transactionsGenerated: transactions.length,
    markets: newMarkets.map((m) => ({
      conditionId: m.conditionId,
      question: m.question,
      outcomes: m.outcomes,
      endDate: m.endDate.toISOString(),
      volume: m.volume,
    })),
  };

  console.log("=== Summary JSON ===\n");
  console.log(JSON.stringify(summary, null, 2));
}

// ============ CLI Argument Parsing ============

function parseArgs(): SyncConfig {
  const args = process.argv.slice(2);

  let dryRun = true;
  let rpcUrl = process.env.RPC_URL || process.env.POLYGON_AMOY_RPC_URL || "http://localhost:8545";
  let mockCtfAddress = process.env.MOCK_CTF_ADDRESS as Address | undefined;
  let simulatorAddress = process.env.SIMULATOR_ADDRESS as Address | undefined;
  let privateKey = process.env.PRIVATE_KEY as Hex | undefined;
  let limit = DEFAULT_LIMIT;
  let minVolume = DEFAULT_MIN_VOLUME;
  let chainId = 80002; // Default to Polygon Amoy

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    switch (arg) {
      case "--dry-run":
        dryRun = true;
        break;
      case "--execute":
        dryRun = false;
        break;
      case "--rpc-url":
        rpcUrl = args[++i];
        break;
      case "--mock-ctf":
        mockCtfAddress = args[++i] as Address;
        break;
      case "--simulator":
        simulatorAddress = args[++i] as Address;
        break;
      case "--private-key":
        privateKey = args[++i] as Hex;
        break;
      case "--limit":
        limit = parseInt(args[++i], 10);
        break;
      case "--min-volume":
        minVolume = parseFloat(args[++i]);
        break;
      case "--chain":
        chainId = parseInt(args[++i], 10);
        break;
      case "--help":
      case "-h":
        printHelp();
        process.exit(0);
      default:
        if (arg.startsWith("-")) {
          console.error(`Unknown option: ${arg}`);
          printHelp();
          process.exit(1);
        }
    }
  }

  // Validate required config
  if (!mockCtfAddress) {
    console.error("Error: MOCK_CTF_ADDRESS environment variable or --mock-ctf argument required");
    process.exit(1);
  }

  if (!dryRun && !privateKey) {
    console.error("Error: PRIVATE_KEY environment variable or --private-key argument required for execute mode");
    process.exit(1);
  }

  // Ensure private key has 0x prefix
  if (privateKey && !privateKey.startsWith("0x")) {
    privateKey = `0x${privateKey}` as Hex;
  }

  // Determine chain
  let chain: Chain;
  switch (chainId) {
    case 137:
      chain = polygon;
      break;
    case 80002:
      chain = polygonAmoy;
      break;
    case 31337:
      chain = localhost;
      break;
    default:
      chain = {
        id: chainId,
        name: `Chain ${chainId}`,
        nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
        rpcUrls: { default: { http: [rpcUrl] } },
      } as Chain;
  }

  return {
    dryRun,
    rpcUrl,
    mockCtfAddress,
    simulatorAddress,
    privateKey,
    limit,
    minVolume,
    chain,
  };
}

function printHelp(): void {
  console.log(`
Polymarket Market Sync Script

Syncs real Polymarket markets to testnet MockCTF/PolymarketSimulator contracts.

USAGE:
    npx tsx sync-markets.ts [OPTIONS]

OPTIONS:
    --dry-run           Show what would be synced without executing (default)
    --execute           Execute transactions to sync markets
    --rpc-url URL       JSON-RPC endpoint URL
    --mock-ctf ADDRESS  MockCTF contract address (required)
    --simulator ADDRESS PolymarketSimulator contract address (optional)
    --private-key KEY   Private key for signing transactions
    --limit N           Maximum number of markets to fetch (default: ${DEFAULT_LIMIT})
    --min-volume N      Minimum volume in USD (default: ${DEFAULT_MIN_VOLUME})
    --chain ID          Chain ID (137=Polygon, 80002=Amoy, 31337=localhost)
    -h, --help          Show this help message

ENVIRONMENT VARIABLES:
    PRIVATE_KEY         Wallet private key for signing transactions
    RPC_URL             JSON-RPC endpoint URL
    POLYGON_AMOY_RPC_URL  Alternative RPC URL env var
    MOCK_CTF_ADDRESS    MockCTF contract address
    SIMULATOR_ADDRESS   PolymarketSimulator contract address

EXAMPLES:
    # Dry run with Amoy testnet
    MOCK_CTF_ADDRESS=0x... npx tsx sync-markets.ts --dry-run

    # Execute sync on Amoy
    MOCK_CTF_ADDRESS=0x... PRIVATE_KEY=0x... npx tsx sync-markets.ts --execute

    # Custom RPC and higher volume threshold
    npx tsx sync-markets.ts --mock-ctf 0x... --rpc-url http://localhost:8545 --min-volume 50000 --execute
`);
}

// ============ Entry Point ============

async function main(): Promise<void> {
  try {
    const config = parseArgs();
    await syncMarkets(config);
  } catch (error) {
    console.error("\nError:", error instanceof Error ? error.message : error);
    process.exit(1);
  }
}

main();
