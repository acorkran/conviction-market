// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {Test, console} from "forge-std/Test.sol";
import {ConvictionPoints} from "../src/ConvictionPoints.sol";
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";

contract ConvictionPointsTest is Test {
    ConvictionPoints public implementation;
    ConvictionPoints public points;

    address public owner = address(1);
    address public minter = address(2);
    address public user1 = address(3);
    address public user2 = address(4);

    function setUp() public {
        // Deploy implementation
        implementation = new ConvictionPoints();

        // Deploy proxy
        bytes memory initData = abi.encodeWithSelector(
            ConvictionPoints.initialize.selector,
            owner
        );
        ERC1967Proxy proxy = new ERC1967Proxy(address(implementation), initData);
        points = ConvictionPoints(address(proxy));

        // Set minter
        vm.prank(owner);
        points.setMinter(minter, true);
    }

    function test_Initialize() public view {
        assertEq(points.name(), "Conviction Points");
        assertEq(points.symbol(), "CP");
        assertEq(points.owner(), owner);
        assertEq(points.baseRate(), 1e18);
        assertEq(points.firstBonusAmount(), 100e18);
    }

    function test_Soulbound_TransferReverts() public {
        vm.prank(minter);
        points.mint(user1, 100e18, "test");

        vm.prank(user1);
        vm.expectRevert(ConvictionPoints.SoulboundNonTransferable.selector);
        points.transfer(user2, 50e18);
    }

    function test_Soulbound_TransferFromReverts() public {
        vm.prank(minter);
        points.mint(user1, 100e18, "test");

        vm.prank(user1);
        vm.expectRevert(ConvictionPoints.SoulboundNonTransferable.selector);
        points.transferFrom(user1, user2, 50e18);
    }

    function test_Soulbound_ApproveReverts() public {
        vm.prank(user1);
        vm.expectRevert(ConvictionPoints.SoulboundNonTransferable.selector);
        points.approve(user2, 100e18);
    }

    function test_Mint_FirstTimeBonus() public {
        // First mint: 100 base + 100 first-time bonus = 200
        vm.prank(minter);
        points.mint(user1, 100e18, "test_mint");

        assertEq(points.balanceOf(user1), 200e18);
        assertTrue(points.hasReceivedFirstBonus(user1));
    }

    function test_Mint_NoDoubleBonusPayout() public {
        // First mint gets bonus
        vm.prank(minter);
        points.mint(user1, 100e18, "first");
        assertEq(points.balanceOf(user1), 200e18);

        // Second mint - no bonus (still 1x multiplier on day 1)
        vm.prank(minter);
        points.mint(user1, 100e18, "second");
        assertEq(points.balanceOf(user1), 300e18);
    }

    function test_Mint_RevertIfNotMinter() public {
        vm.prank(user1);
        vm.expectRevert(ConvictionPoints.NotAuthorizedMinter.selector);
        points.mint(user2, 100e18, "unauthorized");
    }

    function test_MintForSponsor() public {
        // 100 USDC = 100 CP base + 100 first-time bonus
        vm.prank(minter);
        points.mintForSponsor(user1, 100e6);

        assertEq(points.balanceOf(user1), 200e18);
    }

    function test_MintForExpressor() public {
        // Same rate as sponsor: 100 USDC = 100 CP + 100 bonus
        vm.prank(minter);
        points.mintForExpressor(user1, 100e6);

        assertEq(points.balanceOf(user1), 200e18);
    }

    function test_Burn() public {
        vm.prank(minter);
        points.mint(user1, 100e18, "test");

        vm.prank(minter);
        points.burn(user1, 30e18, "redeem");

        // Started with 200 (100 + 100 bonus), burned 30
        assertEq(points.balanceOf(user1), 170e18);
    }

    // ============ STREAK TESTS ============

    function test_Streak_StartsAtOne() public {
        vm.prank(minter);
        points.mint(user1, 10e18, "first");

        assertEq(points.streakDays(user1), 1);
    }

    function test_Streak_IncrementAfter24Hours() public {
        // Day 1
        vm.prank(minter);
        points.mint(user1, 10e18, "day1");
        assertEq(points.streakDays(user1), 1);

        // Fast forward 24 hours
        vm.warp(block.timestamp + 24 hours);

        // Day 2
        vm.prank(minter);
        points.mint(user1, 10e18, "day2");
        assertEq(points.streakDays(user1), 2);
    }

    function test_Streak_ResetsAfter7Days() public {
        // Day 1
        vm.prank(minter);
        points.mint(user1, 10e18, "day1");
        assertEq(points.streakDays(user1), 1);

        // Fast forward past the 7-day window
        vm.warp(block.timestamp + 7 days + 1 hours);

        // Should reset to 1
        vm.prank(minter);
        points.mint(user1, 10e18, "missed");
        assertEq(points.streakDays(user1), 1);
    }

    function test_Streak_SameDayNoIncrement() public {
        // First activity
        vm.prank(minter);
        points.mint(user1, 10e18, "first");
        assertEq(points.streakDays(user1), 1);

        // Same day (5 hours later)
        vm.warp(block.timestamp + 5 hours);

        vm.prank(minter);
        points.mint(user1, 10e18, "same_day");
        assertEq(points.streakDays(user1), 1); // Still 1, not 2
    }

    function test_Streak_Multiplier_Day1() public {
        // Day 1: 1x multiplier
        // 100 base * 1x = 100 + 100 bonus = 200
        vm.prank(minter);
        points.mintForSponsor(user1, 100e6);
        assertEq(points.balanceOf(user1), 200e18);
    }

    function test_Streak_Multiplier_Day3() public {
        // Set initial timestamp
        uint256 startTime = 1000000;
        vm.warp(startTime);

        // Day 1
        vm.prank(minter);
        points.mint(user1, 0, "day1");

        // Day 2 (24 hours later)
        vm.warp(startTime + 24 hours);
        vm.prank(minter);
        points.mint(user1, 0, "day2");

        // Day 3 (48 hours from start)
        vm.warp(startTime + 48 hours);

        // Day 3: 2x multiplier
        // 100 base * 2x = 200 CP (no bonus, already received)
        uint256 balanceBefore = points.balanceOf(user1);
        vm.prank(minter);
        points.mintForSponsor(user1, 100e6);

        assertEq(points.balanceOf(user1) - balanceBefore, 200e18);
    }

    function test_Streak_Multiplier_Day7() public {
        // Set initial timestamp
        uint256 startTime = 1000000;
        vm.warp(startTime);

        // Build up to day 7 using explicit timestamps
        for (uint i = 0; i < 6; i++) {
            vm.prank(minter);
            points.mint(user1, 0, "building_streak");
            vm.warp(startTime + (i + 1) * 24 hours);
        }

        // Day 7: 4x multiplier
        // 100 base * 4x = 400 CP
        uint256 balanceBefore = points.balanceOf(user1);
        vm.prank(minter);
        points.mintForSponsor(user1, 100e6);

        assertEq(points.balanceOf(user1) - balanceBefore, 400e18);
    }

    function test_GetStreakInfo() public {
        // No activity yet
        (uint256 streak, uint256 mult, bool active) = points.getStreakInfo(user1);
        assertEq(streak, 0);
        assertEq(mult, 100);
        assertFalse(active);

        // First activity
        vm.prank(minter);
        points.mint(user1, 10e18, "first");

        (streak, mult, active) = points.getStreakInfo(user1);
        assertEq(streak, 1);
        assertEq(mult, 100);
        assertTrue(active);

        // After 7 days + 1 hour (expired - past the 7-day window)
        vm.warp(block.timestamp + 7 days + 1 hours);
        (streak, mult, active) = points.getStreakInfo(user1);
        assertEq(streak, 0); // Would reset on next activity
        assertFalse(active);
    }

    function test_GetStreakMultiplier() public view {
        assertEq(points.getStreakMultiplier(0), 100);  // 1x
        assertEq(points.getStreakMultiplier(1), 100);  // 1x
        assertEq(points.getStreakMultiplier(2), 100);  // 1x
        assertEq(points.getStreakMultiplier(3), 200);  // 2x
        assertEq(points.getStreakMultiplier(4), 200);  // 2x
        assertEq(points.getStreakMultiplier(5), 300);  // 3x
        assertEq(points.getStreakMultiplier(6), 300);  // 3x
        assertEq(points.getStreakMultiplier(7), 400);  // 4x
        assertEq(points.getStreakMultiplier(100), 400); // 4x cap
    }

    function test_SetRates() public {
        vm.prank(owner);
        points.setRates(2e18, 50e18);

        assertEq(points.baseRate(), 2e18);
        assertEq(points.firstBonusAmount(), 50e18);
    }

    function test_SetMinter() public {
        address newMinter = address(5);

        vm.prank(owner);
        points.setMinter(newMinter, true);

        assertTrue(points.minters(newMinter));
    }

    function test_RevokeMinter() public {
        vm.prank(owner);
        points.setMinter(minter, false);

        vm.prank(minter);
        vm.expectRevert(ConvictionPoints.NotAuthorizedMinter.selector);
        points.mint(user1, 100e18, "should_fail");
    }

    // ============ DECAY TESTS ============

    function test_Decay_NoDecayBefore30Days() public {
        // Mint some points
        vm.prank(minter);
        points.mint(user1, 1000e18, "initial");
        uint256 balanceAfterMint = points.balanceOf(user1);

        // Fast forward 29 days
        vm.warp(block.timestamp + 29 days);

        // Apply decay - should have no effect
        uint256 decayed = points.applyDecay(user1);
        assertEq(decayed, 0);
        assertEq(points.balanceOf(user1), balanceAfterMint);
    }

    function test_Decay_5PercentAfter30Days() public {
        // Mint some points (1000 base + 100 bonus = 1100)
        vm.prank(minter);
        points.mint(user1, 1000e18, "initial");
        uint256 balanceAfterMint = points.balanceOf(user1);

        // Fast forward 30 days
        vm.warp(block.timestamp + 30 days);

        // Apply decay - should be 5%
        uint256 decayed = points.applyDecay(user1);
        uint256 expectedDecay = (balanceAfterMint * 500) / 10000; // 5%
        assertEq(decayed, expectedDecay);
        assertEq(points.balanceOf(user1), balanceAfterMint - expectedDecay);
    }

    function test_Decay_MultiplePeriods() public {
        // Mint some points
        vm.prank(minter);
        points.mint(user1, 1000e18, "initial");
        uint256 balanceAfterMint = points.balanceOf(user1);

        // Fast forward 60 days (2 periods)
        vm.warp(block.timestamp + 60 days);

        // Apply decay - should be 10% (2 x 5%)
        uint256 decayed = points.applyDecay(user1);
        uint256 expectedDecay = (balanceAfterMint * 1000) / 10000; // 10%
        assertEq(decayed, expectedDecay);
        assertEq(points.balanceOf(user1), balanceAfterMint - expectedDecay);
    }

    function test_Decay_90Days() public {
        // Mint some points
        vm.prank(minter);
        points.mint(user1, 1000e18, "initial");
        uint256 balanceAfterMint = points.balanceOf(user1);

        // Fast forward 90 days (3 periods)
        vm.warp(block.timestamp + 90 days);

        // Apply decay - should be 15% (3 x 5%)
        uint256 decayed = points.applyDecay(user1);
        uint256 expectedDecay = (balanceAfterMint * 1500) / 10000; // 15%
        assertEq(decayed, expectedDecay);
        assertEq(points.balanceOf(user1), balanceAfterMint - expectedDecay);
    }

    function test_Decay_CappedAtBalance() public {
        // Mint some points
        vm.prank(minter);
        points.mint(user1, 100e18, "initial");
        uint256 balanceAfterMint = points.balanceOf(user1);

        // Fast forward 700 days (~23 periods = 115% decay, should cap at balance)
        vm.warp(block.timestamp + 700 days);

        // Apply decay - should cap at full balance
        uint256 decayed = points.applyDecay(user1);
        assertEq(decayed, balanceAfterMint);
        assertEq(points.balanceOf(user1), 0);
    }

    function test_Decay_AppliedOnMint() public {
        // Mint initial points
        vm.prank(minter);
        points.mint(user1, 1000e18, "initial");
        uint256 balanceAfterMint = points.balanceOf(user1);

        // Fast forward 30 days
        vm.warp(block.timestamp + 30 days);

        // Mint again - decay should be applied first
        vm.prank(minter);
        points.mint(user1, 100e18, "second");

        // Expected: (balanceAfterMint - 5% decay) + 100 new points
        uint256 decayAmount = (balanceAfterMint * 500) / 10000;
        uint256 expected = balanceAfterMint - decayAmount + 100e18;
        assertEq(points.balanceOf(user1), expected);
    }

    function test_Decay_GetPendingDecay() public {
        // Mint some points
        vm.prank(minter);
        points.mint(user1, 1000e18, "initial");
        uint256 balanceAfterMint = points.balanceOf(user1);

        // Check pending decay before 30 days
        (uint256 pending, uint256 periods) = points.getPendingDecay(user1);
        assertEq(pending, 0);
        assertEq(periods, 0);

        // Fast forward 60 days
        vm.warp(block.timestamp + 60 days);

        // Check pending decay
        (pending, periods) = points.getPendingDecay(user1);
        assertEq(periods, 2);
        assertEq(pending, (balanceAfterMint * 1000) / 10000); // 10%
    }

    function test_Decay_NoDecayOnZeroBalance() public {
        // Initialize user (no balance)
        vm.warp(block.timestamp + 30 days);

        // Apply decay on zero balance - should return 0
        uint256 decayed = points.applyDecay(user1);
        assertEq(decayed, 0);
    }
}
