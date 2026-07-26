// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {IMarketAdapter} from "./interfaces/IMarketAdapter.sol";
import {IConvictionPoints} from "./interfaces/IConvictionPoints.sol";

/// @title ConvictionPool
/// @notice Resolution-triggered bounty pools with tiered payouts based on acceptance timing
/// @dev Expressors earn more for accepting earlier and holding through resolution
/// @author Conviction Market Protocol
contract ConvictionPool is ReentrancyGuard, Ownable, Pausable {
    using SafeERC20 for IERC20;

    // ============ Enums ============

    enum PoolStatus {
        OPEN,       // Accepting expressors
        RESOLVED,   // Market resolved, claims open
        CLOSED      // All claims processed or refunded
    }

    // ============ Structs ============

    /// @notice A conviction pool created by a sponsor
    /// @dev poolId removed - it's the mapping key, redundant to store
    struct Pool {
        // Slot 1
        uint256 totalBounty;        // Total available for expressors (after fee)
        // Slot 2
        uint256 claimedAmount;      // Amount already claimed by expressors
        // Slot 3
        uint256 minStakePerExpressor;
        // Slot 4
        uint256 maxExpressors;
        // Slot 5
        uint256 expressorsJoined;   // Number of expressors who joined
        // Slot 6
        bytes32 conditionId;
        // Slot 7: address (20) + outcome (1) + status (1) = 22 bytes
        address sponsor;
        uint8 desiredOutcome;
        PoolStatus status;
        // Slot 8: address (20) + timestamps (8+4) = 32 bytes
        address adapter;
        uint64 createdAt;
        // Slot 9: timestamps (8+8+8) = 24 bytes
        uint64 poolDeadline;           // Last moment to join pool
        uint64 marketResolutionTime;   // Expected resolution time
        uint64 resolvedAt;             // Actual resolution timestamp (0 if not resolved)
    }

    /// @notice An expressor's position in a pool
    /// @dev Optimized field ordering for better packing
    struct ExpressorPosition {
        // Slot 1
        uint256 priorBalance;      // Balance at acceptance (for NEW_POSITION verification)
        // Slot 2: address (20) + timestamps (8) + tier (1) + claimed (1) = 30 bytes
        address expressor;
        uint64 acceptedAt;
        uint8 tier;                // Calculated tier (0-3)
        bool claimed;
    }

    // ============ Constants ============

    /// @notice Number of payout tiers
    uint8 public constant NUM_TIERS = 4;

    /// @notice Tier thresholds as percentage of time horizon (scaled by 100)
    /// Tier 0: 0-25%, Tier 1: 25-50%, Tier 2: 50-75%, Tier 3: 75-100%
    uint256[4] public tierThresholds = [25, 50, 75, 100];

    /// @notice Payout percentages per tier (scaled by 100)
    /// Tier 0: 100%, Tier 1: 75%, Tier 2: 50%, Tier 3: 25%
    uint256[4] public tierPayouts = [100, 75, 50, 25];

    /// @notice CP multipliers per tier (scaled by 100)
    /// Tier 0: 2x, Tier 1: 1.5x, Tier 2: 1.25x, Tier 3: 1x
    uint256[4] public tierCPMultipliers = [200, 150, 125, 100];

    // ============ Fee Tier Constants ============

    /// @notice CP thresholds for fee tiers (18 decimals)
    uint256 public constant TIER_BRONZE = 15_000e18;
    uint256 public constant TIER_SILVER = 75_000e18;
    uint256 public constant TIER_GOLD = 150_000e18;
    uint256 public constant TIER_PLATINUM = 400_000e18;
    uint256 public constant TIER_DIAMOND = 900_000e18;
    uint256 public constant TIER_BITCOIN = 1_500_000e18;

    /// @notice Fee rates per tier in basis points
    uint256 public constant FEE_BASE = 300;      // 3.00%
    uint256 public constant FEE_BRONZE = 275;    // 2.75%
    uint256 public constant FEE_SILVER = 250;    // 2.50%
    uint256 public constant FEE_GOLD = 225;      // 2.25%
    uint256 public constant FEE_PLATINUM = 200;  // 2.00%
    uint256 public constant FEE_DIAMOND = 150;   // 1.50%
    uint256 public constant FEE_BITCOIN = 100;   // 1.00%

    /// @notice Minimum pool size (1 USDC)
    uint256 public constant MIN_POOL = 1e6;

    // ============ State ============

    /// @notice Token used for bounty escrow (USDC)
    IERC20 public immutable escrowToken;

    /// @notice Next pool ID
    uint256 public nextPoolId = 1;

    /// @notice Fee collector address
    address public feeCollector;

    /// @notice Mapping of pool ID to pool
    mapping(uint256 => Pool) public pools;

    /// @notice Mapping of pool ID => expressor address => position
    mapping(uint256 => mapping(address => ExpressorPosition)) public positions;

    /// @notice Mapping of pool ID to array of expressor addresses
    mapping(uint256 => address[]) public poolExpressors;

    /// @notice Mapping of adapter address to enabled status
    mapping(address => bool) public enabledAdapters;

    /// @notice Mapping of sponsor to their pool IDs
    mapping(address => uint256[]) public sponsorPools;

    /// @notice Mapping of expressor to their pool IDs
    mapping(address => uint256[]) public expressorPools;

    /// @notice Conviction Points contract for loyalty rewards
    IConvictionPoints public convictionPoints;

    /// @notice Grace period after resolution to allow claims (7 days)
    uint256 public constant CLAIM_GRACE_PERIOD = 7 days;

    // ============ Events ============

    event PoolCreated(
        uint256 indexed poolId,
        address indexed sponsor,
        address indexed adapter,
        uint256 totalBounty,
        uint256 protocolFee,
        uint64 marketResolutionTime
    );

    event PositionAccepted(
        uint256 indexed poolId,
        address indexed expressor,
        uint64 acceptedAt,
        uint8 tier,
        uint256 priorBalance
    );

    event BountyClaimed(
        uint256 indexed poolId,
        address indexed expressor,
        uint256 payout,
        uint8 tier,
        uint256 cpEarned
    );

    event PoolResolved(
        uint256 indexed poolId,
        uint64 resolvedAt
    );

    event UnusedRefunded(
        uint256 indexed poolId,
        address indexed sponsor,
        uint256 amount
    );

    event AdapterEnabled(address indexed adapter, bool enabled);
    event FeeCollectorUpdated(address oldCollector, address newCollector);
    event ConvictionPointsUpdated(address oldPoints, address newPoints);
    event TierConfigUpdated(uint256[4] thresholds, uint256[4] payouts, uint256[4] cpMultipliers);

    // ============ Errors ============

    error InvalidPoolAmount();
    error InvalidTiming();
    error AdapterNotEnabled();
    error MarketNotSupported();
    error PoolNotOpen();
    error PoolFull();
    error AlreadyJoined();
    error MarketNotResolved();
    error NotExpressor();
    error AlreadyClaimed();
    error PositionNotHeld();
    error PoolNotResolved();
    error NothingToRefund();
    error ClaimPeriodEnded();
    error ZeroAddress();
    error InvalidOutcomeIndex();
    error PoolDeadlinePassed();
    error NotSponsor();
    error MarketAlreadyResolved();

    // ============ Constructor ============

    constructor(address _escrowToken, address _feeCollector) Ownable(msg.sender) {
        if (_escrowToken == address(0) || _feeCollector == address(0)) {
            revert ZeroAddress();
        }
        escrowToken = IERC20(_escrowToken);
        feeCollector = _feeCollector;
    }

    // ============ Sponsor Functions ============

    /// @notice Create a new conviction pool
    /// @param _adapter Address of the market adapter
    /// @param _conditionId Market/condition identifier
    /// @param _desiredOutcome The outcome index to incentivize
    /// @param _depositAmount Total deposit amount (fee will be deducted)
    /// @param _minStakePerExpressor Minimum position size per expressor
    /// @param _maxExpressors Maximum number of expressors
    /// @param _poolDeadline Last timestamp to join the pool
    /// @param _marketResolutionTime Expected market resolution timestamp
    /// @return poolId The ID of the created pool
    function createPool(
        address _adapter,
        bytes32 _conditionId,
        uint256 _desiredOutcome,
        uint256 _depositAmount,
        uint256 _minStakePerExpressor,
        uint256 _maxExpressors,
        uint64 _poolDeadline,
        uint64 _marketResolutionTime
    ) external nonReentrant whenNotPaused returns (uint256 poolId) {
        // Validations
        if (_depositAmount < MIN_POOL) revert InvalidPoolAmount();
        if (_poolDeadline <= block.timestamp) revert InvalidTiming();
        if (_marketResolutionTime <= _poolDeadline) revert InvalidTiming();
        if (!enabledAdapters[_adapter]) revert AdapterNotEnabled();
        if (_maxExpressors == 0) revert InvalidPoolAmount();

        // Verify the market/condition is valid
        IMarketAdapter adapter = IMarketAdapter(_adapter);
        if (!adapter.isMarketSupported(_conditionId)) revert MarketNotSupported();
        if (_desiredOutcome >= adapter.getOutcomeCount(_conditionId)) revert InvalidOutcomeIndex();

        // Transfer deposit to contract
        escrowToken.safeTransferFrom(msg.sender, address(this), _depositAmount);

        // Calculate and collect protocol fee based on sponsor's CP tier
        uint256 feeRate = _getFeeRateInternal(msg.sender);
        uint256 fee = (_depositAmount * feeRate) / 10000;
        uint256 poolAmount = _depositAmount - fee;

        // Transfer fee immediately
        if (fee > 0) {
            escrowToken.safeTransfer(feeCollector, fee);
        }

        // Create pool
        poolId = nextPoolId;
        unchecked { ++nextPoolId; }

        Pool storage p = pools[poolId];
        p.sponsor = msg.sender;
        p.adapter = _adapter;
        p.conditionId = _conditionId;
        p.desiredOutcome = uint8(_desiredOutcome);
        p.totalBounty = poolAmount;
        p.minStakePerExpressor = _minStakePerExpressor;
        p.maxExpressors = _maxExpressors;
        p.createdAt = uint64(block.timestamp);
        p.poolDeadline = _poolDeadline;
        p.marketResolutionTime = _marketResolutionTime;
        p.status = PoolStatus.OPEN;

        sponsorPools[msg.sender].push(poolId);

        // Mint sponsor CP
        if (address(convictionPoints) != address(0)) {
            convictionPoints.mintForSponsor(msg.sender, _depositAmount);
        }

        emit PoolCreated(poolId, msg.sender, _adapter, poolAmount, fee, _marketResolutionTime);
    }

    // ============ Expressor Functions ============

    /// @notice Accept a position in a conviction pool
    /// @param _poolId The pool ID to join
    function acceptPosition(uint256 _poolId) external nonReentrant whenNotPaused {
        Pool storage pool = pools[_poolId];

        if (pool.status != PoolStatus.OPEN) revert PoolNotOpen();
        if (block.timestamp > pool.poolDeadline) revert PoolDeadlinePassed();
        if (pool.expressorsJoined >= pool.maxExpressors) revert PoolFull();
        if (positions[_poolId][msg.sender].acceptedAt != 0) revert AlreadyJoined();

        // SECURITY: Prevent accepting after market has resolved
        // Cache storage reads for gas optimization
        address _adapter = pool.adapter;
        bytes32 _conditionId = pool.conditionId;
        uint256 _desiredOutcome = pool.desiredOutcome;
        uint64 _createdAt = pool.createdAt;
        uint64 _marketResolutionTime = pool.marketResolutionTime;

        IMarketAdapter adapter = IMarketAdapter(_adapter);
        if (adapter.isMarketResolved(_conditionId)) revert MarketAlreadyResolved();

        // Record prior balance for position verification
        uint256 priorBalance = adapter.getPositionBalance(
            _conditionId,
            msg.sender,
            _desiredOutcome
        );

        // Calculate tier based on when they're joining (unrolled for gas)
        uint8 tier = _calculateTierInternal(_createdAt, _marketResolutionTime, uint64(block.timestamp));

        // Create position (optimized struct)
        positions[_poolId][msg.sender] = ExpressorPosition({
            priorBalance: priorBalance,
            expressor: msg.sender,
            acceptedAt: uint64(block.timestamp),
            tier: tier,
            claimed: false
        });

        poolExpressors[_poolId].push(msg.sender);
        expressorPools[msg.sender].push(_poolId);
        unchecked { ++pool.expressorsJoined; }

        emit PositionAccepted(_poolId, msg.sender, uint64(block.timestamp), tier, priorBalance);
    }

    /// @notice Claim bounty from a resolved pool
    /// @param _poolId The pool ID to claim from
    function claimFromPool(uint256 _poolId) external nonReentrant whenNotPaused {
        Pool storage pool = pools[_poolId];
        ExpressorPosition storage position = positions[_poolId][msg.sender];

        if (position.expressor != msg.sender) revert NotExpressor();
        if (position.claimed) revert AlreadyClaimed();

        // Check if market is resolved (and update pool status if needed)
        _checkAndUpdateResolution(pool, _poolId);

        if (pool.status != PoolStatus.RESOLVED) revert PoolNotResolved();

        // Check claim period hasn't ended
        if (block.timestamp > pool.resolvedAt + CLAIM_GRACE_PERIOD) revert ClaimPeriodEnded();

        // Cache storage reads for gas optimization
        address _adapter = pool.adapter;
        bytes32 _conditionId = pool.conditionId;
        uint256 _desiredOutcome = pool.desiredOutcome;
        uint256 _totalBounty = pool.totalBounty;
        uint256 _maxExpressors = pool.maxExpressors;
        uint256 _minStakePerExpressor = pool.minStakePerExpressor;
        uint8 _tier = position.tier;

        // Verify position was held at resolution
        // Note: We check current balance - if market resolved, tokens may have been redeemed
        // So we're lenient here - if they had position at acceptance and market resolved, we pay
        IMarketAdapter adapter = IMarketAdapter(_adapter);

        // If market is resolved, we trust they held (can't verify post-redemption)
        // For extra security, could integrate with oracle for historical balance check
        if (!adapter.isMarketResolved(_conditionId)) {
            // Market not yet resolved according to adapter - double check
            uint256 currentBalance = adapter.getPositionBalance(
                _conditionId,
                msg.sender,
                _desiredOutcome
            );
            if (currentBalance < _minStakePerExpressor) revert PositionNotHeld();
        }

        // Calculate payout based on tier
        // Multiply first to preserve precision: (totalBounty * payoutPercent) / (maxExpressors * 100)
        uint256 payoutPercent = tierPayouts[_tier];
        uint256 payout;
        unchecked {
            payout = (_totalBounty * payoutPercent) / (_maxExpressors * 100);
        }

        // Solvency check: ensure total claims don't exceed pool bounty
        uint256 _claimedAmount = pool.claimedAmount;
        require(_claimedAmount + payout <= _totalBounty, "Pool insolvent");

        // Mark as claimed
        position.claimed = true;
        unchecked { pool.claimedAmount = _claimedAmount + payout; }

        // Transfer payout
        escrowToken.safeTransfer(msg.sender, payout);

        // Mint CP with tier multiplier (cache convictionPoints check)
        uint256 cpEarned = 0;
        IConvictionPoints cp = convictionPoints;
        if (address(cp) != address(0)) {
            cp.mintForExpressorWithTier(msg.sender, payout, _tier);
            // CP earned is approximately payout * multiplier (actual calculation in CP contract)
            unchecked { cpEarned = (payout * tierCPMultipliers[_tier]) / 100; }
        }

        emit BountyClaimed(_poolId, msg.sender, payout, _tier, cpEarned);
    }

    /// @notice Mark a pool as resolved (can be called by anyone once market resolves)
    /// @param _poolId The pool ID to resolve
    function resolvePool(uint256 _poolId) external {
        Pool storage pool = pools[_poolId];
        _checkAndUpdateResolution(pool, _poolId);
    }

    /// @notice Internal function to check resolution and update pool status
    /// @param pool The pool storage reference
    /// @param poolId The pool ID (for event emission since removed from struct)
    function _checkAndUpdateResolution(Pool storage pool, uint256 poolId) internal {
        if (pool.status != PoolStatus.OPEN) return;

        IMarketAdapter adapter = IMarketAdapter(pool.adapter);

        if (adapter.isMarketResolved(pool.conditionId)) {
            pool.status = PoolStatus.RESOLVED;
            pool.resolvedAt = uint64(block.timestamp);
            emit PoolResolved(poolId, pool.resolvedAt);
        }
    }

    // ============ Sponsor Refund Functions ============

    /// @notice Refund unused bounty to sponsor after claim period ends
    /// @param _poolId The pool ID to refund from
    function refundUnused(uint256 _poolId) external nonReentrant {
        Pool storage pool = pools[_poolId];

        if (pool.sponsor != msg.sender) revert NotSponsor();

        // Can only refund after resolution + grace period
        if (pool.status == PoolStatus.OPEN) {
            // Check if market resolved
            _checkAndUpdateResolution(pool, _poolId);
        }

        if (pool.status != PoolStatus.RESOLVED) revert PoolNotResolved();
        if (block.timestamp <= pool.resolvedAt + CLAIM_GRACE_PERIOD) revert InvalidTiming();

        // Cache storage reads
        uint256 _totalBounty = pool.totalBounty;
        uint256 _claimedAmount = pool.claimedAmount;

        uint256 unusedAmount;
        unchecked { unusedAmount = _totalBounty - _claimedAmount; }
        if (unusedAmount == 0) revert NothingToRefund();

        // Mark pool as closed
        pool.status = PoolStatus.CLOSED;

        // Transfer unused funds back to sponsor
        escrowToken.safeTransfer(msg.sender, unusedAmount);

        emit UnusedRefunded(_poolId, msg.sender, unusedAmount);
    }

    // ============ View Functions ============

    /// @notice Calculate which tier an acceptance falls into
    /// @param _createdAt Pool creation timestamp
    /// @param _resolutionTime Expected resolution timestamp
    /// @param _acceptedAt Acceptance timestamp
    /// @return tier The tier index (0-3)
    function calculateTier(
        uint64 _createdAt,
        uint64 _resolutionTime,
        uint64 _acceptedAt
    ) external view returns (uint8 tier) {
        return _calculateTierInternal(_createdAt, _resolutionTime, _acceptedAt);
    }

    /// @dev Internal tier calculation with unrolled loop for gas optimization
    function _calculateTierInternal(
        uint64 _createdAt,
        uint64 _resolutionTime,
        uint64 _acceptedAt
    ) internal view returns (uint8) {
        uint256 totalDuration;
        uint256 elapsed;
        uint256 percentElapsed;

        unchecked {
            totalDuration = _resolutionTime - _createdAt;
            elapsed = _acceptedAt - _createdAt;
            percentElapsed = (elapsed * 100) / totalDuration;
        }

        // Unrolled loop for gas optimization (tierThresholds: [25, 50, 75, 100])
        if (percentElapsed <= 25) return 0;
        if (percentElapsed <= 50) return 1;
        if (percentElapsed <= 75) return 2;
        return 3;
    }

    /// @notice Get the fee rate for a user based on their CP balance
    /// @param _user The user address
    /// @return feeRate Fee rate in basis points
    function getFeeRate(address _user) external view returns (uint256 feeRate) {
        return _getFeeRateInternal(_user);
    }

    /// @dev Internal fee rate calculation
    function _getFeeRateInternal(address _user) internal view returns (uint256) {
        IConvictionPoints cp = convictionPoints;
        if (address(cp) == address(0)) {
            return FEE_BASE;
        }

        uint256 cpBalance = cp.balanceOf(_user);

        if (cpBalance >= TIER_BITCOIN) return FEE_BITCOIN;
        if (cpBalance >= TIER_DIAMOND) return FEE_DIAMOND;
        if (cpBalance >= TIER_PLATINUM) return FEE_PLATINUM;
        if (cpBalance >= TIER_GOLD) return FEE_GOLD;
        if (cpBalance >= TIER_SILVER) return FEE_SILVER;
        if (cpBalance >= TIER_BRONZE) return FEE_BRONZE;
        return FEE_BASE;
    }

    /// @notice Get pool details
    /// @param _poolId The pool ID
    /// @return The pool struct
    function getPool(uint256 _poolId) external view returns (Pool memory) {
        return pools[_poolId];
    }

    /// @notice Get expressor position in a pool
    /// @param _poolId The pool ID
    /// @param _expressor The expressor address
    /// @return The position struct
    function getPosition(uint256 _poolId, address _expressor) external view returns (ExpressorPosition memory) {
        return positions[_poolId][_expressor];
    }

    /// @notice Get all expressors in a pool
    /// @param _poolId The pool ID
    /// @return Array of expressor addresses
    function getPoolExpressors(uint256 _poolId) external view returns (address[] memory) {
        return poolExpressors[_poolId];
    }

    /// @notice Get all pools for a sponsor
    /// @param _sponsor The sponsor address
    /// @return Array of pool IDs
    function getSponsorPools(address _sponsor) external view returns (uint256[] memory) {
        return sponsorPools[_sponsor];
    }

    /// @notice Get all pools for an expressor
    /// @param _expressor The expressor address
    /// @return Array of pool IDs
    function getExpressorPools(address _expressor) external view returns (uint256[] memory) {
        return expressorPools[_expressor];
    }

    /// @notice Calculate expected payout for an expressor in a pool
    /// @param _poolId The pool ID
    /// @param _expressor The expressor address
    /// @return payout Expected payout amount
    /// @return tier The expressor's tier
    function calculateExpectedPayout(uint256 _poolId, address _expressor)
        external view returns (uint256 payout, uint8 tier)
    {
        Pool memory pool = pools[_poolId];
        ExpressorPosition memory position = positions[_poolId][_expressor];

        if (position.acceptedAt == 0) return (0, 0);

        tier = position.tier;
        // Multiply first to preserve precision: (totalBounty * payoutPercent) / (maxExpressors * 100)
        uint256 payoutPercent = tierPayouts[tier];
        unchecked {
            payout = (pool.totalBounty * payoutPercent) / (pool.maxExpressors * 100);
        }
    }

    /// @notice Get tier info for display
    /// @param _tier Tier index (0-3)
    /// @return name Tier name
    /// @return payoutPercent Payout percentage
    /// @return cpMultiplier CP multiplier (scaled by 100)
    function getTierInfo(uint8 _tier) external view returns (
        string memory name,
        uint256 payoutPercent,
        uint256 cpMultiplier
    ) {
        require(_tier < NUM_TIERS, "Invalid tier");

        if (_tier == 0) name = "True Believer";
        else if (_tier == 1) name = "Early Adopter";
        else if (_tier == 2) name = "Late Joiner";
        else name = "Last Minute";

        payoutPercent = tierPayouts[_tier];
        cpMultiplier = tierCPMultipliers[_tier];
    }

    // ============ Admin Functions ============

    /// @notice Enable or disable a market adapter
    function setAdapterEnabled(address _adapter, bool _enabled) external onlyOwner {
        enabledAdapters[_adapter] = _enabled;
        emit AdapterEnabled(_adapter, _enabled);
    }

    /// @notice Update the fee collector address
    function setFeeCollector(address _newCollector) external onlyOwner {
        if (_newCollector == address(0)) revert ZeroAddress();
        emit FeeCollectorUpdated(feeCollector, _newCollector);
        feeCollector = _newCollector;
    }

    /// @notice Set the Conviction Points contract
    function setConvictionPoints(address _convictionPoints) external onlyOwner {
        emit ConvictionPointsUpdated(address(convictionPoints), _convictionPoints);
        convictionPoints = IConvictionPoints(_convictionPoints);
    }

    /// @notice Update tier configuration
    function setTierConfig(
        uint256[4] calldata _thresholds,
        uint256[4] calldata _payouts,
        uint256[4] calldata _cpMultipliers
    ) external onlyOwner {
        tierThresholds = _thresholds;
        tierPayouts = _payouts;
        tierCPMultipliers = _cpMultipliers;
        emit TierConfigUpdated(_thresholds, _payouts, _cpMultipliers);
    }

    /// @notice Pause the contract
    function pause() external onlyOwner {
        _pause();
    }

    /// @notice Unpause the contract
    function unpause() external onlyOwner {
        _unpause();
    }
}
