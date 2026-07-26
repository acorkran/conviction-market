// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {Script, console2} from "forge-std/Script.sol";
import {ConvictionMarket} from "../src/ConvictionMarket.sol";
import {MockCTF} from "../src/testing/MockCTF.sol";
import {PolymarketSimulator} from "../src/testing/PolymarketSimulator.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/// @title IMockERC20
/// @notice Interface for test USDC minting
interface IMockERC20 is IERC20 {
    function mint(address to, uint256 amount) external;
}

/// @title SeedTestnet
/// @notice Seed testnet with sample markets and bounties
/// @dev Run after DeployTestnetSimulator
/// @dev Update the contract addresses below after deployment
contract SeedTestnet is Script {
    // ============ UPDATE THESE ADDRESSES AFTER DEPLOYMENT ============
    // These should match the output from DeployTestnetSimulator

    address constant TEST_USDC = address(0); // UPDATE ME
    address constant MOCK_CTF = address(0); // UPDATE ME
    address constant POLYMARKET_SIMULATOR = address(0); // UPDATE ME
    address constant TESTNET_ADAPTER = address(0); // UPDATE ME
    address constant CONVICTION_MARKET = address(0); // UPDATE ME

    // ============ Sample Market Data ============

    // Real Polymarket condition IDs (from mainnet - for reference/testing)
    bytes32 constant CONDITION_TRUMP_2024 = 0xEB8DAA8385C373D32C2F8E7219EAD79EA0836F973FC3FAA4B62731330A9D2F5D;
    bytes32 constant CONDITION_BTC_100K = 0x9D3E4BBAAF5432BBBB2F151498DF84148FBA9BEE0CBB5678F231F704F2A08BD4;
    bytes32 constant CONDITION_ETH_10K = 0x9915bea232fa12b20058f9cea1187ea51366352bf833393676cd0db557a58249;

    // Generated condition IDs for testnet markets
    bytes32 constant CONDITION_AI_MARKET = keccak256("Will AI reach AGI by 2030?");
    bytes32 constant CONDITION_CRYPTO_MARKET = keccak256("Will Bitcoin hit $200k in 2025?");
    bytes32 constant CONDITION_SPORTS_MARKET = keccak256("Will Lakers win NBA Championship 2025?");
    bytes32 constant CONDITION_POLITICS_MARKET = keccak256("Will there be a US government shutdown in 2025?");
    bytes32 constant CONDITION_TECH_MARKET = keccak256("Will Apple release AR glasses in 2025?");
    bytes32 constant CONDITION_SCIENCE_MARKET = keccak256("Will fusion power achieve net positive energy in 2025?");
    bytes32 constant CONDITION_FINANCE_MARKET = keccak256("Will the Fed cut rates 4+ times in 2025?");
    bytes32 constant CONDITION_ENTERTAINMENT_MARKET = keccak256("Will Taylor Swift announce retirement in 2025?");

    function run() external {
        // Verify addresses are set
        require(TEST_USDC != address(0), "Set TEST_USDC address");
        require(MOCK_CTF != address(0), "Set MOCK_CTF address");
        require(POLYMARKET_SIMULATOR != address(0), "Set POLYMARKET_SIMULATOR address");
        require(TESTNET_ADAPTER != address(0), "Set TESTNET_ADAPTER address");
        require(CONVICTION_MARKET != address(0), "Set CONVICTION_MARKET address");

        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);

        console2.log("=== Seeding Testnet ===");
        console2.log("Deployer:", deployer);

        IMockERC20 usdc = IMockERC20(TEST_USDC);
        MockCTF mockCTF = MockCTF(MOCK_CTF);
        PolymarketSimulator simulator = PolymarketSimulator(POLYMARKET_SIMULATOR);
        ConvictionMarket market = ConvictionMarket(CONVICTION_MARKET);

        vm.startBroadcast(deployerPrivateKey);

        // ============ 1. Prepare Sample Conditions in MockCTF ============
        console2.log("\n--- Preparing Conditions in MockCTF ---");
        _prepareConditions(mockCTF);

        // ============ 2. Add Markets to PolymarketSimulator ============
        console2.log("\n--- Adding Markets to Simulator ---");
        _addMarketsToSimulator(simulator);

        // ============ 3. Mint Test USDC to Deployer ============
        console2.log("\n--- Minting Test USDC ---");
        uint256 mintAmount = 100_000e6; // 100k USDC
        usdc.mint(deployer, mintAmount);
        console2.log("Minted", mintAmount / 1e6, "test USDC to deployer");

        // ============ 4. Approve USDC for Market ============
        usdc.approve(CONVICTION_MARKET, type(uint256).max);
        console2.log("Approved ConvictionMarket for USDC spending");

        // ============ 5. Create Sample Bounty ============
        console2.log("\n--- Creating Sample Bounty ---");
        _createSampleBounty(market);

        vm.stopBroadcast();

        _printSeedSummary(deployer);
    }

    function _prepareConditions(MockCTF mockCTF) internal {
        // Real Polymarket condition IDs (2 outcomes = binary YES/NO)
        mockCTF.prepareCondition(CONDITION_TRUMP_2024, 2);
        console2.log("Prepared condition: Trump 2024");

        mockCTF.prepareCondition(CONDITION_BTC_100K, 2);
        console2.log("Prepared condition: BTC 100K");

        mockCTF.prepareCondition(CONDITION_ETH_10K, 2);
        console2.log("Prepared condition: ETH 10K");

        // Testnet-specific conditions
        mockCTF.prepareCondition(CONDITION_AI_MARKET, 2);
        console2.log("Prepared condition: AI AGI");

        mockCTF.prepareCondition(CONDITION_CRYPTO_MARKET, 2);
        console2.log("Prepared condition: BTC 200K");

        mockCTF.prepareCondition(CONDITION_SPORTS_MARKET, 2);
        console2.log("Prepared condition: Lakers NBA");

        mockCTF.prepareCondition(CONDITION_POLITICS_MARKET, 2);
        console2.log("Prepared condition: Gov Shutdown");

        mockCTF.prepareCondition(CONDITION_TECH_MARKET, 2);
        console2.log("Prepared condition: Apple AR");

        mockCTF.prepareCondition(CONDITION_SCIENCE_MARKET, 2);
        console2.log("Prepared condition: Fusion Power");

        mockCTF.prepareCondition(CONDITION_FINANCE_MARKET, 2);
        console2.log("Prepared condition: Fed Rate Cuts");
    }

    function _addMarketsToSimulator(PolymarketSimulator simulator) internal {
        string[] memory binaryOutcomes = new string[](2);
        binaryOutcomes[0] = "Yes";
        binaryOutcomes[1] = "No";

        uint256 endTime = block.timestamp + 365 days;

        // Add markets with metadata
        simulator.addMarket(
            CONDITION_TRUMP_2024,
            "Will Donald Trump win the 2024 US Presidential Election?",
            binaryOutcomes,
            endTime,
            "https://polymarket.com/elections"
        );
        console2.log("Added market: Trump 2024");

        simulator.addMarket(
            CONDITION_BTC_100K,
            "Will Bitcoin reach $100,000 by end of 2024?",
            binaryOutcomes,
            endTime,
            "https://polymarket.com/crypto"
        );
        console2.log("Added market: BTC 100K");

        simulator.addMarket(
            CONDITION_AI_MARKET,
            "Will AI achieve AGI (Artificial General Intelligence) by 2030?",
            binaryOutcomes,
            block.timestamp + 5 * 365 days,
            "https://polymarket.com/tech"
        );
        console2.log("Added market: AI AGI");

        simulator.addMarket(
            CONDITION_CRYPTO_MARKET,
            "Will Bitcoin reach $200,000 in 2025?",
            binaryOutcomes,
            block.timestamp + 365 days,
            "https://polymarket.com/crypto"
        );
        console2.log("Added market: BTC 200K");

        simulator.addMarket(
            CONDITION_SPORTS_MARKET,
            "Will the Los Angeles Lakers win the 2025 NBA Championship?",
            binaryOutcomes,
            block.timestamp + 180 days,
            "https://polymarket.com/sports"
        );
        console2.log("Added market: Lakers NBA");

        simulator.addMarket(
            CONDITION_POLITICS_MARKET,
            "Will there be a US federal government shutdown in 2025?",
            binaryOutcomes,
            block.timestamp + 365 days,
            "https://polymarket.com/politics"
        );
        console2.log("Added market: Gov Shutdown");

        simulator.addMarket(
            CONDITION_TECH_MARKET,
            "Will Apple release consumer AR glasses in 2025?",
            binaryOutcomes,
            block.timestamp + 365 days,
            "https://polymarket.com/tech"
        );
        console2.log("Added market: Apple AR");

        simulator.addMarket(
            CONDITION_SCIENCE_MARKET,
            "Will fusion power achieve net positive energy output in 2025?",
            binaryOutcomes,
            block.timestamp + 365 days,
            "https://polymarket.com/science"
        );
        console2.log("Added market: Fusion Power");

        simulator.addMarket(
            CONDITION_FINANCE_MARKET,
            "Will the Federal Reserve cut interest rates 4 or more times in 2025?",
            binaryOutcomes,
            block.timestamp + 365 days,
            "https://polymarket.com/economics"
        );
        console2.log("Added market: Fed Rate Cuts");
    }

    function _createSampleBounty(ConvictionMarket market) internal {
        // Create a sample bounty for BTC 200K market
        uint256 bountyId = market.createBounty(
            TESTNET_ADAPTER,
            CONDITION_CRYPTO_MARKET,
            0, // YES outcome
            50e6, // 50 USDC bounty
            100e6, // Require 100 USDC position
            uint64(block.timestamp + 7 days), // 7 day expiry
            ConvictionMarket.BountyType.NEW_POSITION
        );
        console2.log("Created sample bounty ID:", bountyId);
        console2.log("  Market: Bitcoin $200K in 2025");
        console2.log("  Outcome: YES");
        console2.log("  Bounty: 50 USDC");
        console2.log("  Min Stake: 100 USDC");
    }

    function _printSeedSummary(address deployer) internal view {
        console2.log("\n");
        console2.log("========================================");
        console2.log("       TESTNET SEEDING COMPLETE         ");
        console2.log("========================================");
        console2.log("");
        console2.log("Markets created: 9");
        console2.log("Sample bounty created: 1");
        console2.log("Test USDC minted: 100,000");
        console2.log("");
        console2.log("--- Market Condition IDs ---");
        console2.log("Trump 2024:    ", vm.toString(CONDITION_TRUMP_2024));
        console2.log("BTC 100K:      ", vm.toString(CONDITION_BTC_100K));
        console2.log("AI AGI:        ", vm.toString(CONDITION_AI_MARKET));
        console2.log("BTC 200K:      ", vm.toString(CONDITION_CRYPTO_MARKET));
        console2.log("Lakers NBA:    ", vm.toString(CONDITION_SPORTS_MARKET));
        console2.log("Gov Shutdown:  ", vm.toString(CONDITION_POLITICS_MARKET));
        console2.log("Apple AR:      ", vm.toString(CONDITION_TECH_MARKET));
        console2.log("Fusion Power:  ", vm.toString(CONDITION_SCIENCE_MARKET));
        console2.log("Fed Cuts:      ", vm.toString(CONDITION_FINANCE_MARKET));
        console2.log("");
        console2.log("--- Next Steps ---");
        console2.log("1. Get test positions:");
        console2.log("   mockCTF.mintPosition(conditionId, outcomeIndex, amount)");
        console2.log("");
        console2.log("2. Accept the sample bounty:");
        console2.log("   market.acceptBounty(1)");
        console2.log("");
        console2.log("3. Create more bounties as needed");
        console2.log("========================================");
    }
}

