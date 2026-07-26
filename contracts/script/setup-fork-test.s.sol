// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {Script, console2} from "forge-std/Script.sol";
import {StdCheats} from "forge-std/StdCheats.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {ConvictionMarket} from "../src/ConvictionMarket.sol";
import {ConvictionPool} from "../src/ConvictionPool.sol";
import {PolymarketAdapter} from "../src/adapters/PolymarketAdapter.sol";

/// @title IConditionalTokens
/// @notice Minimal interface for Polymarket CTF
interface IConditionalTokens {
    function balanceOf(address owner, uint256 id) external view returns (uint256);
    function getOutcomeSlotCount(bytes32 conditionId) external view returns (uint256);
    function getCollectionId(bytes32 parentCollectionId, bytes32 conditionId, uint256 indexSet) external view returns (bytes32);
    function getPositionId(address collateralToken, bytes32 collectionId) external view returns (uint256);
    function payoutDenominator(bytes32 conditionId) external view returns (uint256);
}

/// @title SetupForkTest
/// @notice Setup script to prepare fork for testing
/// @dev Impersonates whales and real position holders to set up test scenarios
///
/// Usage:
///   # After deploying contracts with deploy-to-fork.s.sol
///   forge script script/setup-fork-test.s.sol:SetupForkTest \
///     --rpc-url http://localhost:8545 \
///     --broadcast \
///     -vvv
contract SetupForkTest is Script, StdCheats {
    // ============ Real Polygon Mainnet Addresses ============

    /// @notice USDC.e on Polygon
    address constant USDC = 0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174;

    /// @notice Polymarket CTF
    address constant CTF = 0x4D97DCd97eC945f40cF65F87097ACe5EA0476045;

    // ============ Known USDC Whales on Polygon ============
    // These addresses have large USDC balances we can impersonate

    /// @notice Aave V3 Pool (holds massive USDC)
    address constant USDC_WHALE_AAVE = 0x794a61358D6845594F94dc1DB02A252b5b4814aD;

    /// @notice QuickSwap USDC-USDT pool
    address constant USDC_WHALE_QUICKSWAP = 0x2cF7252e74036d1Da831d11089D326296e64a728;

    /// @notice Binance hot wallet (often has USDC)
    address constant USDC_WHALE_BINANCE = 0xe7804c37c13166fF0b37F5aE0BB07A3aEbb6e245;

    // ============ Known Polymarket Position Holders ============
    // These addresses have real CTF positions

    /// @notice Active trader with positions
    address constant HOLDER_1 = 0x6031B6eed1C97e853c6e0F03Ad3ce3529351F96d;

    /// @notice Another active trader
    address constant HOLDER_2 = 0x7D8a547ecAe47A031eA46Fff45876e400c28217a;

    /// @notice Another position holder
    address constant HOLDER_3 = 0xca85f4b9e472B542e1DF039594eeAebb6d466bF2;

    // ============ Real Condition IDs ============

    /// @notice Example active condition
    bytes32 constant CONDITION_1 = 0xEB8DAA8385C373D32C2F8E7219EAD79EA0836F973FC3FAA4B62731330A9D2F5D;

    /// @notice Another condition
    bytes32 constant CONDITION_2 = 0x9D3E4BBAAF5432BBBB2F151498DF84148FBA9BEE0CBB5678F231F704F2A08BD4;

    // ============ Test Account Addresses (Anvil defaults) ============

    address constant TEST_ACCOUNT_0 = 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266;
    address constant TEST_ACCOUNT_1 = 0x70997970C51812dc3A010C7d01b50e0d17dc79C8;
    address constant TEST_ACCOUNT_2 = 0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC;
    address constant TEST_ACCOUNT_3 = 0x90F79bf6EB2c4f870365E785982E1f101E93b906;
    address constant TEST_ACCOUNT_4 = 0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65;

    // ============ State ============

    IERC20 usdc;
    IConditionalTokens ctf;

    function run() external {
        usdc = IERC20(USDC);
        ctf = IConditionalTokens(CTF);

        console2.log("=== Setting Up Fork Test Environment ===");
        console2.log("");

        // Step 1: Find a whale with USDC and transfer to test accounts
        _fundTestAccountsWithUSDC();

        // Step 2: Examine real position holders
        _examinePositionHolders();

        // Step 3: Create test scenarios
        _setupTestScenarios();

        console2.log("");
        console2.log("=== Setup Complete ===");
    }

    /// @notice Fund test accounts with USDC from whale
    function _fundTestAccountsWithUSDC() internal {
        console2.log("Step 1: Funding test accounts with USDC...");

        // Try different whales until we find one with sufficient balance
        address[] memory whales = new address[](3);
        whales[0] = USDC_WHALE_AAVE;
        whales[1] = USDC_WHALE_QUICKSWAP;
        whales[2] = USDC_WHALE_BINANCE;

        address selectedWhale;
        uint256 whaleBalance;

        for (uint256 i = 0; i < whales.length; i++) {
            uint256 bal = usdc.balanceOf(whales[i]);
            console2.log("  Whale balance:", bal / 1e6, "USDC");
            if (bal >= 100_000e6) {
                selectedWhale = whales[i];
                whaleBalance = bal;
                break;
            }
        }

        if (selectedWhale == address(0)) {
            console2.log("  WARNING: No whale with sufficient balance found");
            console2.log("  Using deal() to mint USDC directly");
            _dealUSDCToTestAccounts();
            return;
        }

        console2.log("  Using whale:", selectedWhale);
        console2.log("  Whale balance:", whaleBalance / 1e6, "USDC");

        // Impersonate whale and transfer USDC
        vm.startPrank(selectedWhale);

        address[] memory testAccounts = new address[](5);
        testAccounts[0] = TEST_ACCOUNT_0;
        testAccounts[1] = TEST_ACCOUNT_1;
        testAccounts[2] = TEST_ACCOUNT_2;
        testAccounts[3] = TEST_ACCOUNT_3;
        testAccounts[4] = TEST_ACCOUNT_4;

        uint256 amountPerAccount = 10_000e6; // 10,000 USDC each

        for (uint256 i = 0; i < testAccounts.length; i++) {
            usdc.transfer(testAccounts[i], amountPerAccount);
            console2.log("  Transferred", amountPerAccount / 1e6, "USDC to account", i);
        }

        vm.stopPrank();

        console2.log("  Test accounts funded!");
        console2.log("");
    }

    /// @notice Alternative: deal USDC directly if no whale found
    function _dealUSDCToTestAccounts() internal {
        address[] memory testAccounts = new address[](5);
        testAccounts[0] = TEST_ACCOUNT_0;
        testAccounts[1] = TEST_ACCOUNT_1;
        testAccounts[2] = TEST_ACCOUNT_2;
        testAccounts[3] = TEST_ACCOUNT_3;
        testAccounts[4] = TEST_ACCOUNT_4;

        uint256 amountPerAccount = 10_000e6;

        for (uint256 i = 0; i < testAccounts.length; i++) {
            deal(USDC, testAccounts[i], amountPerAccount);
            console2.log("  Dealt", amountPerAccount / 1e6, "USDC to account", i);
        }
    }

    /// @notice Examine real position holders and their balances
    function _examinePositionHolders() internal {
        console2.log("Step 2: Examining real Polymarket position holders...");

        address[] memory holders = new address[](3);
        holders[0] = HOLDER_1;
        holders[1] = HOLDER_2;
        holders[2] = HOLDER_3;

        bytes32[] memory conditions = new bytes32[](2);
        conditions[0] = CONDITION_1;
        conditions[1] = CONDITION_2;

        for (uint256 h = 0; h < holders.length; h++) {
            console2.log("");
            console2.log("  Holder address:", holders[h]);

            for (uint256 c = 0; c < conditions.length; c++) {
                // Check if condition exists
                try ctf.getOutcomeSlotCount(conditions[c]) returns (uint256 outcomeCount) {
                    if (outcomeCount > 0) {
                        console2.log("    Condition outcomes:", outcomeCount);

                        // Check balance for each outcome
                        for (uint256 outcome = 0; outcome < outcomeCount; outcome++) {
                            uint256 positionId = _getPositionId(conditions[c], outcome);
                            uint256 balance = ctf.balanceOf(holders[h], positionId);
                            if (balance > 0) {
                                console2.log("      Outcome balance (tokens):", balance / 1e6);
                            }
                        }
                    }
                } catch {
                    console2.log("    Condition not found");
                }
            }
        }
        console2.log("");
    }

    /// @notice Set up test scenarios using real data
    function _setupTestScenarios() internal {
        console2.log("Step 3: Setting up test scenarios...");

        // Read deployed addresses from env file if available
        // For now, we'll just print instructions

        console2.log("");
        console2.log("  Test Scenario 1: Create bounty for real market");
        console2.log("  ------------------------------------------------");
        console2.log("  1. Use TEST_ACCOUNT_0 as sponsor");
        console2.log("  2. Create bounty for CONDITION_1, outcome 0 (YES)");
        console2.log("  3. Have HOLDER_1 (real position holder) accept if they have position");
        console2.log("");

        console2.log("  Test Scenario 2: Impersonate position holder");
        console2.log("  ------------------------------------------------");
        console2.log("  1. Use TEST_ACCOUNT_0 as sponsor to create bounty");
        console2.log("  2. Impersonate HOLDER_1 to accept bounty");
        console2.log("  3. Verify their real position satisfies requirements");
        console2.log("  4. Warp time and claim bounty");
        console2.log("");

        console2.log("  Test Scenario 3: ConvictionPool with tiered payouts");
        console2.log("  ------------------------------------------------");
        console2.log("  1. Create pool targeting real market");
        console2.log("  2. Have multiple test accounts join at different times");
        console2.log("  3. Simulate market resolution");
        console2.log("  4. Verify tier-based payouts");
        console2.log("");

        // Demonstrate impersonation
        console2.log("  Demonstrating impersonation of HOLDER_1...");

        uint256 holder1UsdcBefore = usdc.balanceOf(HOLDER_1);
        console2.log("  HOLDER_1 USDC balance:", holder1UsdcBefore / 1e6);

        // Deal some USDC to holder for testing
        deal(USDC, HOLDER_1, holder1UsdcBefore + 1000e6);

        uint256 holder1UsdcAfter = usdc.balanceOf(HOLDER_1);
        console2.log("  HOLDER_1 USDC after deal:", holder1UsdcAfter / 1e6);

        console2.log("");
        console2.log("  Setup complete! Ready for interactive testing.");
    }

    /// @notice Helper to calculate position ID
    function _getPositionId(bytes32 conditionId, uint256 outcomeIndex) internal view returns (uint256) {
        uint256 indexSet = 1 << outcomeIndex;
        bytes32 collectionId = ctf.getCollectionId(bytes32(0), conditionId, indexSet);
        return ctf.getPositionId(USDC, collectionId);
    }
}

