// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {Test} from "forge-std/Test.sol";
import {ConvictionMarket} from "../src/ConvictionMarket.sol";
import {PolymarketAdapter} from "../src/adapters/PolymarketAdapter.sol";
import {IMarketAdapter} from "../src/interfaces/IMarketAdapter.sol";
import {IConditionalTokens} from "../src/interfaces/IConditionalTokens.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

/// @title MockERC20
/// @notice Simple mock ERC20 for testing without fork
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
/// @notice Mock adapter for unit testing without requiring Polygon fork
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
        return count > 0 ? count : 2; // Default to binary
    }
}

/// @title MockConvictionPoints
/// @notice Mock CP contract for fee tier testing
contract MockConvictionPoints {
    mapping(address => uint256) public balances;
    mapping(address => bool) public decayApplied;

    function setBalance(address user, uint256 balance) external {
        balances[user] = balance;
    }

    function balanceOf(address user) external view returns (uint256) {
        return balances[user];
    }

    function applyDecay(address user) external returns (uint256) {
        decayApplied[user] = true;
        return 0; // Mock - no actual decay for simplicity
    }

    function mintForSponsor(address, uint256) external {}
    function mintForExpressor(address, uint256) external {}
}

/// @title ConvictionMarketTest
/// @notice Tests for ConvictionMarket using MockMarketAdapter
/// @dev These tests work without a Polygon fork
contract ConvictionMarketTest is Test {
    // ============ Constants ============

    // Test condition ID
    bytes32 constant TEST_CONDITION = bytes32(uint256(12345));

    // Test accounts
    address sponsor;
    address expressor;
    address expressorProxy; // Proxy wallet for expressor
    address feeCollector;

    // Contracts
    ConvictionMarket market;
    MockMarketAdapter mockAdapter;
    MockERC20 mockUsdc;

    // ============ Setup ============

    function setUp() public {
        // Create test accounts
        sponsor = makeAddr("sponsor");
        expressor = makeAddr("expressor");
        expressorProxy = makeAddr("expressorProxy");
        feeCollector = makeAddr("feeCollector");

        // Deploy mock USDC
        mockUsdc = new MockERC20();

        // Deploy mock adapter
        mockAdapter = new MockMarketAdapter();

        // Setup mock market as supported
        mockAdapter.setMarketSupported(TEST_CONDITION, true);

        // Deploy main contract with mock USDC (no disputeResolver needed)
        market = new ConvictionMarket(address(mockUsdc), feeCollector);

        // Enable mock adapter
        market.setAdapterEnabled(address(mockAdapter), true);

        // Fund test accounts
        mockUsdc.mint(sponsor, 10000e6);
        mockUsdc.mint(expressor, 10000e6);

        // Approve market contract
        vm.prank(sponsor);
        mockUsdc.approve(address(market), type(uint256).max);

        vm.prank(expressor);
        mockUsdc.approve(address(market), type(uint256).max);
    }

    // ============ Helper Functions ============

    function _createBounty() internal returns (uint256) {
        return _createBountyWithType(ConvictionMarket.BountyType.NEW_POSITION);
    }

    function _createBountyWithType(ConvictionMarket.BountyType bountyType) internal returns (uint256) {
        vm.prank(sponsor);
        return market.createBounty(
            address(mockAdapter),
            TEST_CONDITION,
            1, // YES position (outcome index 1)
            100e6, // 100 USDC bounty
            500e6, // 500 USDC min stake
            uint64(block.timestamp + 7 days),
            bountyType
        );
    }

    function _createAndAcceptBounty() internal returns (uint256) {
        uint256 bountyId = _createBounty();

        vm.prank(expressor);
        market.acceptBounty(bountyId);

        return bountyId;
    }

    // ============ Unit Tests ============

    function test_CreateBounty() public {
        uint256 balanceBefore = mockUsdc.balanceOf(sponsor);

        uint256 bountyId = _createBounty();

        assertEq(bountyId, 1);

        ConvictionMarket.Bounty memory bounty = market.getBounty(bountyId);
        assertEq(bounty.sponsor, sponsor);
        assertEq(bounty.bountyAmount, 100e6);
        assertEq(bounty.minStakeRequired, 500e6);
        assertEq(bounty.desiredOutcome, 1); // YES = outcome index 1
        assertEq(uint256(bounty.status), uint256(ConvictionMarket.BountyStatus.OPEN));

        // Check funds transferred
        assertEq(mockUsdc.balanceOf(address(market)), 100e6);
        assertEq(mockUsdc.balanceOf(sponsor), balanceBefore - 100e6);
    }

    function test_CreateBounty_MarketNotSupported() public {
        bytes32 unsupportedCondition = bytes32(uint256(99999));

        vm.prank(sponsor);
        vm.expectRevert(ConvictionMarket.MarketNotSupported.selector);
        market.createBounty(
            address(mockAdapter),
            unsupportedCondition,
            1, // YES position
            100e6,
            500e6,
            uint64(block.timestamp + 7 days),
            ConvictionMarket.BountyType.NEW_POSITION
        );
    }

    function test_CancelBounty() public {
        uint256 bountyId = _createBounty();
        uint256 balanceBefore = mockUsdc.balanceOf(sponsor);

        // Cancel
        vm.prank(sponsor);
        market.cancelBounty(bountyId);

        // Check status and refund
        ConvictionMarket.Bounty memory bounty = market.getBounty(bountyId);
        assertEq(uint256(bounty.status), uint256(ConvictionMarket.BountyStatus.CANCELLED));
        assertEq(mockUsdc.balanceOf(sponsor), balanceBefore + 100e6);
    }

    function test_AcceptBounty() public {
        uint256 bountyId = _createBounty();

        // Accept bounty (holder is always msg.sender now)
        vm.prank(expressor);
        market.acceptBounty(bountyId);

        ConvictionMarket.Bounty memory bounty = market.getBounty(bountyId);
        assertEq(uint256(bounty.status), uint256(ConvictionMarket.BountyStatus.ACCEPTED));
        assertEq(bounty.expressor, expressor);
        assertEq(bounty.holderAddress, expressor);
        assertGt(bounty.acceptedAt, 0);
    }

    function test_AcceptBounty_SetsAcceptedAt() public {
        uint256 bountyId = _createBounty();
        uint256 acceptTime = block.timestamp;

        vm.prank(expressor);
        market.acceptBounty(bountyId);

        ConvictionMarket.Bounty memory bounty = market.getBounty(bountyId);
        // acceptedAt should be set to current block.timestamp
        assertEq(bounty.acceptedAt, acceptTime);
    }

    function test_AcceptBounty_HolderIsAlwaysCaller() public {
        uint256 bountyId = _createBounty();

        // Accept bounty - holder should always be msg.sender
        vm.prank(expressor);
        market.acceptBounty(bountyId);

        ConvictionMarket.Bounty memory bounty = market.getBounty(bountyId);
        assertEq(bounty.expressor, expressor);
        assertEq(bounty.holderAddress, expressor); // Always msg.sender now
    }

    // ============ Claim Tests - Holding Period ============

    function test_ClaimBounty_FailsBeforeMarketResolution() public {
        uint256 bountyId = _createAndAcceptBounty();

        // Set position in mock adapter
        mockAdapter.setPosition(TEST_CONDITION, expressor, 1, 600e6);

        // Try to claim immediately (market not resolved)
        vm.prank(expressor);
        vm.expectRevert(ConvictionMarket.MarketNotResolved.selector);
        market.claimBounty(bountyId);
    }

    function test_ClaimBounty_SucceedsAfterMarketResolution() public {
        uint256 bountyId = _createAndAcceptBounty();

        // Set position in mock adapter (new position: 500 min stake)
        mockAdapter.setPosition(TEST_CONDITION, expressor, 1, 600e6);

        // Mark market as resolved
        mockAdapter.setMarketResolved(TEST_CONDITION, true);

        uint256 balanceBefore = mockUsdc.balanceOf(expressor);

        // Claim bounty
        vm.prank(expressor);
        market.claimBounty(bountyId);

        // Check payout (97 USDC after 3% fee at base rate)
        assertEq(mockUsdc.balanceOf(expressor), balanceBefore + 97e6);
        assertEq(mockUsdc.balanceOf(feeCollector), 3e6);

        // Check status
        ConvictionMarket.Bounty memory bounty = market.getBounty(bountyId);
        assertEq(uint256(bounty.status), uint256(ConvictionMarket.BountyStatus.COMPLETED));
    }

    function test_ClaimBounty_VerifiesPositionAtClaimTime() public {
        uint256 bountyId = _createAndAcceptBounty();

        // Don't set any position

        // Mark market as resolved
        mockAdapter.setMarketResolved(TEST_CONDITION, true);

        // Claim should fail - position not valid
        vm.prank(expressor);
        vm.expectRevert(ConvictionMarket.PositionNotValid.selector);
        market.claimBounty(bountyId);
    }

    function test_ClaimBounty_FailsIfPositionSold() public {
        uint256 bountyId = _createAndAcceptBounty();

        // Set position initially
        mockAdapter.setPosition(TEST_CONDITION, expressor, 1, 600e6);

        // Position gets sold (simulated by setting to 0)
        mockAdapter.setPosition(TEST_CONDITION, expressor, 1, 0);

        // Mark market as resolved
        mockAdapter.setMarketResolved(TEST_CONDITION, true);

        // Claim should fail - position no longer valid
        vm.prank(expressor);
        vm.expectRevert(ConvictionMarket.PositionNotValid.selector);
        market.claimBounty(bountyId);
    }

    function test_ClaimBounty_FailsIfPositionReduced() public {
        uint256 bountyId = _createAndAcceptBounty();

        // Set position initially (above min stake)
        mockAdapter.setPosition(TEST_CONDITION, expressor, 1, 600e6);

        // Position reduced below min stake
        mockAdapter.setPosition(TEST_CONDITION, expressor, 1, 400e6);

        // Mark market as resolved
        mockAdapter.setMarketResolved(TEST_CONDITION, true);

        // Claim should fail - position below min stake
        vm.prank(expressor);
        vm.expectRevert(ConvictionMarket.PositionNotValid.selector);
        market.claimBounty(bountyId);
    }

    // ============ NEW_POSITION Type Tests ============

    function test_ClaimBounty_NewPositionRequiresDelta() public {
        // Set a pre-existing position BEFORE bounty is created
        mockAdapter.setPosition(TEST_CONDITION, expressor, 1, 600e6);

        // Create bounty requiring 500 min stake
        uint256 bountyId = _createBounty();

        // Accept bounty - priorBalance will be recorded as 600e6
        vm.prank(expressor);
        market.acceptBounty(bountyId);

        // Verify priorBalance was recorded
        ConvictionMarket.Bounty memory bounty = market.getBounty(bountyId);
        assertEq(bounty.priorBalance, 600e6);

        // Mark market as resolved
        mockAdapter.setMarketResolved(TEST_CONDITION, true);

        // Try to claim with same balance (no new tokens acquired)
        // Should fail because currentBalance (600) - priorBalance (600) = 0 < minStake (500)
        vm.prank(expressor);
        vm.expectRevert(ConvictionMarket.InsufficientNewPosition.selector);
        market.claimBounty(bountyId);
    }

    function test_ClaimBounty_NewPositionSucceedsWithDelta() public {
        // Set a pre-existing position BEFORE bounty is created
        mockAdapter.setPosition(TEST_CONDITION, expressor, 1, 100e6);

        // Create bounty requiring 500 min stake
        uint256 bountyId = _createBounty();

        // Accept bounty - priorBalance will be recorded as 100e6
        vm.prank(expressor);
        market.acceptBounty(bountyId);

        // User acquires NEW position (simulated by updating mock)
        // Now has 700 total (100 prior + 600 new) which is >= priorBalance + minStake (100 + 500)
        mockAdapter.setPosition(TEST_CONDITION, expressor, 1, 700e6);

        // Mark market as resolved
        mockAdapter.setMarketResolved(TEST_CONDITION, true);

        uint256 balanceBefore = mockUsdc.balanceOf(expressor);

        // Claim should succeed
        vm.prank(expressor);
        market.claimBounty(bountyId);

        // Check payout
        assertEq(mockUsdc.balanceOf(expressor), balanceBefore + 97e6);
    }

    // ============ HOLDING Type Tests ============

    function test_ClaimBounty_HoldingAcceptsPreExisting() public {
        // Set a pre-existing position BEFORE bounty is created
        mockAdapter.setPosition(TEST_CONDITION, expressor, 1, 600e6);

        // Create HOLDING bounty requiring 500 min stake
        uint256 bountyId = _createBountyWithType(ConvictionMarket.BountyType.HOLDING);

        // Accept bounty
        vm.prank(expressor);
        market.acceptBounty(bountyId);

        // Mark market as resolved
        mockAdapter.setMarketResolved(TEST_CONDITION, true);

        uint256 balanceBefore = mockUsdc.balanceOf(expressor);

        // Claim should SUCCEED because HOLDING type only checks current balance >= minStake
        vm.prank(expressor);
        market.claimBounty(bountyId);

        // Check payout
        assertEq(mockUsdc.balanceOf(expressor), balanceBefore + 97e6);
    }

    function test_ClaimBounty_HoldingRejectsInsufficientBalance() public {
        // Create HOLDING bounty requiring 500 min stake
        uint256 bountyId = _createBountyWithType(ConvictionMarket.BountyType.HOLDING);

        // Accept bounty
        vm.prank(expressor);
        market.acceptBounty(bountyId);

        // Set position below min stake
        mockAdapter.setPosition(TEST_CONDITION, expressor, 1, 400e6);

        // Mark market as resolved
        mockAdapter.setMarketResolved(TEST_CONDITION, true);

        // Claim should fail - below min stake
        vm.prank(expressor);
        vm.expectRevert(ConvictionMarket.PositionNotValid.selector);
        market.claimBounty(bountyId);
    }

    function test_HoldingType_FullLifecycle() public {
        // Set pre-existing position
        mockAdapter.setPosition(TEST_CONDITION, expressor, 1, 500e6);

        // Create HOLDING bounty
        uint256 bountyId = _createBountyWithType(ConvictionMarket.BountyType.HOLDING);

        // Accept
        vm.prank(expressor);
        market.acceptBounty(bountyId);

        // Mark market as resolved
        mockAdapter.setMarketResolved(TEST_CONDITION, true);

        uint256 balanceBefore = mockUsdc.balanceOf(expressor);

        // Claim bounty
        vm.prank(expressor);
        market.claimBounty(bountyId);

        // Check payout (97 USDC after 3% base fee)
        assertEq(mockUsdc.balanceOf(expressor), balanceBefore + 97e6);
        assertEq(mockUsdc.balanceOf(feeCollector), 3e6);

        // Check status
        ConvictionMarket.Bounty memory bounty = market.getBounty(bountyId);
        assertEq(uint256(bounty.status), uint256(ConvictionMarket.BountyStatus.COMPLETED));
    }

    // ============ Market Resolution Tests ============

    function test_ClaimBounty_SucceedsIfMarketResolved() public {
        uint256 bountyId = _createAndAcceptBounty();

        // Set position (must hold through resolution for NEW_POSITION type)
        mockAdapter.setPosition(TEST_CONDITION, expressor, 1, 600e6);

        // Market gets resolved
        mockAdapter.setMarketResolved(TEST_CONDITION, true);

        uint256 balanceBefore = mockUsdc.balanceOf(expressor);

        // Claim should succeed since market resolved and position is valid
        vm.prank(expressor);
        market.claimBounty(bountyId);

        // Check payout (97 USDC after 3% base fee)
        assertEq(mockUsdc.balanceOf(expressor), balanceBefore + 97e6);
    }

    // ============ Expiry Tests ============

    function test_ExpireBounty_Open() public {
        uint256 bountyId = _createBounty();
        uint256 balanceBefore = mockUsdc.balanceOf(sponsor);

        // Fast forward past expiry
        vm.warp(block.timestamp + 8 days);

        // Expire
        market.expireBounty(bountyId);

        ConvictionMarket.Bounty memory bounty = market.getBounty(bountyId);
        assertEq(uint256(bounty.status), uint256(ConvictionMarket.BountyStatus.EXPIRED));
        assertEq(mockUsdc.balanceOf(sponsor), balanceBefore + 100e6);
    }

    function test_ExpireBounty_AcceptedNotClaimed() public {
        uint256 bountyId = _createAndAcceptBounty();
        uint256 balanceBefore = mockUsdc.balanceOf(sponsor);

        // Fast forward past expiry
        vm.warp(block.timestamp + 8 days);

        // Expire
        market.expireBounty(bountyId);

        ConvictionMarket.Bounty memory bounty = market.getBounty(bountyId);
        assertEq(uint256(bounty.status), uint256(ConvictionMarket.BountyStatus.EXPIRED));
        assertEq(mockUsdc.balanceOf(sponsor), balanceBefore + 100e6);
    }

    function test_ClaimBounty_FailsAfterExpiry() public {
        uint256 bountyId = _createAndAcceptBounty();

        // Set position
        mockAdapter.setPosition(TEST_CONDITION, expressor, 1, 600e6);

        // Fast forward past expiry (longer than holding period)
        vm.warp(block.timestamp + 8 days);

        // Claim should fail - bounty expired
        vm.prank(expressor);
        vm.expectRevert(ConvictionMarket.BountyExpiredError.selector);
        market.claimBounty(bountyId);
    }

    // ============ View Function Tests ============

    function test_CalculatePayout() public view {
        (uint256 payout, uint256 fee) = market.calculatePayout(100e6);
        assertEq(fee, 3e6); // 3% base fee
        assertEq(payout, 97e6);
    }

    function test_CanClaim() public {
        uint256 bountyId = _createAndAcceptBounty();

        // Set position
        mockAdapter.setPosition(TEST_CONDITION, expressor, 1, 600e6);

        // Before market resolution - cannot claim
        (bool canClaim, string memory reason) = market.canClaim(bountyId);
        assertEq(canClaim, false);
        assertEq(reason, "Market not resolved");

        // After market resolution - can claim
        mockAdapter.setMarketResolved(TEST_CONDITION, true);
        (canClaim, reason) = market.canClaim(bountyId);
        assertEq(canClaim, true);
        assertEq(reason, "");
    }

    // ============ Revert Tests ============

    function test_RevertWhen_BountyTooSmall() public {
        vm.prank(sponsor);
        vm.expectRevert(ConvictionMarket.InvalidBountyAmount.selector);
        market.createBounty(
            address(mockAdapter),
            TEST_CONDITION,
            1, // YES position
            0.5e6, // Less than MIN_BOUNTY
            500e6,
            uint64(block.timestamp + 7 days),
            ConvictionMarket.BountyType.NEW_POSITION
        );
    }

    function test_RevertWhen_AdapterNotEnabled() public {
        address fakeAdapter = makeAddr("fakeAdapter");

        vm.prank(sponsor);
        vm.expectRevert(ConvictionMarket.AdapterNotEnabled.selector);
        market.createBounty(
            fakeAdapter,
            TEST_CONDITION,
            1, // YES position
            100e6,
            500e6,
            uint64(block.timestamp + 7 days),
            ConvictionMarket.BountyType.NEW_POSITION
        );
    }

    function test_RevertWhen_NotSponsor() public {
        uint256 bountyId = _createBounty();

        vm.prank(expressor);
        vm.expectRevert(ConvictionMarket.NotSponsor.selector);
        market.cancelBounty(bountyId);
    }

    function test_RevertWhen_AcceptExpiredBounty() public {
        vm.prank(sponsor);
        uint256 bountyId = market.createBounty(
            address(mockAdapter),
            TEST_CONDITION,
            1, // YES position
            100e6,
            500e6,
            uint64(block.timestamp + 2 hours), // Short expiry
            ConvictionMarket.BountyType.NEW_POSITION
        );

        vm.warp(block.timestamp + 3 hours);

        vm.prank(expressor);
        vm.expectRevert(ConvictionMarket.BountyExpiredError.selector);
        market.acceptBounty(bountyId);
    }

    function test_InvalidOutcomeIndex() public {
        // Try to create bounty with invalid outcome index
        vm.prank(sponsor);
        vm.expectRevert(ConvictionMarket.InvalidOutcomeIndex.selector);
        market.createBounty(
            address(mockAdapter),
            TEST_CONDITION,
            5, // Invalid - default outcome count is 2, so valid indices are 0 and 1
            100e6,
            500e6,
            uint64(block.timestamp + 7 days),
            ConvictionMarket.BountyType.NEW_POSITION
        );
    }

    // ============ Admin Tests ============

    function test_CannotDisableAdapterWithActiveBounties() public {
        _createBounty(); // Creates active bounty using mockAdapter

        vm.expectRevert(ConvictionMarket.AdapterHasActiveBounties.selector);
        market.setAdapterEnabled(address(mockAdapter), false);
    }

    function test_SelfDealingPrevention() public {
        // Disable self-dealing
        market.setAllowSelfDealing(false);

        uint256 bountyId = _createBounty();

        // Sponsor tries to accept own bounty
        vm.prank(sponsor);
        vm.expectRevert(ConvictionMarket.SelfDealingNotAllowed.selector);
        market.acceptBounty(bountyId);
    }

    // ============ Position Lock Tests (Multi-Bounty Prevention) ============

    function test_CannotAcceptMultipleBountiesForSamePosition() public {
        // Create two bounties for same market/outcome
        uint256 bountyId1 = _createBounty();
        uint256 bountyId2 = _createBounty();

        // Accept first bounty
        vm.prank(expressor);
        market.acceptBounty(bountyId1);

        // Try to accept second bounty for same position - should fail
        vm.prank(expressor);
        vm.expectRevert(ConvictionMarket.PositionAlreadyCommitted.selector);
        market.acceptBounty(bountyId2);
    }

    function test_CanAcceptAfterPreviousBountyClaimed() public {
        // Create first bounty
        uint256 bountyId1 = _createBounty();

        // Accept and complete first bounty
        vm.prank(expressor);
        market.acceptBounty(bountyId1);

        // Set position in mock adapter
        mockAdapter.setPosition(TEST_CONDITION, expressor, 1, 600e6);

        // Mark market as resolved
        mockAdapter.setMarketResolved(TEST_CONDITION, true);

        // Claim first bounty
        vm.prank(expressor);
        market.claimBounty(bountyId1);

        // Reset market for second bounty (simulate new market)
        mockAdapter.setMarketResolved(TEST_CONDITION, false);

        // Create and accept second bounty for same position - should succeed
        uint256 bountyId2 = _createBounty();
        vm.prank(expressor);
        market.acceptBounty(bountyId2); // Should not revert
    }

    function test_CanAcceptAfterPreviousBountyExpired() public {
        // Create first bounty with short expiry
        vm.prank(sponsor);
        uint256 bountyId1 = market.createBounty(
            address(mockAdapter),
            TEST_CONDITION,
            1,
            100e6,
            500e6,
            uint64(block.timestamp + 2 hours),
            ConvictionMarket.BountyType.NEW_POSITION
        );

        // Accept first bounty
        vm.prank(expressor);
        market.acceptBounty(bountyId1);

        // Fast forward past expiry
        vm.warp(block.timestamp + 3 hours);

        // Expire first bounty
        market.expireBounty(bountyId1);

        // Create and accept second bounty for same position - should succeed
        uint256 bountyId2 = _createBounty();
        vm.prank(expressor);
        market.acceptBounty(bountyId2); // Should not revert
    }

    function test_HoldingTypeBountiesSharePosition() public {
        // HOLDING type bounties don't use position lock
        uint256 bountyId1 = _createBountyWithType(ConvictionMarket.BountyType.HOLDING);
        uint256 bountyId2 = _createBountyWithType(ConvictionMarket.BountyType.HOLDING);

        // Set pre-existing position
        mockAdapter.setPosition(TEST_CONDITION, expressor, 1, 600e6);

        // Both accepts should succeed (HOLDING allows multiple bounties per position)
        vm.prank(expressor);
        market.acceptBounty(bountyId1);

        vm.prank(expressor);
        market.acceptBounty(bountyId2); // Should not revert
    }

    function test_DifferentUsersCanAcceptSameMarket() public {
        address expressor2 = makeAddr("expressor2");
        mockUsdc.mint(expressor2, 10000e6);
        vm.prank(expressor2);
        mockUsdc.approve(address(market), type(uint256).max);

        // Create two bounties
        uint256 bountyId1 = _createBounty();
        uint256 bountyId2 = _createBounty();

        // Different users can accept bounties for same market
        vm.prank(expressor);
        market.acceptBounty(bountyId1);

        vm.prank(expressor2);
        market.acceptBounty(bountyId2); // Should not revert (different holder)
    }

    function test_PositionLockClearedOnExpiry() public {
        // Create bounty
        vm.prank(sponsor);
        uint256 bountyId = market.createBounty(
            address(mockAdapter),
            TEST_CONDITION,
            1,
            100e6,
            500e6,
            uint64(block.timestamp + 2 hours),
            ConvictionMarket.BountyType.NEW_POSITION
        );

        // Accept bounty
        vm.prank(expressor);
        market.acceptBounty(bountyId);

        // Verify lock is set
        bytes32 positionKey = keccak256(abi.encodePacked(expressor, TEST_CONDITION, uint256(1)));
        assertEq(market.activePositionBounty(positionKey), bountyId);

        // Fast forward and expire
        vm.warp(block.timestamp + 3 hours);
        market.expireBounty(bountyId);

        // Verify lock is cleared
        assertEq(market.activePositionBounty(positionKey), 0);
    }

    // ============ Fee Tier Tests ============

    function test_FeeRate_BaseWithNoPoints() public view {
        // With no points contract set, should return base fee
        assertEq(market.getFeeRate(expressor), 300); // 3% base
    }

    function test_FeeRate_TiersWithPoints() public {
        // Deploy mock points
        MockConvictionPoints mockPoints = new MockConvictionPoints();
        market.setConvictionPoints(address(mockPoints));

        // Test Base tier (0 CP)
        mockPoints.setBalance(expressor, 0);
        assertEq(market.getFeeRate(expressor), 300); // 3%

        // Test Bronze tier (15,000 CP)
        mockPoints.setBalance(expressor, 15_000e18);
        assertEq(market.getFeeRate(expressor), 275); // 2.75%

        // Test Silver tier (75,000 CP)
        mockPoints.setBalance(expressor, 75_000e18);
        assertEq(market.getFeeRate(expressor), 250); // 2.5%

        // Test Gold tier (150,000 CP)
        mockPoints.setBalance(expressor, 150_000e18);
        assertEq(market.getFeeRate(expressor), 225); // 2.25%

        // Test Platinum tier (400,000 CP)
        mockPoints.setBalance(expressor, 400_000e18);
        assertEq(market.getFeeRate(expressor), 200); // 2%

        // Test Diamond tier (900,000 CP)
        mockPoints.setBalance(expressor, 900_000e18);
        assertEq(market.getFeeRate(expressor), 150); // 1.5%

        // Test Bitcoin tier (1,500,000 CP)
        mockPoints.setBalance(expressor, 1_500_000e18);
        assertEq(market.getFeeRate(expressor), 100); // 1%
    }

    function test_GetFeeTier_Names() public {
        MockConvictionPoints mockPoints = new MockConvictionPoints();
        market.setConvictionPoints(address(mockPoints));

        mockPoints.setBalance(expressor, 0);
        assertEq(market.getFeeTier(expressor), "Base");

        mockPoints.setBalance(expressor, 15_000e18);
        assertEq(market.getFeeTier(expressor), "Bronze");

        mockPoints.setBalance(expressor, 75_000e18);
        assertEq(market.getFeeTier(expressor), "Silver");

        mockPoints.setBalance(expressor, 150_000e18);
        assertEq(market.getFeeTier(expressor), "Gold");

        mockPoints.setBalance(expressor, 400_000e18);
        assertEq(market.getFeeTier(expressor), "Platinum");

        mockPoints.setBalance(expressor, 900_000e18);
        assertEq(market.getFeeTier(expressor), "Diamond");

        mockPoints.setBalance(expressor, 1_500_000e18);
        assertEq(market.getFeeTier(expressor), "Bitcoin");
    }

    function test_CalculatePayoutForUser_ByTier() public {
        MockConvictionPoints mockPoints = new MockConvictionPoints();
        market.setConvictionPoints(address(mockPoints));

        // Base tier: 100 USDC - 3% = 97 USDC
        mockPoints.setBalance(expressor, 0);
        (uint256 payout, uint256 fee) = market.calculatePayoutForUser(100e6, expressor);
        assertEq(fee, 3e6);
        assertEq(payout, 97e6);

        // Bitcoin tier: 100 USDC - 1% = 99 USDC
        mockPoints.setBalance(expressor, 1_500_000e18);
        (payout, fee) = market.calculatePayoutForUser(100e6, expressor);
        assertEq(fee, 1e6);
        assertEq(payout, 99e6);

        // Silver tier: 100 USDC - 2.5% = 97.5 USDC
        mockPoints.setBalance(expressor, 75_000e18);
        (payout, fee) = market.calculatePayoutForUser(100e6, expressor);
        assertEq(fee, 2500000); // 2.5 USDC
        assertEq(payout, 97500000); // 97.5 USDC
    }

    function test_ClaimBounty_WithTieredFee() public {
        // Setup mock points with Bitcoin tier for expressor
        MockConvictionPoints mockPoints = new MockConvictionPoints();
        market.setConvictionPoints(address(mockPoints));
        mockPoints.setBalance(expressor, 1_500_000e18);

        // Create and accept bounty
        uint256 bountyId = _createAndAcceptBounty();

        // Set position
        mockAdapter.setPosition(TEST_CONDITION, expressor, 1, 600e6);

        // Mark market as resolved
        mockAdapter.setMarketResolved(TEST_CONDITION, true);

        uint256 balanceBefore = mockUsdc.balanceOf(expressor);

        // Claim bounty
        vm.prank(expressor);
        market.claimBounty(bountyId);

        // Bitcoin tier: 100 USDC - 1% = 99 USDC
        assertEq(mockUsdc.balanceOf(expressor), balanceBefore + 99e6);
        assertEq(mockUsdc.balanceOf(feeCollector), 1e6);
    }

    function test_FeeConstants() public view {
        // Verify tier thresholds
        assertEq(market.TIER_BRONZE(), 15_000e18);
        assertEq(market.TIER_SILVER(), 75_000e18);
        assertEq(market.TIER_GOLD(), 150_000e18);
        assertEq(market.TIER_PLATINUM(), 400_000e18);
        assertEq(market.TIER_DIAMOND(), 900_000e18);
        assertEq(market.TIER_BITCOIN(), 1_500_000e18);

        // Verify fee rates
        assertEq(market.FEE_BASE(), 300);
        assertEq(market.FEE_BRONZE(), 275);
        assertEq(market.FEE_SILVER(), 250);
        assertEq(market.FEE_GOLD(), 225);
        assertEq(market.FEE_PLATINUM(), 200);
        assertEq(market.FEE_DIAMOND(), 150);
        assertEq(market.FEE_BITCOIN(), 100);
    }
}

