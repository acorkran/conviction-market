// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "forge-std/Script.sol";
import "forge-std/console.sol";
import "../src/ConvictionMarket.sol";
import "../src/adapters/TestMarketAdapter.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/// @title TestSwarm
/// @notice Deploy test infrastructure and simulate 100 users interacting with the protocol
/// @dev Run with: forge script script/TestSwarm.s.sol:TestSwarm --rpc-url $POLYGON_AMOY_RPC_URL --broadcast
contract TestSwarm is Script {
    // Deployed contract addresses (Polygon Amoy)
    address constant CONVICTION_MARKET = 0x2Eec6C230420Db93e0843Be603b5EbcB89F261d9;
    address constant TEST_USDC = 0x41E94Eb019C0762f9Bfcf9Fb1E58725BfB0e7582;

    // Will be deployed by this script
    address public testAdapter;

    // Number of test wallets (6 wallets = 3 sponsors + 3 expressors)
    uint256 constant NUM_WALLETS = 6;

    // Amounts
    uint256 constant USDC_PER_WALLET = 30 * 1e6; // 30 USDC each (180 total)
    uint256 constant BOUNTY_AMOUNT = 5 * 1e6; // 5 USDC per bounty
    uint256 constant MIN_STAKE = 5 * 1e6; // 5 USDC min stake
    uint256 constant MATIC_PER_WALLET = 0.1 ether; // 0.1 POL for gas (0.6 total)

    // Mock condition IDs (based on real Polymarket markets)
    bytes32[] public mockConditions;

    // Generated wallets
    uint256[] public walletKeys;
    address[] public walletAddresses;

    function run() external {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerKey);

        console.log("=== Conviction Market Test Swarm ===");
        console.log("Deployer:", deployer);
        console.log("Number of test wallets:", NUM_WALLETS);

        vm.startBroadcast(deployerKey);

        // Step 1: Deploy TestMarketAdapter
        console.log("\n--- Step 1: Deploy TestMarketAdapter ---");
        TestMarketAdapter adapter = new TestMarketAdapter();
        testAdapter = address(adapter);
        console.log("TestMarketAdapter deployed:", testAdapter);

        // Step 2: Enable adapter in ConvictionMarket
        console.log("\n--- Step 2: Enable TestMarketAdapter ---");
        ConvictionMarket market = ConvictionMarket(CONVICTION_MARKET);
        market.setAdapterEnabled(testAdapter, true);
        console.log("Adapter enabled in ConvictionMarket");

        // Step 3: Generate mock condition IDs
        console.log("\n--- Step 3: Generate Mock Conditions ---");
        _generateMockConditions();
        console.log("Generated", mockConditions.length, "mock conditions");

        // Step 4: Generate test wallets
        console.log("\n--- Step 4: Generate Test Wallets ---");
        _generateWallets();
        console.log("Generated", walletAddresses.length, "wallets");

        // Step 5: Fund wallets with USDC and MATIC
        console.log("\n--- Step 5: Fund Wallets with USDC and MATIC ---");
        _fundWallets(deployer);

        vm.stopBroadcast();

        // Step 6-8 run as individual wallet transactions
        console.log("\n--- Step 6: Create Bounties (Sponsors) ---");
        _createBounties(deployerKey);

        console.log("\n--- Step 7: Accept Bounties (Expressors) ---");
        _acceptBounties(deployerKey);

        console.log("\n--- Step 8: Set Positions & Claim ---");
        _setPositionsAndClaim(deployerKey);

        console.log("\n=== Test Swarm Complete ===");
    }

    function _generateMockConditions() internal {
        // Generate 20 mock condition IDs (mimicking real Polymarket markets)
        string[20] memory mockNames = [
            "btc_150k_2025",
            "eth_10k_2025",
            "trump_2028",
            "fed_rate_jan",
            "superbowl_chiefs",
            "ai_agi_2025",
            "spacex_mars",
            "tesla_stock",
            "apple_vr",
            "nvidia_earnings",
            "bitcoin_etf_inflow",
            "dogecoin_1dollar",
            "solana_500",
            "world_cup_winner",
            "oscars_best_film",
            "uk_election",
            "japan_rates",
            "oil_price_100",
            "gold_3000",
            "recession_2025"
        ];

        for (uint256 i = 0; i < 20; i++) {
            mockConditions.push(keccak256(abi.encodePacked(mockNames[i], block.timestamp)));
        }
    }

    function _generateWallets() internal {
        // Derive wallets deterministically from a seed
        bytes32 seed = keccak256(abi.encodePacked("conviction_test_swarm", block.timestamp));

        for (uint256 i = 0; i < NUM_WALLETS; i++) {
            uint256 key = uint256(keccak256(abi.encodePacked(seed, i)));
            // Ensure key is valid (not zero, less than secp256k1 order)
            key = (key % 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364140) + 1;

            walletKeys.push(key);
            walletAddresses.push(vm.addr(key));
        }
    }

    function _fundWallets(address deployer) internal {
        IERC20 usdc = IERC20(TEST_USDC);

        uint256 totalUSDCNeeded = USDC_PER_WALLET * NUM_WALLETS;
        uint256 totalMATICNeeded = MATIC_PER_WALLET * NUM_WALLETS;
        uint256 usdcBalance = usdc.balanceOf(deployer);
        uint256 maticBalance = deployer.balance;

        console.log("Deployer USDC balance:", usdcBalance / 1e6, "USDC");
        console.log("Deployer MATIC balance:", maticBalance / 1e15, "milliMATIC");
        console.log("USDC needed:", totalUSDCNeeded / 1e6, "USDC");
        console.log("MATIC needed:", totalMATICNeeded / 1e15, "milliMATIC");

        require(usdcBalance >= totalUSDCNeeded, "Insufficient USDC balance");
        require(maticBalance >= totalMATICNeeded + 0.1 ether, "Insufficient MATIC balance");

        for (uint256 i = 0; i < NUM_WALLETS; i++) {
            usdc.transfer(walletAddresses[i], USDC_PER_WALLET);
            payable(walletAddresses[i]).transfer(MATIC_PER_WALLET);
        }

        console.log("Funded all wallets with USDC and MATIC");
    }

    function _createBounties(uint256 deployerKey) internal {
        // First half of wallets act as sponsors
        uint256 numSponsors = NUM_WALLETS / 2;
        uint256 bountiesCreated = 0;

        for (uint256 i = 0; i < numSponsors; i++) {
            vm.startBroadcast(walletKeys[i]);

            IERC20 usdc = IERC20(TEST_USDC);
            ConvictionMarket market = ConvictionMarket(CONVICTION_MARKET);

            // Approve USDC
            usdc.approve(CONVICTION_MARKET, USDC_PER_WALLET);

            // Create 2 bounties per sponsor (100 total bounties)
            for (uint256 j = 0; j < 2; j++) {
                bytes32 conditionId = mockConditions[(i * 2 + j) % mockConditions.length];
                uint256 outcome = (i + j) % 2; // Alternate YES/NO
                uint64 expiry = uint64(block.timestamp + 30 days);

                try market.createBounty(
                    testAdapter,
                    conditionId,
                    outcome,
                    BOUNTY_AMOUNT,
                    MIN_STAKE,
                    expiry,
                    ConvictionMarket.BountyType.HOLDING
                ) returns (uint256 bountyId) {
                    bountiesCreated++;
                    if (bountiesCreated % 10 == 0) {
                        console.log("Bounties created:", bountiesCreated);
                    }
                } catch {
                    console.log("Failed to create bounty for wallet", i);
                }
            }

            vm.stopBroadcast();
        }

        console.log("Total bounties created:", bountiesCreated);
    }

    function _acceptBounties(uint256 deployerKey) internal {
        // Second half of wallets act as expressors (accept bounties from sponsors)
        uint256 numSponsors = NUM_WALLETS / 2;
        ConvictionMarket market = ConvictionMarket(CONVICTION_MARKET);
        uint256 bountiesAccepted = 0;

        uint256 nextBountyId = market.nextBountyId();
        uint256 numBounties = numSponsors * 2; // 2 bounties per sponsor
        uint256 startBountyId = nextBountyId > numBounties ? nextBountyId - numBounties : 1;

        for (uint256 i = numSponsors; i < NUM_WALLETS; i++) {
            vm.startBroadcast(walletKeys[i]);

            // Each expressor accepts 2 bounties
            for (uint256 j = 0; j < 2; j++) {
                uint256 bountyId = startBountyId + (i - numSponsors) * 2 + j;

                if (bountyId < nextBountyId) {
                    try market.acceptBounty(bountyId) {
                        bountiesAccepted++;
                        if (bountiesAccepted % 10 == 0) {
                            console.log("Bounties accepted:", bountiesAccepted);
                        }
                    } catch {
                        // Bounty may already be accepted or invalid
                    }
                }
            }

            vm.stopBroadcast();
        }

        console.log("Total bounties accepted:", bountiesAccepted);
    }

    function _setPositionsAndClaim(uint256 deployerKey) internal {
        // As deployer (owner of TestAdapter), set positions for all accepted bounties
        // Then expressors can claim

        vm.startBroadcast(deployerKey);

        TestMarketAdapter adapter = TestMarketAdapter(testAdapter);
        ConvictionMarket market = ConvictionMarket(CONVICTION_MARKET);

        uint256 nextBountyId = market.nextBountyId();
        uint256 positionsSet = 0;

        // Set positions for all bounties
        for (uint256 bountyId = 1; bountyId < nextBountyId; bountyId++) {
            // Struct layout v0.9.1:
            // bountyAmount, minStakeRequired, priorBalance, conditionId, sponsor, desiredOutcome, status, bountyType,
            // adapter, createdAt, expressor, expiresAt, holderAddress, acceptedAt, claimableAfter, umaBonus,
            // requiresUmaStaker, umaBonusClaimed, completedAt
            (
                ,                                            // bountyAmount
                uint256 minStake,                            // minStakeRequired
                ,                                            // priorBalance
                bytes32 conditionId,                         // conditionId
                ,                                            // sponsor
                uint256 outcome,                             // desiredOutcome (uint8 returns as uint256)
                ConvictionMarket.BountyStatus status,        // status
                ,                                            // bountyType
                ,                                            // adapter
                ,                                            // createdAt
                address expressor,                           // expressor
                ,                                            // expiresAt
                address holder,                              // holderAddress
                ,                                            // acceptedAt
                ,                                            // claimableAfter
                ,                                            // umaBonus
                ,                                            // requiresUmaStaker
                ,                                            // umaBonusClaimed
                                                             // completedAt
            ) = market.bounties(bountyId);

            // Only set position for ACCEPTED bounties
            if (status == ConvictionMarket.BountyStatus.ACCEPTED && expressor != address(0)) {
                address posHolder = holder != address(0) ? holder : expressor;
                adapter.setPosition(conditionId, posHolder, outcome, minStake + 1e6);
                positionsSet++;
            }
        }

        console.log("Positions set:", positionsSet);

        vm.stopBroadcast();

        // Note: Claims require market resolution
        console.log("Note: Bounties can be claimed after market resolution");
    }
}

