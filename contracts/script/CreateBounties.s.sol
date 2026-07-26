// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "forge-std/Script.sol";
import "forge-std/console.sol";
import "../src/ConvictionMarket.sol";
import "../src/adapters/TestMarketAdapter.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/// @title CreateBounties
/// @notice Create multiple bounties using existing TestMarketAdapter
contract CreateBounties is Script {
    address constant CONVICTION_MARKET = 0x2Eec6C230420Db93e0843Be603b5EbcB89F261d9;
    address constant TEST_USDC = 0x41E94Eb019C0762f9Bfcf9Fb1E58725BfB0e7582;
    address constant TEST_ADAPTER = 0x5c4382C09D812B2f0B8E44b3B8Ae2733Ce070e1e;

    function run() external {
        uint256 deployerKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerKey);

        console.log("=== Create Multiple Bounties ===");
        console.log("Deployer:", deployer);

        vm.startBroadcast(deployerKey);

        IERC20 usdc = IERC20(TEST_USDC);
        ConvictionMarket market = ConvictionMarket(CONVICTION_MARKET);
        TestMarketAdapter adapter = TestMarketAdapter(TEST_ADAPTER);

        uint256 balance = usdc.balanceOf(deployer);
        console.log("USDC balance:", balance / 1e6, "USDC");

        // Approve enough for multiple bounties
        usdc.approve(CONVICTION_MARKET, 200e6);

        // Create 5 bounties with different mock markets
        string[5] memory markets = [
            "btc_200k_2025",
            "eth_15k_2025",
            "trump_wins_2028",
            "fed_cuts_rates",
            "solana_hits_1000"
        ];

        for (uint256 i = 0; i < 5; i++) {
            bytes32 conditionId = keccak256(abi.encodePacked(markets[i], block.timestamp, i));
            uint256 outcome = i % 2; // Alternate YES/NO

            uint256 bountyId = market.createBounty(
                TEST_ADAPTER,
                conditionId,
                outcome,
                10e6, // 10 USDC bounty
                5e6,  // 5 USDC min stake
                uint64(block.timestamp + 7 days),
                ConvictionMarket.BountyType.HOLDING
            );
            console.log("Created bounty", bountyId, "for", markets[i]);

            // Accept bounty
            market.acceptBounty(bountyId);
            console.log("  Accepted bounty", bountyId);

            // Set mock position
            adapter.setPosition(conditionId, deployer, outcome, 6e6);
            console.log("  Position set for bounty", bountyId);
        }

        vm.stopBroadcast();

        console.log("\n=== Created 5 bounties ===");
        console.log("All bounties accepted and positions set");
        console.log("Can claim after 1 hour holding period");
    }
}