/// @title CreateTestBounty
/// @notice Create a test bounty on the fork using real market data
/// @dev Usage: MARKET_ADDRESS=0x... forge script script/setup-fork-test.s.sol:CreateTestBounty --rpc-url http://localhost:8545 --broadcast
contract CreateTestBounty is Script {
    address constant USDC = 0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174;
    bytes32 constant CONDITION_1 = 0xEB8DAA8385C373D32C2F8E7219EAD79EA0836F973FC3FAA4B62731330A9D2F5D;

    uint256 constant ANVIL_PRIVATE_KEY_0 = 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80;

    function run() external {
        address marketAddress = vm.envAddress("MARKET_ADDRESS");
        address adapterAddress = vm.envAddress("ADAPTER_ADDRESS");

        uint256 deployerKey = vm.envOr("PRIVATE_KEY", ANVIL_PRIVATE_KEY_0);
        address sponsor = vm.addr(deployerKey);

        console2.log("Creating test bounty...");
        console2.log("  Market:", marketAddress);
        console2.log("  Adapter:", adapterAddress);
        console2.log("  Sponsor:", sponsor);

        vm.startBroadcast(deployerKey);

        // Approve USDC
        IERC20(USDC).approve(marketAddress, 100e6);

        // Create bounty
        ConvictionMarket market = ConvictionMarket(marketAddress);
        uint256 bountyId = market.createBounty(
            adapterAddress,
            CONDITION_1,
            0, // YES outcome
            100e6, // 100 USDC bounty
            50e6, // 50 USDC min stake
            uint64(block.timestamp + 7 days),
            ConvictionMarket.BountyType.HOLDING
        );

        vm.stopBroadcast();

        console2.log("  Bounty created! ID:", bountyId);
    }
}