/// @title TestSwarmFund
/// @notice Just fund the test wallets (run separately if needed)
contract TestSwarmFund is Script {
    address constant TEST_USDC = 0x41E94Eb019C0762f9Bfcf9Fb1E58725BfB0e7582;
    uint256 constant NUM_WALLETS = 100;
    uint256 constant USDC_PER_WALLET = 100 * 1e6;

    function run() external {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        bytes32 seed = keccak256(abi.encodePacked("conviction_test_swarm_v1"));

        vm.startBroadcast(deployerKey);

        IERC20 usdc = IERC20(TEST_USDC);

        for (uint256 i = 0; i < NUM_WALLETS; i++) {
            uint256 key = uint256(keccak256(abi.encodePacked(seed, i)));
            key = (key % 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364140) + 1;
            address wallet = vm.addr(key);

            if (usdc.balanceOf(wallet) < USDC_PER_WALLET) {
                usdc.transfer(wallet, USDC_PER_WALLET);
                console.log("Funded wallet", i, wallet);
            }
        }

        vm.stopBroadcast();
    }
}

/// @title TestSwarmClaim
/// @notice Claim bounties after holding period (run separately)
contract TestSwarmClaim is Script {
    address constant CONVICTION_MARKET = 0x2Eec6C230420Db93e0843Be603b5EbcB89F261d9;
    uint256 constant NUM_WALLETS = 100;

    function run() external {
        bytes32 seed = keccak256(abi.encodePacked("conviction_test_swarm_v1"));
        ConvictionMarket market = ConvictionMarket(CONVICTION_MARKET);

        uint256 claimed = 0;

        // Wallets 50-99 are expressors
        for (uint256 i = 50; i < NUM_WALLETS; i++) {
            uint256 key = uint256(keccak256(abi.encodePacked(seed, i)));
            key = (key % 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364140) + 1;

            vm.startBroadcast(key);

            address wallet = vm.addr(key);
            uint256[] memory bountyIds = market.getExpressorBounties(wallet);

            for (uint256 j = 0; j < bountyIds.length; j++) {
                (bool canClaim, ) = market.canClaim(bountyIds[j]);
                if (canClaim) {
                    try market.claimBounty(bountyIds[j]) {
                        claimed++;
                        console.log("Claimed bounty", bountyIds[j]);
                    } catch {}
                }
            }

            vm.stopBroadcast();
        }

        console.log("Total claimed:", claimed);
    }
}