/// @title SeedTestnetQuick
/// @notice Quick seed with hardcoded addresses for convenience
/// @dev Update addresses after running DeployTestnetSimulator
contract SeedTestnetQuick is Script {
    // ============ QUICK DEPLOY ADDRESSES - UPDATE AFTER DEPLOYMENT ============
    // Copy these from DeployTestnetSimulator output

    // Example addresses (replace with actual deployment):
    address testUSDC;
    address mockCTF;
    address simulator;
    address adapter;
    address market;

    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);

        // Try to read addresses from environment or use defaults
        testUSDC = vm.envOr("TEST_USDC", address(0));
        mockCTF = vm.envOr("MOCK_CTF", address(0));
        simulator = vm.envOr("POLYMARKET_SIMULATOR", address(0));
        adapter = vm.envOr("TESTNET_ADAPTER", address(0));
        market = vm.envOr("CONVICTION_MARKET", address(0));

        require(testUSDC != address(0), "Set TEST_USDC env var");
        require(mockCTF != address(0), "Set MOCK_CTF env var");
        require(simulator != address(0), "Set POLYMARKET_SIMULATOR env var");
        require(adapter != address(0), "Set TESTNET_ADAPTER env var");
        require(market != address(0), "Set CONVICTION_MARKET env var");

        console2.log("=== Quick Seed ===");
        console2.log("Using addresses from environment variables");

        vm.startBroadcast(deployerPrivateKey);

        // Prepare a few key conditions
        bytes32[] memory conditions = new bytes32[](5);
        conditions[0] = keccak256("BTC $200K 2025");
        conditions[1] = keccak256("ETH $15K 2025");
        conditions[2] = keccak256("SOL $500 2025");
        conditions[3] = keccak256("AI Winter 2026");
        conditions[4] = keccak256("Fed Pivot 2025");

        MockCTF ctf = MockCTF(mockCTF);
        for (uint256 i = 0; i < conditions.length; i++) {
            ctf.prepareCondition(conditions[i], 2);
        }

        // Mint test USDC
        IMockERC20(testUSDC).mint(deployer, 100_000e6);

        // Approve market
        IERC20(testUSDC).approve(market, type(uint256).max);

        // Create a bounty on first condition
        ConvictionMarket(market).createBounty(
            adapter,
            conditions[0],
            0, // YES
            25e6, // 25 USDC
            50e6, // 50 USDC min stake
            uint64(block.timestamp + 7 days),
            ConvictionMarket.BountyType.NEW_POSITION
        );

        vm.stopBroadcast();

        console2.log("Quick seed complete!");
        console2.log("5 conditions prepared");
        console2.log("100,000 test USDC minted");
        console2.log("1 sample bounty created");
    }
}

/// @title MintTestPosition
/// @notice Helper script to mint test positions for a user
/// @dev Useful for testing bounty acceptance flow
contract MintTestPosition is Script {
    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);

        address mockCTF = vm.envAddress("MOCK_CTF");
        bytes32 conditionId = vm.envBytes32("CONDITION_ID");
        uint256 outcomeIndex = vm.envUint("OUTCOME_INDEX");
        uint256 amount = vm.envUint("AMOUNT");

        console2.log("=== Minting Test Position ===");
        console2.log("User:", deployer);
        console2.log("Condition:", vm.toString(conditionId));
        console2.log("Outcome:", outcomeIndex);
        console2.log("Amount:", amount);

        vm.startBroadcast(deployerPrivateKey);

        MockCTF(mockCTF).mintPosition(conditionId, outcomeIndex, amount);

        vm.stopBroadcast();

        console2.log("Position minted successfully!");
    }
}