/// @title PolymarketAdapterTest
/// @notice Tests for PolymarketAdapter against live CTF
/// @dev Most tests require Polygon mainnet fork - run with --fork-url $POLYGON_RPC_URL
contract PolymarketAdapterTest is Test {
    PolymarketAdapter adapter;
    IConditionalTokens ctf;

    address constant CTF_ADDRESS = 0x4D97DCd97eC945f40cF65F87097ACe5EA0476045;

    function setUp() public {
        adapter = new PolymarketAdapter();
        ctf = IConditionalTokens(CTF_ADDRESS);
    }

    function test_MarketName() public view {
        assertEq(adapter.marketName(), "Polymarket");
    }

    function test_Constants() public view {
        assertEq(address(adapter.CTF()), CTF_ADDRESS);
        assertEq(adapter.COLLATERAL(), 0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174);
        // YES_INDEX_SET and NO_INDEX_SET are now internal for gas optimization
    }

    /// @notice Test with a real Polymarket condition (requires fork)
    /// @dev This test requires a Polygon mainnet fork to work
    /// @dev Skipped without fork - run with: forge test --fork-url $POLYGON_RPC_URL
    function test_VerifyPosition_NoPosition() public {
        // Skip if not on fork (CTF won't exist - no code at address)
        if (address(ctf).code.length == 0) {
            vm.skip(true);
        }

        // Use a random condition ID - holder should have 0 balance
        bytes32 conditionId = bytes32(uint256(0x1234567890));
        address holder = makeAddr("randomHolder");

        (bool valid, uint256 balance) = adapter.verifyPosition(
            conditionId,
            holder,
            1, // YES (outcome index 1)
            100e6
        );

        assertEq(valid, false);
        assertEq(balance, 0);
    }

    /// @dev Skipped without fork
    function test_GetPositions() public {
        // Skip if not on fork (CTF won't exist)
        if (address(ctf).code.length == 0) {
            vm.skip(true);
        }

        bytes32 conditionId = bytes32(uint256(0x1234567890));
        address holder = makeAddr("randomHolder");

        // getPositions now returns an array of balances for all outcomes
        uint256[] memory balances = adapter.getPositions(conditionId, holder);

        // For an unknown condition, this may return empty or error in real CTF
        // In mock environment, we just check the function is callable
        assertEq(balances.length, 0); // No outcomes for unknown condition
    }

    /// @dev Skipped without fork
    function test_BatchVerifyPositions() public {
        // Skip if not on fork (CTF won't exist)
        if (address(ctf).code.length == 0) {
            vm.skip(true);
        }

        bytes32[] memory conditionIds = new bytes32[](2);
        conditionIds[0] = bytes32(uint256(1));
        conditionIds[1] = bytes32(uint256(2));

        address[] memory holders = new address[](2);
        holders[0] = makeAddr("holder1");
        holders[1] = makeAddr("holder2");

        uint256[] memory outcomeIndices = new uint256[](2);
        outcomeIndices[0] = 0; // Outcome 0
        outcomeIndices[1] = 1; // Outcome 1

        uint256[] memory minAmounts = new uint256[](2);
        minAmounts[0] = 100e6;
        minAmounts[1] = 200e6;

        (bool[] memory valids, uint256[] memory balances) = adapter.batchVerifyPositions(
            conditionIds,
            holders,
            outcomeIndices,
            minAmounts
        );

        assertEq(valids.length, 2);
        assertEq(balances.length, 2);
        assertEq(valids[0], false);
        assertEq(valids[1], false);
    }
}

