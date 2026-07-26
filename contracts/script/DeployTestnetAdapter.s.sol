// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console2} from "forge-std/Script.sol";
import {MockCTF} from "../src/testing/MockCTF.sol";
import {TestnetPolymarketAdapter} from "../src/testing/TestnetPolymarketAdapter.sol";
import {ConvictionMarket} from "../src/ConvictionMarket.sol";

/// @title DeployTestnetAdapter
/// @notice Deploys MockCTF and TestnetPolymarketAdapter for Amoy testnet testing
/// @dev Run with: forge script script/DeployTestnetAdapter.s.sol:DeployTestnetAdapter --rpc-url $POLYGON_AMOY_RPC_URL --broadcast
contract DeployTestnetAdapter is Script {
    // Polygon Amoy testnet addresses
    address constant CONVICTION_MARKET = 0x2Eec6C230420Db93e0843Be603b5EbcB89F261d9;
    address constant TEST_USDC = 0x41E94Eb019C0762f9Bfcf9Fb1E58725BfB0e7582;

    // Sample condition IDs (using real Polymarket format but for mock markets)
    bytes32 constant TEST_CONDITION_1 = 0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef;
    bytes32 constant TEST_CONDITION_2 = 0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890;
    bytes32 constant TEST_CONDITION_3 = 0xfedcba0987654321fedcba0987654321fedcba0987654321fedcba0987654321;

    function run() external {
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);

        console2.log("Deployer:", deployer);
        console2.log("Chain ID:", block.chainid);

        require(block.chainid == 80002, "Must be Polygon Amoy");

        vm.startBroadcast(deployerPrivateKey);

        // 1. Deploy MockCTF
        MockCTF mockCTF = new MockCTF(TEST_USDC);
        console2.log("MockCTF deployed at:", address(mockCTF));

        // 2. Deploy TestnetPolymarketAdapter
        TestnetPolymarketAdapter adapter = new TestnetPolymarketAdapter(
            address(mockCTF),
            TEST_USDC
        );
        console2.log("TestnetPolymarketAdapter deployed at:", address(adapter));

        // 3. Enable adapter on ConvictionMarket
        ConvictionMarket market = ConvictionMarket(CONVICTION_MARKET);
        market.setAdapterEnabled(address(adapter), true);
        console2.log("Adapter enabled on ConvictionMarket");

        // 4. Prepare test conditions (binary YES/NO markets)
        mockCTF.prepareCondition(TEST_CONDITION_1, 2); // Binary market
        mockCTF.prepareCondition(TEST_CONDITION_2, 2); // Binary market
        mockCTF.prepareCondition(TEST_CONDITION_3, 2); // Binary market
        console2.log("Test conditions prepared");

        vm.stopBroadcast();

        // Log deployment summary
        console2.log("\n=== Testnet Adapter Deployment Summary ===");
        console2.log("MockCTF:", address(mockCTF));
        console2.log("TestnetPolymarketAdapter:", address(adapter));
        console2.log("Collateral (TestUSDC):", TEST_USDC);
        console2.log("ConvictionMarket:", CONVICTION_MARKET);
        console2.log("\nTest Condition IDs:");
        console2.log("  Condition 1:", vm.toString(TEST_CONDITION_1));
        console2.log("  Condition 2:", vm.toString(TEST_CONDITION_2));
        console2.log("  Condition 3:", vm.toString(TEST_CONDITION_3));
        console2.log("\nTo create a bounty:");
        console2.log("  1. Approve USDC to ConvictionMarket");
        console2.log("  2. Call createBounty with adapter:", address(adapter));
        console2.log("  3. Use one of the condition IDs above");
    }
}