/// @title ImpersonateAndAccept
/// @notice Impersonate a real position holder and accept a bounty
/// @dev Usage: MARKET_ADDRESS=0x... BOUNTY_ID=1 forge script script/setup-fork-test.s.sol:ImpersonateAndAccept --rpc-url http://localhost:8545 --broadcast
contract ImpersonateAndAccept is Script {
    address constant HOLDER_1 = 0x6031B6eed1C97e853c6e0F03Ad3ce3529351F96d;

    function run() external {
        address marketAddress = vm.envAddress("MARKET_ADDRESS");
        uint256 bountyId = vm.envUint("BOUNTY_ID");

        console2.log("Impersonating HOLDER_1 to accept bounty...");
        console2.log("  Holder:", HOLDER_1);
        console2.log("  Market:", marketAddress);
        console2.log("  Bounty ID:", bountyId);

        vm.startPrank(HOLDER_1);

        ConvictionMarket market = ConvictionMarket(marketAddress);
        market.acceptBounty(bountyId);

        vm.stopPrank();

        console2.log("  Bounty accepted!");
    }
}

/// @title WarpAndClaim
/// @notice Warp time forward and claim a bounty
/// @dev Usage: MARKET_ADDRESS=0x... BOUNTY_ID=1 forge script script/setup-fork-test.s.sol:WarpAndClaim --rpc-url http://localhost:8545 --broadcast
contract WarpAndClaim is Script {
    address constant HOLDER_1 = 0x6031B6eed1C97e853c6e0F03Ad3ce3529351F96d;

    function run() external {
        address marketAddress = vm.envAddress("MARKET_ADDRESS");
        uint256 bountyId = vm.envUint("BOUNTY_ID");

        console2.log("Warping time and claiming bounty...");

        ConvictionMarket market = ConvictionMarket(marketAddress);
        ConvictionMarket.Bounty memory bounty = market.getBounty(bountyId);

        console2.log("  Current time:", block.timestamp);
        console2.log("  Claimable after:", bounty.claimableAfter);

        // Warp time past holding period
        uint256 newTime = bounty.claimableAfter + 1;
        vm.warp(newTime);
        console2.log("  Warped to:", newTime);

        // Claim as the expressor
        vm.startPrank(bounty.expressor);
        market.claimBounty(bountyId);
        vm.stopPrank();

        console2.log("  Bounty claimed!");
    }
}