/// @title PolymarketForkTest
/// @notice Integration tests against real Polymarket data
/// @dev Run with: forge test --match-contract PolymarketForkTest --fork-url $POLYGON_RPC_URL -vvv
contract PolymarketForkTest is Test {
    PolymarketAdapter adapter;
    IConditionalTokens ctf;

    function setUp() public {
        adapter = new PolymarketAdapter();
        ctf = IConditionalTokens(0x4D97DCd97eC945f40cF65F87097ACe5EA0476045);
    }

    /// @notice Test isMarketSupported with a known valid condition
    /// @dev This requires knowing a valid conditionId from Polymarket
    /// @dev Skipped without fork
    function test_IsMarketSupported() public {
        // Skip if not on fork (CTF won't exist)
        if (address(ctf).code.length == 0) {
            vm.skip(true);
        }

        // Note: To test with a real condition, you'd need to query Polymarket's
        // subgraph or API to get a valid conditionId
        //
        // Example query to get conditions:
        // https://api.thegraph.com/subgraphs/name/polymarket/matic-markets-5
        //
        // For now, we test with an invalid condition
        bytes32 invalidCondition = bytes32(uint256(0));
        assertEq(adapter.isMarketSupported(invalidCondition), false);
    }

    /// @notice Demonstrate how to find a real position holder
    /// @dev This is more of a documentation than a real test
    function test_Documentation_HowToFindPositions() public pure {
        // To find real position holders for testing:
        //
        // 1. Go to Polygonscan: https://polygonscan.com/address/0x4D97DCd97eC945f40cF65F87097ACe5EA0476045
        // 2. Look at "Token Transfers" or "Internal Txns"
        // 3. Find a TransferSingle event with a position ID
        // 4. The 'to' address is a position holder
        //
        // Or use Polymarket's subgraph:
        // query {
        //   userPositions(first: 10, where: { balance_gt: "0" }) {
        //     user { id }
        //     position { conditionId }
        //     balance
        //   }
        // }
        //
        // Then use that data to verify our adapter works correctly

        assertTrue(true); // Placeholder
    }
}
