// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "forge-std/Script.sol";
import "forge-std/console.sol";
import "../src/ConvictionMarket.sol";
import "../src/adapters/TestMarketAdapter.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/// @title SimpleE2E
/// @notice Simple end-to-end test: deploy adapter, create bounty, verify lifecycle
/// @dev Run with: forge script script/SimpleE2E.s.sol:SimpleE2E --rpc-url $POLYGON_AMOY_RPC_URL --broadcast
contract SimpleE2E is Script {
    // Deployed contract addresses (Polygon Amoy)
    address constant CONVICTION_MARKET = 0x2Eec6C230420Db93e0843Be603b5EbcB89F261d9;
    address constant TEST_USDC = 0x41E94Eb019C0762f9Bfcf9Fb1E58725BfB0e7582;

    function run() external {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerKey);

        console.log("=== Simple E2E Test ===");
        console.log("Deployer:", deployer);

        vm.startBroadcast(deployerKey);

        // Check USDC balance
        IERC20 usdc = IERC20(TEST_USDC);
        uint256 balance = usdc.balanceOf(deployer);
        console.log("USDC balance:", balance / 1e6, "USDC");
        require(balance >= 50e6, "Need at least 50 USDC");

        // Step 1: Deploy TestMarketAdapter if needed
        console.log("\n--- Step 1: Deploy TestMarketAdapter ---");
        TestMarketAdapter adapter = new TestMarketAdapter();
        console.log("TestMarketAdapter deployed:", address(adapter));

        // Step 2: Enable adapter
        console.log("\n--- Step 2: Enable adapter ---");
        ConvictionMarket market = ConvictionMarket(CONVICTION_MARKET);
        market.setAdapterEnabled(address(adapter), true);
        console.log("Adapter enabled");

        // Step 3: Create a bounty (deployer as sponsor)
        console.log("\n--- Step 3: Create bounty ---");
        bytes32 conditionId = keccak256(abi.encodePacked("test_market_btc_150k", block.timestamp));

        usdc.approve(CONVICTION_MARKET, 20e6);

        uint256 bountyId = market.createBounty(
            address(adapter),
            conditionId,
            0, // YES outcome
            10e6, // 10 USDC bounty
            5e6, // 5 USDC min stake
            uint64(block.timestamp + 7 days),
            ConvictionMarket.BountyType.HOLDING
        );
        console.log("Bounty created, ID:", bountyId);

        // Step 4: Accept bounty (deployer as expressor too - for testing)
        console.log("\n--- Step 4: Accept bounty ---");
        market.acceptBounty(bountyId);
        console.log("Bounty accepted by:", deployer);

        // Step 5: Set mock position in adapter
        console.log("\n--- Step 5: Set mock position ---");
        adapter.setPosition(conditionId, deployer, 0, 6e6); // 6 USDC position (above min stake)
        console.log("Position set: 6 USDC for outcome 0");

        // Step 6: Verify position via adapter
        console.log("\n--- Step 6: Verify position ---");
        (bool verified, uint256 positionBalance) = adapter.verifyPosition(
            conditionId,
            deployer,
            0,
            5e6
        );
        console.log("Position verified:", verified);
        console.log("Position balance:", positionBalance / 1e6, "USDC");

        // Step 7: Check if can claim (will be false - need to wait)
        console.log("\n--- Step 7: Check claim status ---");
        (bool canClaim, string memory reason) = market.canClaim(bountyId);
        console.log("Can claim:", canClaim);
        console.log("Reason:", reason);

        vm.stopBroadcast();

        console.log("\n=== E2E Test Complete ===");
        console.log("Bounty ID:", bountyId);
        console.log("Condition ID:", vm.toString(conditionId));
        console.log("Note: Bounty can be claimed after 1 hour holding period");
    }
}

/// @title SimpleE2EClaim
/// @notice Run after 1 hour to claim the bounty
contract SimpleE2EClaim is Script {
    address constant CONVICTION_MARKET = 0x2Eec6C230420Db93e0843Be603b5EbcB89F261d9;

    function run() external {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerKey);

        console.log("=== Claiming Bounty ===");

        vm.startBroadcast(deployerKey);

        ConvictionMarket market = ConvictionMarket(CONVICTION_MARKET);

        // Get all bounties for this expressor
        uint256[] memory bountyIds = market.getExpressorBounties(deployer);
        console.log("Expressor bounties:", bountyIds.length);

        for (uint256 i = 0; i < bountyIds.length; i++) {
            (bool canClaim, string memory reason) = market.canClaim(bountyIds[i]);
            console.log("Bounty", bountyIds[i], "can claim:", canClaim);

            if (canClaim) {
                market.claimBounty(bountyIds[i]);
                console.log("Claimed bounty", bountyIds[i]);
            } else {
                console.log("Reason:", reason);
            }
        }

        vm.stopBroadcast();
    }
}
