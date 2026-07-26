// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {Test, console} from "forge-std/Test.sol";
import {ConvictionPool} from "../src/ConvictionPool.sol";
import {IMarketAdapter} from "../src/interfaces/IMarketAdapter.sol";

/// @title MockERC20
/// @notice Simple mock ERC20 for testing
contract MockERC20 {
    string public name = "Mock USDC";
    string public symbol = "USDC";
    uint8 public decimals = 6;
    uint256 public totalSupply;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
        totalSupply += amount;
        emit Transfer(address(0), to, amount);
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        emit Transfer(msg.sender, to, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        allowance[from][msg.sender] -= amount;
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        emit Transfer(from, to, amount);
        return true;
    }
}

/// @title MockMarketAdapter
/// @notice Mock adapter for unit testing
contract MockMarketAdapter is IMarketAdapter {
    mapping(bytes32 => bool) public supportedMarkets;
    mapping(bytes32 => mapping(address => mapping(uint256 => uint256))) public positions;
    mapping(bytes32 => bool) public resolvedMarkets;
    mapping(bytes32 => uint256) public outcomeCounts;

    function setMarketSupported(bytes32 conditionId, bool supported) external {
        supportedMarkets[conditionId] = supported;
    }

    function setPosition(bytes32 conditionId, address holder, uint256 outcomeIndex, uint256 balance) external {
        positions[conditionId][holder][outcomeIndex] = balance;
    }

    function setMarketResolved(bytes32 conditionId, bool resolved) external {
        resolvedMarkets[conditionId] = resolved;
    }

    function setOutcomeCount(bytes32 conditionId, uint256 count) external {
        outcomeCounts[conditionId] = count;
    }

    function verifyPosition(
        bytes32 conditionId,
        address holder,
        uint256 outcomeIndex,
        uint256 minAmount
    ) external view override returns (bool valid, uint256 balance) {
        balance = positions[conditionId][holder][outcomeIndex];
        valid = balance >= minAmount;
    }

    function getPositionBalance(
        bytes32 conditionId,
        address holder,
        uint256 outcomeIndex
    ) external view override returns (uint256) {
        return positions[conditionId][holder][outcomeIndex];
    }

    function isMarketSupported(bytes32 conditionId) external view override returns (bool) {
        return supportedMarkets[conditionId];
    }

    function marketName() external pure override returns (string memory) {
        return "MockMarket";
    }

    function isMarketResolved(bytes32 conditionId) external view override returns (bool) {
        return resolvedMarkets[conditionId];
    }

    function getOutcomeCount(bytes32 conditionId) external view override returns (uint256) {
        uint256 count = outcomeCounts[conditionId];
        return count > 0 ? count : 2;
    }
}

/// @title MockConvictionPointsV2
/// @notice Mock CP contract with tier support
contract MockConvictionPointsV2 {
    mapping(address => uint256) public balances;
    mapping(address => uint256) public mintedAmounts;
    mapping(address => uint8) public lastTier;

    function setBalance(address user, uint256 balance) external {
        balances[user] = balance;
    }

    function balanceOf(address user) external view returns (uint256) {
        return balances[user];
    }

    function applyDecay(address) external returns (uint256) {
        return 0;
    }

    function mintForSponsor(address sponsor, uint256 amount) external {
        mintedAmounts[sponsor] += amount;
    }

    function mintForExpressorWithTier(address expressor, uint256 amount, uint8 tier) external {
        mintedAmounts[expressor] += amount;
        lastTier[expressor] = tier;
    }
}

