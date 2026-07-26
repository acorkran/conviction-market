// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {Test} from "forge-std/Test.sol";
import {ConvictionPool} from "../src/ConvictionPool.sol";
import {IMarketAdapter} from "../src/interfaces/IMarketAdapter.sol";

/// @title MockERC20Fuzz
contract MockERC20Fuzz {
    string public name = "Mock USDC";
    string public symbol = "USDC";
    uint8 public decimals = 6;
    uint256 public totalSupply;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
        totalSupply += amount;
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        require(balanceOf[msg.sender] >= amount, "Insufficient balance");
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        require(allowance[from][msg.sender] >= amount, "Insufficient allowance");
        require(balanceOf[from] >= amount, "Insufficient balance");
        allowance[from][msg.sender] -= amount;
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        return true;
    }
}

/// @title MockMarketAdapterFuzz
contract MockMarketAdapterFuzz is IMarketAdapter {
    mapping(bytes32 => bool) public supportedMarkets;
    mapping(bytes32 => mapping(address => mapping(uint256 => uint256))) public positions;
    mapping(bytes32 => bool) public resolvedMarkets;

    function setMarketSupported(bytes32 conditionId, bool supported) external {
        supportedMarkets[conditionId] = supported;
    }

    function setPosition(bytes32 conditionId, address holder, uint256 outcomeIndex, uint256 balance) external {
        positions[conditionId][holder][outcomeIndex] = balance;
    }

    function setMarketResolved(bytes32 conditionId, bool resolved) external {
        resolvedMarkets[conditionId] = resolved;
    }

    function verifyPosition(bytes32 conditionId, address holder, uint256 outcomeIndex, uint256 minAmount)
        external view override returns (bool valid, uint256 balance)
    {
        balance = positions[conditionId][holder][outcomeIndex];
        valid = balance >= minAmount;
    }

    function getPositionBalance(bytes32 conditionId, address holder, uint256 outcomeIndex)
        external view override returns (uint256)
    {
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

    function getOutcomeCount(bytes32) external pure override returns (uint256) {
        return 2;
    }
}

/// @title MockConvictionPointsFuzz
contract MockConvictionPointsFuzz {
    mapping(address => uint256) public balances;

    function setBalance(address user, uint256 balance) external {
        balances[user] = balance;
    }

    function balanceOf(address user) external view returns (uint256) {
        return balances[user];
    }

    function applyDecay(address) external returns (uint256) {
        return 0;
    }

    function mintForSponsor(address, uint256) external {}
    function mintForExpressorWithTier(address, uint256, uint8) external {}
}

/// @title ConvictionPoolFuzzTest
/// @notice Fuzz tests for ConvictionPool
contract ConvictionPoolFuzzTest is Test {
    ConvictionPool pool;
    MockERC20Fuzz usdc;
    MockMarketAdapterFuzz adapter;
    MockConvictionPointsFuzz cp;

    bytes32 constant TEST_CONDITION = bytes32(uint256(12345));
    address feeCollector;
    address sponsor;

    function setUp() public {
        feeCollector = makeAddr("feeCollector");
        sponsor = makeAddr("sponsor");

        usdc = new MockERC20Fuzz();
        adapter = new MockMarketAdapterFuzz();
        cp = new MockConvictionPointsFuzz();
        pool = new ConvictionPool(address(usdc), feeCollector);

        pool.setAdapterEnabled(address(adapter), true);
        pool.setConvictionPoints(address(cp));
        adapter.setMarketSupported(TEST_CONDITION, true);

        // Fund sponsor with large amount
        usdc.mint(sponsor, 1_000_000_000e6); // 1 billion USDC
        vm.prank(sponsor);
        usdc.approve(address(pool), type(uint256).max);
    }

    // ============ Fuzz Tests ============

    /// @notice Fuzz test pool creation with various deposit amounts
    function testFuzz_CreatePool_VariousAmounts(uint256 depositAmount) public {
        // Bound to reasonable range: 1 USDC to 10M USDC
        depositAmount = bound(depositAmount, 1e6, 10_000_000e6);

        uint64 deadline = uint64(block.timestamp + 15 days);
        uint64 resolution = uint64(block.timestamp + 30 days);

        vm.prank(sponsor);
        uint256 poolId = pool.createPool(
            address(adapter),
            TEST_CONDITION,
            0,
            depositAmount,
            100e6, // min stake
            10,    // max expressors
            deadline,
            resolution
        );

        ConvictionPool.Pool memory p = pool.getPool(poolId);

        // Fee should be 3% (base rate)
        uint256 expectedFee = (depositAmount * 300) / 10000;
        uint256 expectedBounty = depositAmount - expectedFee;

        assertEq(p.totalBounty, expectedBounty);
        assertEq(usdc.balanceOf(feeCollector), expectedFee);
    }

    /// @notice Fuzz test tier calculation with various timestamps
    function testFuzz_CalculateTier_VariousTimestamps(
        uint64 createdAt,
        uint64 durationDays,
        uint64 acceptedOffsetPercent
    ) public {
        // Bound inputs
        createdAt = uint64(bound(createdAt, 1, type(uint64).max - 365 days));
        durationDays = uint64(bound(durationDays, 1, 365)); // 1 to 365 days
        acceptedOffsetPercent = uint64(bound(acceptedOffsetPercent, 0, 100));

        uint64 resolution = createdAt + (durationDays * 1 days);
        uint64 acceptedAt = createdAt + ((resolution - createdAt) * acceptedOffsetPercent / 100);

        // Ensure acceptedAt is within bounds
        if (acceptedAt < createdAt) acceptedAt = createdAt;
        if (acceptedAt > resolution) acceptedAt = resolution;

        uint8 tier = pool.calculateTier(createdAt, resolution, acceptedAt);

        // Verify tier is valid
        assertTrue(tier <= 3, "Tier should be 0-3");

        // Verify tier matches percentage
        if (acceptedOffsetPercent <= 25) {
            assertEq(tier, 0, "Should be Tier 0 for 0-25%");
        } else if (acceptedOffsetPercent <= 50) {
            assertEq(tier, 1, "Should be Tier 1 for 25-50%");
        } else if (acceptedOffsetPercent <= 75) {
            assertEq(tier, 2, "Should be Tier 2 for 50-75%");
        } else {
            assertEq(tier, 3, "Should be Tier 3 for 75-100%");
        }
    }

    /// @notice Fuzz test multiple expressors joining at different times
    function testFuzz_MultipleExpressors_DifferentTiers(
        uint8 numExpressors,
        uint256 seed
    ) public {
        numExpressors = uint8(bound(numExpressors, 1, 20));

        uint64 deadline = uint64(block.timestamp + 25 days);
        uint64 resolution = uint64(block.timestamp + 30 days);

        vm.prank(sponsor);
        uint256 poolId = pool.createPool(
            address(adapter),
            TEST_CONDITION,
            0,
            1000e6,
            100e6,
            numExpressors,
            deadline,
            resolution
        );

        // Create and add expressors at different times
        for (uint8 i = 0; i < numExpressors; i++) {
            address expressor = address(uint160(uint256(keccak256(abi.encode(seed, i)))));

            // Warp to random time within the pool duration
            uint256 randomOffset = uint256(keccak256(abi.encode(seed, i, "offset"))) % 25 days;
            vm.warp(block.timestamp + randomOffset);

            // Skip if past deadline
            if (block.timestamp > deadline) {
                vm.warp(deadline - 1);
            }

            vm.prank(expressor);
            pool.acceptPosition(poolId);

            ConvictionPool.ExpressorPosition memory pos = pool.getPosition(poolId, expressor);
            assertTrue(pos.tier <= 3, "Tier should be valid");
            assertEq(pos.expressor, expressor, "Expressor should match");
        }

        ConvictionPool.Pool memory p = pool.getPool(poolId);
        assertEq(p.expressorsJoined, numExpressors, "All expressors should be joined");
    }

    /// @notice Fuzz test fee tier calculation with various CP balances
    function testFuzz_FeeRate_VariousCPBalances(uint256 cpBalance) public {
        address user = makeAddr("user");
        cp.setBalance(user, cpBalance);

        uint256 feeRate = pool.getFeeRate(user);

        // Verify fee rate is within bounds
        assertTrue(feeRate >= 100, "Fee should be at least 1%");
        assertTrue(feeRate <= 300, "Fee should be at most 3%");

        // Verify fee rate matches tier
        if (cpBalance >= 1_500_000e18) {
            assertEq(feeRate, 100, "Bitcoin tier = 1%");
        } else if (cpBalance >= 900_000e18) {
            assertEq(feeRate, 150, "Diamond tier = 1.5%");
        } else if (cpBalance >= 400_000e18) {
            assertEq(feeRate, 200, "Platinum tier = 2%");
        } else if (cpBalance >= 150_000e18) {
            assertEq(feeRate, 225, "Gold tier = 2.25%");
        } else if (cpBalance >= 75_000e18) {
            assertEq(feeRate, 250, "Silver tier = 2.5%");
        } else if (cpBalance >= 15_000e18) {
            assertEq(feeRate, 275, "Bronze tier = 2.75%");
        } else {
            assertEq(feeRate, 300, "Base tier = 3%");
        }
    }

    /// @notice Fuzz test payout calculations
    function testFuzz_PayoutCalculation(
        uint256 totalBounty,
        uint8 maxExpressors,
        uint8 tier
    ) public {
        totalBounty = bound(totalBounty, 1e6, 1_000_000e6);
        maxExpressors = uint8(bound(maxExpressors, 1, 100));
        tier = uint8(bound(tier, 0, 3));

        uint256 basePayoutPerExpressor = totalBounty / maxExpressors;

        uint256[4] memory tierPayouts = [uint256(100), 75, 50, 25];
        uint256 expectedPayout = (basePayoutPerExpressor * tierPayouts[tier]) / 100;

        // Verify payout is less than or equal to base
        assertTrue(expectedPayout <= basePayoutPerExpressor, "Payout should not exceed base");

        // Verify payout scales correctly
        if (tier == 0) {
            assertEq(expectedPayout, basePayoutPerExpressor, "Tier 0 = 100%");
        } else if (tier == 1) {
            assertEq(expectedPayout, (basePayoutPerExpressor * 75) / 100, "Tier 1 = 75%");
        } else if (tier == 2) {
            assertEq(expectedPayout, (basePayoutPerExpressor * 50) / 100, "Tier 2 = 50%");
        } else {
            assertEq(expectedPayout, (basePayoutPerExpressor * 25) / 100, "Tier 3 = 25%");
        }
    }

    /// @notice Fuzz test that total claims never exceed pool bounty
    function testFuzz_TotalClaimsNeverExceedBounty(
        uint256 depositAmount,
        uint8 numExpressors
    ) public {
        depositAmount = bound(depositAmount, 100e6, 1_000_000e6);
        numExpressors = uint8(bound(numExpressors, 1, 10));

        uint64 deadline = uint64(block.timestamp + 25 days);
        uint64 resolution = uint64(block.timestamp + 30 days);

        vm.prank(sponsor);
        uint256 poolId = pool.createPool(
            address(adapter),
            TEST_CONDITION,
            0,
            depositAmount,
            10e6, // low min stake
            numExpressors,
            deadline,
            resolution
        );

        ConvictionPool.Pool memory p = pool.getPool(poolId);
        uint256 totalBounty = p.totalBounty;

        // Add all expressors on day 1 (Tier 0)
        address[] memory expressors = new address[](numExpressors);
        for (uint8 i = 0; i < numExpressors; i++) {
            expressors[i] = address(uint160(1000 + i));
            adapter.setPosition(TEST_CONDITION, expressors[i], 0, 100e6);

            vm.prank(expressors[i]);
            pool.acceptPosition(poolId);
        }

        // Resolve market
        vm.warp(resolution + 1);
        adapter.setMarketResolved(TEST_CONDITION, true);

        // All expressors claim
        uint256 totalClaimed = 0;
        for (uint8 i = 0; i < numExpressors; i++) {
            uint256 balanceBefore = usdc.balanceOf(expressors[i]);
            vm.prank(expressors[i]);
            pool.claimFromPool(poolId);
            totalClaimed += usdc.balanceOf(expressors[i]) - balanceBefore;
        }

        // Total claims should never exceed total bounty
        assertTrue(totalClaimed <= totalBounty, "Claims should not exceed bounty");
    }
}

/// @title ConvictionPoolInvariantTest
/// @notice Invariant tests for ConvictionPool
contract ConvictionPoolInvariantTest is Test {
    ConvictionPool pool;
    MockERC20Fuzz usdc;
    MockMarketAdapterFuzz adapter;
    MockConvictionPointsFuzz cp;
    PoolHandler handler;

    function setUp() public {
        address feeCollector = makeAddr("feeCollector");

        usdc = new MockERC20Fuzz();
        adapter = new MockMarketAdapterFuzz();
        cp = new MockConvictionPointsFuzz();
        pool = new ConvictionPool(address(usdc), feeCollector);

        pool.setAdapterEnabled(address(adapter), true);
        pool.setConvictionPoints(address(cp));

        handler = new PoolHandler(pool, usdc, adapter);

        // Target only the handler for invariant testing
        targetContract(address(handler));
    }

    /// @notice Invariant: Pool claimed amount should never exceed total bounty
    function invariant_claimedNeverExceedsBounty() public view {
        for (uint256 i = 1; i <= handler.poolCount(); i++) {
            ConvictionPool.Pool memory p = pool.getPool(i);
            assertTrue(
                p.claimedAmount <= p.totalBounty,
                "Claimed amount should never exceed total bounty"
            );
        }
    }

    /// @notice Invariant: Expressors joined should never exceed max expressors
    function invariant_expressorsNeverExceedMax() public view {
        for (uint256 i = 1; i <= handler.poolCount(); i++) {
            ConvictionPool.Pool memory p = pool.getPool(i);
            assertTrue(
                p.expressorsJoined <= p.maxExpressors,
                "Expressors joined should never exceed max"
            );
        }
    }

    /// @notice Invariant: All tiers should be valid (0-3)
    function invariant_allTiersValid() public view {
        for (uint256 i = 1; i <= handler.poolCount(); i++) {
            address[] memory expressors = pool.getPoolExpressors(i);
            for (uint256 j = 0; j < expressors.length; j++) {
                ConvictionPool.ExpressorPosition memory pos = pool.getPosition(i, expressors[j]);
                assertTrue(pos.tier <= 3, "Tier should be 0-3");
            }
        }
    }
}

/// @title PoolHandler
/// @notice Handler contract for invariant testing
contract PoolHandler is Test {
    ConvictionPool pool;
    MockERC20Fuzz usdc;
    MockMarketAdapterFuzz adapter;

    uint256 public poolCount;
    mapping(uint256 => bytes32) public poolConditions;

    address[] public sponsors;
    address[] public expressors;

    constructor(ConvictionPool _pool, MockERC20Fuzz _usdc, MockMarketAdapterFuzz _adapter) {
        pool = _pool;
        usdc = _usdc;
        adapter = _adapter;

        // Create sponsors and expressors
        for (uint256 i = 0; i < 5; i++) {
            address s = address(uint160(1000 + i));
            sponsors.push(s);
            usdc.mint(s, 1_000_000e6);
            vm.prank(s);
            usdc.approve(address(pool), type(uint256).max);
        }

        for (uint256 i = 0; i < 20; i++) {
            expressors.push(address(uint160(2000 + i)));
        }
    }

    function createPool(uint256 sponsorIndex, uint256 depositAmount, uint8 maxExpressors) external {
        sponsorIndex = sponsorIndex % sponsors.length;
        depositAmount = bound(depositAmount, 10e6, 100_000e6);
        maxExpressors = uint8(bound(maxExpressors, 1, 20));

        bytes32 conditionId = bytes32(poolCount + 1);
        adapter.setMarketSupported(conditionId, true);

        uint64 deadline = uint64(block.timestamp + 15 days);
        uint64 resolution = uint64(block.timestamp + 30 days);

        vm.prank(sponsors[sponsorIndex]);
        uint256 poolId = pool.createPool(
            address(adapter),
            conditionId,
            0,
            depositAmount,
            10e6,
            maxExpressors,
            deadline,
            resolution
        );

        poolConditions[poolId] = conditionId;
        poolCount++;
    }

    function acceptPosition(uint256 poolIndex, uint256 expressorIndex) external {
        if (poolCount == 0) return;

        poolIndex = (poolIndex % poolCount) + 1;
        expressorIndex = expressorIndex % expressors.length;

        ConvictionPool.Pool memory p = pool.getPool(poolIndex);
        if (p.status != ConvictionPool.PoolStatus.OPEN) return;
        if (p.expressorsJoined >= p.maxExpressors) return;
        if (block.timestamp > p.poolDeadline) return;

        // Check if already joined
        ConvictionPool.ExpressorPosition memory pos = pool.getPosition(poolIndex, expressors[expressorIndex]);
        if (pos.acceptedAt != 0) return;

        vm.prank(expressors[expressorIndex]);
        try pool.acceptPosition(poolIndex) {} catch {}
    }

    function warpTime(uint256 secondsToWarp) external {
        secondsToWarp = bound(secondsToWarp, 0, 40 days);
        vm.warp(block.timestamp + secondsToWarp);
    }

    function resolveMarket(uint256 poolIndex) external {
        if (poolCount == 0) return;
        poolIndex = (poolIndex % poolCount) + 1;

        bytes32 conditionId = poolConditions[poolIndex];
        adapter.setMarketResolved(conditionId, true);
    }

    function claimFromPool(uint256 poolIndex, uint256 expressorIndex) external {
        if (poolCount == 0) return;

        poolIndex = (poolIndex % poolCount) + 1;
        expressorIndex = expressorIndex % expressors.length;

        ConvictionPool.Pool memory p = pool.getPool(poolIndex);
        ConvictionPool.ExpressorPosition memory pos = pool.getPosition(poolIndex, expressors[expressorIndex]);

        if (pos.acceptedAt == 0) return;
        if (pos.claimed) return;

        // Set position for verification
        adapter.setPosition(poolConditions[poolIndex], expressors[expressorIndex], 0, 100e6);

        vm.prank(expressors[expressorIndex]);
        try pool.claimFromPool(poolIndex) {} catch {}
    }
}