/// @title ConvictionPoolTest
/// @notice Tests for ConvictionPool resolution-triggered tiered payout system
contract ConvictionPoolTest is Test {
    // ============ Constants ============
    bytes32 constant TEST_CONDITION = bytes32(uint256(12345));

    // Test accounts
    address sponsor;
    address expressor1;
    address expressor2;
    address expressor3;
    address feeCollector;

    // Contracts
    ConvictionPool pool;
    MockERC20 usdc;
    MockMarketAdapter adapter;
    MockConvictionPointsV2 cp;

    // ============ Setup ============

    function setUp() public {
        // Create test accounts
        sponsor = makeAddr("sponsor");
        expressor1 = makeAddr("expressor1");
        expressor2 = makeAddr("expressor2");
        expressor3 = makeAddr("expressor3");
        feeCollector = makeAddr("feeCollector");

        // Deploy contracts
        usdc = new MockERC20();
        adapter = new MockMarketAdapter();
        cp = new MockConvictionPointsV2();
        pool = new ConvictionPool(address(usdc), feeCollector);

        // Setup
        pool.setAdapterEnabled(address(adapter), true);
        pool.setConvictionPoints(address(cp));
        adapter.setMarketSupported(TEST_CONDITION, true);
        adapter.setOutcomeCount(TEST_CONDITION, 2);

        // Fund sponsor
        usdc.mint(sponsor, 10000e6); // 10,000 USDC
        vm.prank(sponsor);
        usdc.approve(address(pool), type(uint256).max);
    }

    // ============ Pool Creation Tests ============

    function test_CreatePool_Success() public {
        uint64 deadline = uint64(block.timestamp + 15 days);
        uint64 resolution = uint64(block.timestamp + 30 days);

        vm.prank(sponsor);
        uint256 poolId = pool.createPool(
            address(adapter),
            TEST_CONDITION,
            0, // YES outcome
            1000e6, // 1000 USDC
            500e6,  // 500 USDC min stake
            5,      // max 5 expressors
            deadline,
            resolution
        );

        assertEq(poolId, 1);

        ConvictionPool.Pool memory p = pool.getPool(poolId);
        assertEq(p.sponsor, sponsor);
        assertEq(p.totalBounty, 970e6); // 1000 - 3% fee = 970
        assertEq(p.maxExpressors, 5);
        assertEq(uint8(p.status), uint8(ConvictionPool.PoolStatus.OPEN));

        // Fee collected
        assertEq(usdc.balanceOf(feeCollector), 30e6); // 3% of 1000
    }

    function test_CreatePool_WithHighCPTier() public {
        // Give sponsor Bitcoin tier CP (lowest fees)
        cp.setBalance(sponsor, 1_500_000e18);

        uint64 deadline = uint64(block.timestamp + 15 days);
        uint64 resolution = uint64(block.timestamp + 30 days);

        vm.prank(sponsor);
        uint256 poolId = pool.createPool(
            address(adapter),
            TEST_CONDITION,
            0,
            1000e6,
            500e6,
            5,
            deadline,
            resolution
        );

        ConvictionPool.Pool memory p = pool.getPool(poolId);
        assertEq(p.totalBounty, 990e6); // 1000 - 1% fee = 990
        assertEq(usdc.balanceOf(feeCollector), 10e6); // 1% fee
    }

    function test_CreatePool_RevertInvalidTiming() public {
        uint64 deadline = uint64(block.timestamp - 1); // Past deadline

        vm.prank(sponsor);
        vm.expectRevert(ConvictionPool.InvalidTiming.selector);
        pool.createPool(
            address(adapter),
            TEST_CONDITION,
            0,
            1000e6,
            500e6,
            5,
            deadline,
            uint64(block.timestamp + 30 days)
        );
    }

    // ============ Position Acceptance Tests ============

    function test_AcceptPosition_Tier0_TrueBeliever() public {
        // Create pool with 30-day horizon
        uint64 deadline = uint64(block.timestamp + 25 days);
        uint64 resolution = uint64(block.timestamp + 30 days);

        vm.prank(sponsor);
        uint256 poolId = pool.createPool(
            address(adapter),
            TEST_CONDITION,
            0,
            1000e6,
            500e6,
            5,
            deadline,
            resolution
        );

        // Accept on day 1 (within first 25% = Tier 0)
        vm.warp(block.timestamp + 1 days);

        vm.prank(expressor1);
        pool.acceptPosition(poolId);

        ConvictionPool.ExpressorPosition memory pos = pool.getPosition(poolId, expressor1);
        assertEq(pos.tier, 0); // True Believer
        assertEq(pos.expressor, expressor1);
    }

    function test_AcceptPosition_Tier1_EarlyAdopter() public {
        uint64 deadline = uint64(block.timestamp + 25 days);
        uint64 resolution = uint64(block.timestamp + 30 days);

        vm.prank(sponsor);
        uint256 poolId = pool.createPool(
            address(adapter),
            TEST_CONDITION,
            0,
            1000e6,
            500e6,
            5,
            deadline,
            resolution
        );

        // Accept on day 10 (25-50% = Tier 1)
        vm.warp(block.timestamp + 10 days);

        vm.prank(expressor1);
        pool.acceptPosition(poolId);

        ConvictionPool.ExpressorPosition memory pos = pool.getPosition(poolId, expressor1);
        assertEq(pos.tier, 1); // Early Adopter
    }

    function test_AcceptPosition_Tier2_LateJoiner() public {
        uint64 deadline = uint64(block.timestamp + 25 days);
        uint64 resolution = uint64(block.timestamp + 30 days);

        vm.prank(sponsor);
        uint256 poolId = pool.createPool(
            address(adapter),
            TEST_CONDITION,
            0,
            1000e6,
            500e6,
            5,
            deadline,
            resolution
        );

        // Accept on day 18 (50-75% = Tier 2)
        vm.warp(block.timestamp + 18 days);

        vm.prank(expressor1);
        pool.acceptPosition(poolId);

        ConvictionPool.ExpressorPosition memory pos = pool.getPosition(poolId, expressor1);
        assertEq(pos.tier, 2); // Late Joiner
    }

    function test_AcceptPosition_Tier3_LastMinute() public {
        uint64 deadline = uint64(block.timestamp + 25 days);
        uint64 resolution = uint64(block.timestamp + 30 days);

        vm.prank(sponsor);
        uint256 poolId = pool.createPool(
            address(adapter),
            TEST_CONDITION,
            0,
            1000e6,
            500e6,
            5,
            deadline,
            resolution
        );

        // Accept on day 24 (75-100% = Tier 3)
        vm.warp(block.timestamp + 24 days);

        vm.prank(expressor1);
        pool.acceptPosition(poolId);

        ConvictionPool.ExpressorPosition memory pos = pool.getPosition(poolId, expressor1);
        assertEq(pos.tier, 3); // Last Minute
    }

    function test_AcceptPosition_RevertPoolFull() public {
        uint64 deadline = uint64(block.timestamp + 25 days);
        uint64 resolution = uint64(block.timestamp + 30 days);

        vm.prank(sponsor);
        uint256 poolId = pool.createPool(
            address(adapter),
            TEST_CONDITION,
            0,
            1000e6,
            500e6,
            2, // Only 2 expressors allowed
            deadline,
            resolution
        );

        vm.prank(expressor1);
        pool.acceptPosition(poolId);

        vm.prank(expressor2);
        pool.acceptPosition(poolId);

        // Third expressor should fail
        vm.prank(expressor3);
        vm.expectRevert(ConvictionPool.PoolFull.selector);
        pool.acceptPosition(poolId);
    }

    function test_AcceptPosition_RevertAlreadyJoined() public {
        uint64 deadline = uint64(block.timestamp + 25 days);
        uint64 resolution = uint64(block.timestamp + 30 days);

        vm.prank(sponsor);
        uint256 poolId = pool.createPool(
            address(adapter),
            TEST_CONDITION,
            0,
            1000e6,
            500e6,
            5,
            deadline,
            resolution
        );

        vm.prank(expressor1);
        pool.acceptPosition(poolId);

        // Same expressor tries again
        vm.prank(expressor1);
        vm.expectRevert(ConvictionPool.AlreadyJoined.selector);
        pool.acceptPosition(poolId);
    }

    // ============ Claim Tests ============

    function test_ClaimFromPool_TieredPayouts() public {
        uint64 deadline = uint64(block.timestamp + 25 days);
        uint64 resolution = uint64(block.timestamp + 30 days);

        vm.prank(sponsor);
        uint256 poolId = pool.createPool(
            address(adapter),
            TEST_CONDITION,
            0,
            1000e6,
            500e6,
            4, // 4 expressors
            deadline,
            resolution
        );

        // Pool has 970 USDC after fee
        // Base per expressor: 970 / 4 = 242.5 USDC

        // Expressor 1: Day 1 (Tier 0 = 100%)
        vm.warp(block.timestamp + 1 days);
        vm.prank(expressor1);
        pool.acceptPosition(poolId);

        // Expressor 2: Day 10 (Tier 1 = 75%)
        vm.warp(block.timestamp + 9 days); // Now day 10
        vm.prank(expressor2);
        pool.acceptPosition(poolId);

        // Expressor 3: Day 18 (Tier 2 = 50%)
        vm.warp(block.timestamp + 8 days); // Now day 18
        vm.prank(expressor3);
        pool.acceptPosition(poolId);

        // Set positions on adapter
        adapter.setPosition(TEST_CONDITION, expressor1, 0, 500e6);
        adapter.setPosition(TEST_CONDITION, expressor2, 0, 500e6);
        adapter.setPosition(TEST_CONDITION, expressor3, 0, 500e6);

        // Market resolves
        vm.warp(block.timestamp + 15 days); // Day 33
        adapter.setMarketResolved(TEST_CONDITION, true);

        // Claims
        uint256 balanceBefore1 = usdc.balanceOf(expressor1);
        vm.prank(expressor1);
        pool.claimFromPool(poolId);
        uint256 payout1 = usdc.balanceOf(expressor1) - balanceBefore1;

        uint256 balanceBefore2 = usdc.balanceOf(expressor2);
        vm.prank(expressor2);
        pool.claimFromPool(poolId);
        uint256 payout2 = usdc.balanceOf(expressor2) - balanceBefore2;

        uint256 balanceBefore3 = usdc.balanceOf(expressor3);
        vm.prank(expressor3);
        pool.claimFromPool(poolId);
        uint256 payout3 = usdc.balanceOf(expressor3) - balanceBefore3;

        // Verify tiered payouts
        // Base: 970 / 4 = 242.5 USDC → 242500000 (no rounding in Solidity)
        assertEq(payout1, 242500000); // Tier 0: 100% of 242.5 = 242.5
        assertEq(payout2, 181875000); // Tier 1: 75% of 242.5 = 181.875
        assertEq(payout3, 121250000); // Tier 2: 50% of 242.5 = 121.25
    }

    function test_ClaimFromPool_RevertNotResolved() public {
        uint64 deadline = uint64(block.timestamp + 25 days);
        uint64 resolution = uint64(block.timestamp + 30 days);

        vm.prank(sponsor);
        uint256 poolId = pool.createPool(
            address(adapter),
            TEST_CONDITION,
            0,
            1000e6,
            500e6,
            5,
            deadline,
            resolution
        );

        vm.prank(expressor1);
        pool.acceptPosition(poolId);

        adapter.setPosition(TEST_CONDITION, expressor1, 0, 500e6);

        // Try to claim before resolution
        vm.prank(expressor1);
        vm.expectRevert(ConvictionPool.PoolNotResolved.selector);
        pool.claimFromPool(poolId);
    }

    function test_ClaimFromPool_RevertAlreadyClaimed() public {
        uint64 deadline = uint64(block.timestamp + 25 days);
        uint64 resolution = uint64(block.timestamp + 30 days);

        vm.prank(sponsor);
        uint256 poolId = pool.createPool(
            address(adapter),
            TEST_CONDITION,
            0,
            1000e6,
            500e6,
            5,
            deadline,
            resolution
        );

        vm.prank(expressor1);
        pool.acceptPosition(poolId);

        adapter.setPosition(TEST_CONDITION, expressor1, 0, 500e6);
        adapter.setMarketResolved(TEST_CONDITION, true);
        vm.warp(block.timestamp + 31 days);

        vm.prank(expressor1);
        pool.claimFromPool(poolId);

        // Try to claim again
        vm.prank(expressor1);
        vm.expectRevert(ConvictionPool.AlreadyClaimed.selector);
        pool.claimFromPool(poolId);
    }

    // ============ Refund Tests ============

    function test_RefundUnused_PartialClaims() public {
        uint64 deadline = uint64(block.timestamp + 25 days);
        uint64 resolution = uint64(block.timestamp + 30 days);

        vm.prank(sponsor);
        uint256 poolId = pool.createPool(
            address(adapter),
            TEST_CONDITION,
            0,
            1000e6,
            500e6,
            4, // Max 4 expressors
            deadline,
            resolution
        );

        // Only 1 expressor joins
        vm.prank(expressor1);
        pool.acceptPosition(poolId);

        adapter.setPosition(TEST_CONDITION, expressor1, 0, 500e6);
        adapter.setMarketResolved(TEST_CONDITION, true);

        // Warp past resolution
        vm.warp(block.timestamp + 31 days);

        // Expressor claims
        vm.prank(expressor1);
        pool.claimFromPool(poolId);

        // Warp past grace period
        vm.warp(block.timestamp + 8 days);

        // Sponsor claims unused
        uint256 sponsorBalanceBefore = usdc.balanceOf(sponsor);
        vm.prank(sponsor);
        pool.refundUnused(poolId);
        uint256 refund = usdc.balanceOf(sponsor) - sponsorBalanceBefore;

        // Pool had 970 USDC, expressor1 claimed 242.5 (100% of 970/4)
        // Unused: 970 - 242.5 = 727.5
        assertEq(refund, 727500000);
    }

    function test_RefundUnused_RevertTooEarly() public {
        uint64 deadline = uint64(block.timestamp + 25 days);
        uint64 resolution = uint64(block.timestamp + 30 days);

        vm.prank(sponsor);
        uint256 poolId = pool.createPool(
            address(adapter),
            TEST_CONDITION,
            0,
            1000e6,
            500e6,
            4,
            deadline,
            resolution
        );

        adapter.setMarketResolved(TEST_CONDITION, true);
        vm.warp(block.timestamp + 31 days);

        // Try to refund before grace period ends
        vm.prank(sponsor);
        vm.expectRevert(ConvictionPool.InvalidTiming.selector);
        pool.refundUnused(poolId);
    }

    // ============ Tier Calculation Tests ============

    function test_CalculateTier_EdgeCases() public {
        uint64 created = uint64(block.timestamp);
        uint64 resolution = uint64(block.timestamp + 100 days);

        // Exactly at boundaries
        assertEq(pool.calculateTier(created, resolution, created), 0); // 0% = Tier 0
        assertEq(pool.calculateTier(created, resolution, uint64(block.timestamp + 25 days)), 0); // 25% = Tier 0
        assertEq(pool.calculateTier(created, resolution, uint64(block.timestamp + 26 days)), 1); // 26% = Tier 1
        assertEq(pool.calculateTier(created, resolution, uint64(block.timestamp + 50 days)), 1); // 50% = Tier 1
        assertEq(pool.calculateTier(created, resolution, uint64(block.timestamp + 51 days)), 2); // 51% = Tier 2
        assertEq(pool.calculateTier(created, resolution, uint64(block.timestamp + 75 days)), 2); // 75% = Tier 2
        assertEq(pool.calculateTier(created, resolution, uint64(block.timestamp + 76 days)), 3); // 76% = Tier 3
        assertEq(pool.calculateTier(created, resolution, uint64(block.timestamp + 99 days)), 3); // 99% = Tier 3
    }

    // ============ View Function Tests ============

    function test_GetTierInfo() public {
        (string memory name0, uint256 payout0, uint256 cp0) = pool.getTierInfo(0);
        assertEq(name0, "True Believer");
        assertEq(payout0, 100);
        assertEq(cp0, 200);

        (string memory name1, uint256 payout1, uint256 cp1) = pool.getTierInfo(1);
        assertEq(name1, "Early Adopter");
        assertEq(payout1, 75);
        assertEq(cp1, 150);

        (string memory name2, uint256 payout2, uint256 cp2) = pool.getTierInfo(2);
        assertEq(name2, "Late Joiner");
        assertEq(payout2, 50);
        assertEq(cp2, 125);

        (string memory name3, uint256 payout3, uint256 cp3) = pool.getTierInfo(3);
        assertEq(name3, "Last Minute");
        assertEq(payout3, 25);
        assertEq(cp3, 100);
    }

    function test_CalculateExpectedPayout() public {
        uint64 deadline = uint64(block.timestamp + 25 days);
        uint64 resolution = uint64(block.timestamp + 30 days);

        vm.prank(sponsor);
        uint256 poolId = pool.createPool(
            address(adapter),
            TEST_CONDITION,
            0,
            1000e6,
            500e6,
            4,
            deadline,
            resolution
        );

        vm.warp(block.timestamp + 1 days);
        vm.prank(expressor1);
        pool.acceptPosition(poolId);

        (uint256 payout, uint8 tier) = pool.calculateExpectedPayout(poolId, expressor1);
        assertEq(tier, 0);
        assertEq(payout, 242500000); // 970 / 4 * 100% = 242.5
    }

    // ============ CP Minting Tests ============

    function test_CPMintedOnClaim() public {
        uint64 deadline = uint64(block.timestamp + 25 days);
        uint64 resolution = uint64(block.timestamp + 30 days);

        vm.prank(sponsor);
        uint256 poolId = pool.createPool(
            address(adapter),
            TEST_CONDITION,
            0,
            1000e6,
            500e6,
            4,
            deadline,
            resolution
        );

        vm.prank(expressor1);
        pool.acceptPosition(poolId);

        adapter.setPosition(TEST_CONDITION, expressor1, 0, 500e6);
        adapter.setMarketResolved(TEST_CONDITION, true);
        vm.warp(block.timestamp + 31 days);

        vm.prank(expressor1);
        pool.claimFromPool(poolId);

        // Verify CP was minted with correct tier
        assertEq(cp.lastTier(expressor1), 0); // Tier 0 = True Believer
        assertTrue(cp.mintedAmounts(expressor1) > 0);
    }

    function test_CPMintedForSponsor() public {
        uint64 deadline = uint64(block.timestamp + 25 days);
        uint64 resolution = uint64(block.timestamp + 30 days);

        vm.prank(sponsor);
        pool.createPool(
            address(adapter),
            TEST_CONDITION,
            0,
            1000e6,
            500e6,
            4,
            deadline,
            resolution
        );

        // Verify sponsor got CP
        assertTrue(cp.mintedAmounts(sponsor) > 0);
    }
}
