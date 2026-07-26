// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {IMarketAdapter} from "./interfaces/IMarketAdapter.sol";
import {IConvictionPoints} from "./interfaces/IConvictionPoints.sol";
import {ECDSA} from "@openzeppelin/contracts/utils/cryptography/ECDSA.sol";
import {MessageHashUtils} from "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";

/// @title ConvictionMarket
/// @notice Permissionless protocol for coordinating prediction market position incentives
/// @dev Matches Sponsors (bounty providers) with Expressors (position takers)
/// @dev v0.9.1 - Security hardening: attestation replay prevention, UMA bonus safety, dead code cleanup
/// @author Conviction Market Protocol
contract ConvictionMarket is ReentrancyGuard, Ownable, Pausable {
    using SafeERC20 for IERC20;

    // ============ Enums ============

    enum BountyStatus {
        OPEN,       // Available for acceptance
        ACCEPTED,   // Accepted, awaiting claim after holding period
        COMPLETED,  // Successfully verified and paid
        EXPIRED,    // Deadline passed without completion
        CANCELLED   // Cancelled by sponsor before acceptance
    }

    enum BountyType {
        NEW_POSITION,  // Expressor must acquire new position after acceptance
        HOLDING        // Expressor just needs to hold minStake at claim time (Votium-like)
    }

    // ============ Structs ============

    struct Bounty {
        // Slot 1: amounts
        uint256 bountyAmount;
        // Slot 2: amounts
        uint256 minStakeRequired;
        // Slot 3: amounts
        uint256 priorBalance;

        // Slot 4: condition
        bytes32 conditionId;

        // Slot 5: address (20 bytes) + outcome (1 byte) + status (1 byte) + type (1 byte) = 23 bytes
        address sponsor;
        uint8 desiredOutcome;
        BountyStatus status;
        BountyType bountyType;

        // Slot 6: address (20 bytes) + timestamps (8 bytes) = 28 bytes
        address adapter;
        uint64 createdAt;

        // Slot 7: address (20 bytes) + timestamps (8 bytes) = 28 bytes
        address expressor;
        uint64 expiresAt;

        // Slot 8: address (20 bytes) + timestamps (8+8 bytes) = 36 bytes - split across slots
        address holderAddress;
        uint64 acceptedAt;
        uint64 claimableAfter;

        // Slot 9: UMA Integration
        uint256 umaBonus;           // Additional bounty for UMA stakers (0 if none)

        // Slot 10: Flags and timestamps
        bool requiresUmaStaker;     // Whether bounty requires UMA verification for base claim
        bool umaBonusClaimed;       // Whether the UMA bonus has been claimed
        uint64 completedAt;         // When bounty was completed (0 if not yet)

        // Note: bountyId removed - it's the mapping key, redundant to store
    }

    // ============ State ============

    /// @notice Token used for bounty escrow (USDC)
    IERC20 public immutable escrowToken;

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

    /// @notice Minimum bounty amount (1 USDC)
    uint256 public constant MIN_BOUNTY = 1e6;

    /// @notice Grace period for UMA bonus claims after bounty completion (30 days)
    uint256 public constant UMA_BONUS_CLAIM_PERIOD = 30 days;

    /// @notice Next bounty ID
    uint256 public nextBountyId = 1;

    /// @notice Fee collector address
    address public feeCollector;

    /// @notice Mapping of bounty ID to bounty
    mapping(uint256 => Bounty) public bounties;

    /// @notice Mapping of adapter address to enabled status
    mapping(address => bool) public enabledAdapters;

    /// @notice Mapping of sponsor to their bounty IDs
    mapping(address => uint256[]) public sponsorBounties;

    /// @notice Mapping of expressor to their accepted bounty IDs
    mapping(address => uint256[]) public expressorBounties;

    /// @notice Count of active bounties per adapter (prevents disabling adapters with active bounties)
    mapping(address => uint256) public activeAdapterBounties;

    /// @notice Whether sponsors can accept their own bounties
    bool public allowSelfDealing = true;

    /// @notice Conviction Points contract for loyalty rewards (optional, address(0) = disabled)
    IConvictionPoints public convictionPoints;

    /// @notice Track active bounty per holder/market/outcome (prevents multi-bounty single position exploit)
    /// @dev Key: keccak256(holder, conditionId, desiredOutcome) → bountyId (0 if none)
    mapping(bytes32 => uint256) public activePositionBounty;

    // ============ UMA Integration State ============

    /// @notice Address of the trusted attestor (backend signing key)
    address public trustedAttestor;

    /// @notice Minimum UMA stake required to claim UMA bonus (in wei, 18 decimals)
    uint256 public minUmaStake = 100e18; // Default: 100 UMA

    // ============ Events ============

    event BountyCreated(
        uint256 indexed bountyId,
        address indexed sponsor,
        address indexed adapter,
        uint256 bountyAmount,
        BountyType bountyType
    );

    event BountyAccepted(
        uint256 indexed bountyId,
        address indexed expressor
    );

    event BountyCompleted(
        uint256 indexed bountyId,
        address indexed expressor,
        uint256 payout,
        uint256 fee
    );

    event BountyCancelled(uint256 indexed bountyId);

    event BountyExpired(uint256 indexed bountyId);

    event AdapterEnabled(address indexed adapter, bool enabled);

    event SelfDealingPolicyUpdated(bool allowed);

    event FeeCollectorUpdated(address oldCollector, address newCollector);

    event ConvictionPointsUpdated(address oldPoints, address newPoints);

    // UMA Integration Events
    event TrustedAttestorUpdated(address indexed oldAttestor, address indexed newAttestor);
    event MinUmaStakeUpdated(uint256 oldAmount, uint256 newAmount);
    event BountyCreatedWithUmaBonus(
        uint256 indexed bountyId,
        uint256 baseAmount,
        uint256 umaBonus,
        bool requiresUmaStaker
    );
    event UmaBonusClaimed(
        uint256 indexed bountyId,
        address indexed expressor,
        uint256 bonusAmount
    );
    event UmaBonusReclaimed(
        uint256 indexed bountyId,
        address indexed sponsor,
        uint256 bonusAmount
    );
    event TokensRescued(address indexed token, address indexed to, uint256 amount);

    // ============ Errors ============

    error InvalidBountyAmount();
    error InvalidExpiry();
    error AdapterNotEnabled();
    error MarketNotSupported();
    error BountyNotOpen();
    error BountyNotAccepted();
    error BountyExpiredError();
    error NotSponsor();
    error NotExpressor();
    error MarketNotResolved();
    error PositionNotValid();
    error NotYetExpired();
    error ZeroAddress();
    error AdapterHasActiveBounties();
    error SelfDealingNotAllowed();
    error MarketAlreadyResolved();
    error InvalidOutcomeIndex();
    error InsufficientNewPosition();
    error PositionAlreadyCommitted();

    // UMA Integration Errors
    error AttestorNotSet();
    error InvalidAttestation();
    error AttestationExpired();
    error InsufficientStake();
    error UmaBonusAlreadyClaimed();
    error NoUmaBonusAvailable();
    error UmaStakerRequired();
    error UmaBonusClaimExpired();
    error UmaBonusNotReclaimable();
    error OutcomeIndexTooLarge();

    // ============ Constructor ============

    /// @notice Initialize the ConvictionMarket contract
    /// @param _escrowToken Token used for bounty escrow (USDC)
    /// @param _feeCollector Address to receive protocol fees
    constructor(address _escrowToken, address _feeCollector) Ownable(msg.sender) {
        if (_escrowToken == address(0) || _feeCollector == address(0)) {
            revert ZeroAddress();
        }
        escrowToken = IERC20(_escrowToken);
        feeCollector = _feeCollector;
    }

    // ============ Sponsor Functions ============

    /// @notice Create a new bounty for a prediction market position
    /// @param _adapter Address of the market adapter
    /// @param _conditionId Market/condition identifier
    /// @param _desiredOutcome The outcome index to incentivize (0, 1, 2, etc.)
    /// @param _bountyAmount Total bounty amount
    /// @param _minStakeRequired Minimum position size required
    /// @param _expiresAt Timestamp when bounty expires
    /// @param _bountyType NEW_POSITION requires new acquisition, HOLDING allows pre-existing
    /// @return bountyId The ID of the created bounty
    function createBounty(
        address _adapter,
        bytes32 _conditionId,
        uint256 _desiredOutcome,
        uint256 _bountyAmount,
        uint256 _minStakeRequired,
        uint64 _expiresAt,
        BountyType _bountyType
    ) external nonReentrant whenNotPaused returns (uint256 bountyId) {
        // Validations
        if (_bountyAmount < MIN_BOUNTY) revert InvalidBountyAmount();
        if (_expiresAt <= block.timestamp) revert InvalidExpiry();
        if (!enabledAdapters[_adapter]) revert AdapterNotEnabled();
        if (_desiredOutcome > type(uint8).max) revert OutcomeIndexTooLarge();

        // Verify the market/condition is valid on the adapter
        IMarketAdapter adapter = IMarketAdapter(_adapter);
        if (!adapter.isMarketSupported(_conditionId)) revert MarketNotSupported();
        if (_desiredOutcome >= adapter.getOutcomeCount(_conditionId)) revert InvalidOutcomeIndex();

        // Transfer bounty to escrow
        escrowToken.safeTransferFrom(msg.sender, address(this), _bountyAmount);

        // Create bounty
        bountyId = nextBountyId;
        unchecked { ++nextBountyId; }

        Bounty storage b = bounties[bountyId];
        b.bountyAmount = _bountyAmount;
        b.minStakeRequired = _minStakeRequired;
        b.sponsor = msg.sender;
        b.adapter = _adapter;
        b.conditionId = _conditionId;
        b.desiredOutcome = uint8(_desiredOutcome);
        b.createdAt = uint64(block.timestamp);
        b.expiresAt = _expiresAt;
        b.status = BountyStatus.OPEN;
        b.bountyType = _bountyType;

        sponsorBounties[msg.sender].push(bountyId);
        activeAdapterBounties[_adapter]++;

        // Mint sponsor points if points contract is set
        if (address(convictionPoints) != address(0)) {
            convictionPoints.mintForSponsor(msg.sender, _bountyAmount);
        }

        emit BountyCreated(bountyId, msg.sender, _adapter, _bountyAmount, _bountyType);
    }

    /// @notice Create a new bounty with UMA staker bonus
    /// @param _adapter Address of the market adapter
    /// @param _conditionId Market/condition identifier
    /// @param _desiredOutcome The outcome index to incentivize (0, 1, 2, etc.)
    /// @param _bountyAmount Base bounty amount
    /// @param _umaBonus Additional bonus for UMA stakers (can be 0)
    /// @param _minStakeRequired Minimum position size required
    /// @param _expiresAt Timestamp when bounty expires
    /// @param _bountyType NEW_POSITION requires new acquisition, HOLDING allows pre-existing
    /// @param _requiresUmaStaker If true, only UMA stakers can claim base bounty
    /// @return bountyId The ID of the created bounty
    function createBountyWithUmaBonus(
        address _adapter,
        bytes32 _conditionId,
        uint256 _desiredOutcome,
        uint256 _bountyAmount,
        uint256 _umaBonus,
        uint256 _minStakeRequired,
        uint64 _expiresAt,
        BountyType _bountyType,
        bool _requiresUmaStaker
    ) external nonReentrant whenNotPaused returns (uint256 bountyId) {
        // Validations
        if (_bountyAmount < MIN_BOUNTY) revert InvalidBountyAmount();
        if (_expiresAt <= block.timestamp) revert InvalidExpiry();
        if (!enabledAdapters[_adapter]) revert AdapterNotEnabled();
        if (_desiredOutcome > type(uint8).max) revert OutcomeIndexTooLarge();

        // Verify the market/condition is valid on the adapter
        IMarketAdapter adapter = IMarketAdapter(_adapter);
        if (!adapter.isMarketSupported(_conditionId)) revert MarketNotSupported();
        if (_desiredOutcome >= adapter.getOutcomeCount(_conditionId)) revert InvalidOutcomeIndex();

        // Calculate total escrow (base + bonus)
        uint256 totalEscrow = _bountyAmount + _umaBonus;

        // Transfer total to escrow
        escrowToken.safeTransferFrom(msg.sender, address(this), totalEscrow);

        // Create bounty
        bountyId = nextBountyId;
        unchecked { ++nextBountyId; }

        Bounty storage b = bounties[bountyId];
        b.bountyAmount = _bountyAmount;
        b.minStakeRequired = _minStakeRequired;
        b.sponsor = msg.sender;
        b.adapter = _adapter;
        b.conditionId = _conditionId;
        b.desiredOutcome = uint8(_desiredOutcome);
        b.createdAt = uint64(block.timestamp);
        b.expiresAt = _expiresAt;
        b.status = BountyStatus.OPEN;
        b.bountyType = _bountyType;
        b.umaBonus = _umaBonus;
        b.requiresUmaStaker = _requiresUmaStaker;

        sponsorBounties[msg.sender].push(bountyId);
        activeAdapterBounties[_adapter]++;

        // Mint sponsor points if points contract is set (based on total value)
        if (address(convictionPoints) != address(0)) {
            convictionPoints.mintForSponsor(msg.sender, totalEscrow);
        }

        emit BountyCreated(bountyId, msg.sender, _adapter, _bountyAmount, _bountyType);
        if (_umaBonus > 0 || _requiresUmaStaker) {
            emit BountyCreatedWithUmaBonus(bountyId, _bountyAmount, _umaBonus, _requiresUmaStaker);
        }
    }

    /// @notice Cancel an open bounty and reclaim funds
    /// @param _bountyId The bounty ID to cancel
    function cancelBounty(uint256 _bountyId) external nonReentrant whenNotPaused {
        Bounty storage bounty = bounties[_bountyId];

        if (bounty.sponsor != msg.sender) revert NotSponsor();
        if (bounty.status != BountyStatus.OPEN) revert BountyNotOpen();

        bounty.status = BountyStatus.CANCELLED;
        activeAdapterBounties[bounty.adapter]--;

        // Return base + UMA bonus
        uint256 totalRefund = bounty.bountyAmount + bounty.umaBonus;
        escrowToken.safeTransfer(msg.sender, totalRefund);

        emit BountyCancelled(_bountyId);
    }

    // ============ Expressor Functions ============

    /// @notice Accept a bounty and commit to taking the position
    /// @param _bountyId The bounty ID to accept
    /// @dev Holder is always msg.sender (for security - prevents claiming with victim's position)
    /// @dev Records holder's current CTF balance to prevent pre-existing position exploit
    /// @dev For NEW_POSITION type, only one active bounty allowed per holder/market/outcome
    function acceptBounty(uint256 _bountyId) external nonReentrant whenNotPaused {
        Bounty storage bounty = bounties[_bountyId];

        if (bounty.status != BountyStatus.OPEN) revert BountyNotOpen();
        if (block.timestamp >= bounty.expiresAt) revert BountyExpiredError();
        if (!allowSelfDealing && bounty.sponsor == msg.sender) {
            revert SelfDealingNotAllowed();
        }

        // SECURITY: Prevent accepting after market has resolved (HOLDING type exploit)
        // Cache storage reads for gas optimization
        address _adapter = bounty.adapter;
        bytes32 _conditionId = bounty.conditionId;
        uint256 _desiredOutcome = bounty.desiredOutcome;

        IMarketAdapter adapter = IMarketAdapter(_adapter);
        if (adapter.isMarketResolved(_conditionId)) revert MarketAlreadyResolved();

        // Holder is always the caller (security: prevents claiming with victim's position)
        address holder = msg.sender;

        // For NEW_POSITION type: only one active bounty per holder/market/outcome
        // This prevents claiming multiple bounties with a single position purchase
        if (bounty.bountyType == BountyType.NEW_POSITION) {
            bytes32 positionKey = keccak256(abi.encodePacked(holder, _conditionId, _desiredOutcome));
            if (activePositionBounty[positionKey] != 0) {
                revert PositionAlreadyCommitted();
            }
            activePositionBounty[positionKey] = _bountyId;
        }

        // Record prior balance to prevent pre-existing position exploit
        // Expressor must acquire NEW tokens after acceptance (for NEW_POSITION type)
        uint256 priorBalance = adapter.getPositionBalance(
            _conditionId,
            holder,
            _desiredOutcome
        );

        bounty.status = BountyStatus.ACCEPTED;
        bounty.expressor = msg.sender;
        bounty.holderAddress = holder;
        bounty.acceptedAt = uint64(block.timestamp);
        // Note: claimableAfter removed (claims require market resolution, not time-based holding)
        bounty.priorBalance = priorBalance;

        expressorBounties[msg.sender].push(_bountyId);

        emit BountyAccepted(_bountyId, msg.sender);
    }

    /// @notice Claim the bounty after market resolves
    /// @dev Requires market resolution - expressor must hold position until resolution
    /// @dev If bounty requires UMA staker, use claimBountyWithAttestation instead
    /// @param _bountyId The bounty ID to claim
    function claimBounty(uint256 _bountyId) external nonReentrant whenNotPaused {
        Bounty storage bounty = bounties[_bountyId];

        if (bounty.expressor != msg.sender) revert NotExpressor();
        if (bounty.status != BountyStatus.ACCEPTED) revert BountyNotAccepted();
        if (block.timestamp > bounty.expiresAt) revert BountyExpiredError();

        // If bounty requires UMA staker, they must use claimBountyWithAttestation
        if (bounty.requiresUmaStaker) revert UmaStakerRequired();

        // Cache storage reads for gas optimization
        address _adapter = bounty.adapter;
        bytes32 _conditionId = bounty.conditionId;
        uint256 _desiredOutcome = bounty.desiredOutcome;
        address _holderAddress = bounty.holderAddress;
        uint256 _bountyAmount = bounty.bountyAmount;

        // Require market to be resolved before claiming
        IMarketAdapter adapter = IMarketAdapter(_adapter);
        if (!adapter.isMarketResolved(_conditionId)) revert MarketNotResolved();

        // Verify position was held through resolution
        _verifyClaimPosition(bounty);

        bounty.status = BountyStatus.COMPLETED;
        bounty.completedAt = uint64(block.timestamp);
        activeAdapterBounties[_adapter]--;

        // Clear the position lock (for NEW_POSITION type)
        if (bounty.bountyType == BountyType.NEW_POSITION) {
            bytes32 positionKey = keccak256(abi.encodePacked(_holderAddress, _conditionId, _desiredOutcome));
            activePositionBounty[positionKey] = 0;
        }

        // Calculate and distribute payout (fee based on expressor's CP tier)
        // Note: UMA bonus stays in escrow if not claimed with attestation
        _distributePayout(_bountyAmount, _bountyId, msg.sender);
    }

    /// @notice Claim bounty with UMA staker attestation (for UMA bonus or UMA-required bounties)
    /// @dev Verifies backend-signed attestation of UMA staker status
    /// @param _bountyId The bounty ID to claim
    /// @param _stakedAmount Amount of UMA staked (from attestation)
    /// @param _attestationTimestamp When attestation was created
    /// @param _expiresAt When attestation expires
    /// @param _signature Backend signature of the attestation
    function claimBountyWithAttestation(
        uint256 _bountyId,
        uint256 _stakedAmount,
        uint256 _attestationTimestamp,
        uint256 _expiresAt,
        bytes calldata _signature
    ) external nonReentrant whenNotPaused {
        Bounty storage bounty = bounties[_bountyId];

        if (bounty.expressor != msg.sender) revert NotExpressor();
        if (bounty.status != BountyStatus.ACCEPTED) revert BountyNotAccepted();
        if (block.timestamp > bounty.expiresAt) revert BountyExpiredError();

        // Verify attestation
        _verifyStakerAttestation(_bountyId, msg.sender, _stakedAmount, _attestationTimestamp, _expiresAt, _signature);

        // Cache storage reads
        address _adapter = bounty.adapter;
        bytes32 _conditionId = bounty.conditionId;
        uint256 _desiredOutcome = bounty.desiredOutcome;
        address _holderAddress = bounty.holderAddress;
        uint256 _bountyAmount = bounty.bountyAmount;
        uint256 _umaBonus = bounty.umaBonus;

        // Require market to be resolved
        IMarketAdapter adapter = IMarketAdapter(_adapter);
        if (!adapter.isMarketResolved(_conditionId)) revert MarketNotResolved();

        // Verify position
        _verifyClaimPosition(bounty);

        bounty.status = BountyStatus.COMPLETED;
        bounty.completedAt = uint64(block.timestamp);
        bounty.umaBonusClaimed = true;
        activeAdapterBounties[_adapter]--;

        // Clear position lock
        if (bounty.bountyType == BountyType.NEW_POSITION) {
            bytes32 positionKey = keccak256(abi.encodePacked(_holderAddress, _conditionId, _desiredOutcome));
            activePositionBounty[positionKey] = 0;
        }

        // Calculate payout for base amount
        (uint256 basePayout, uint256 fee) = _calculatePayout(_bountyAmount, msg.sender);

        // Calculate payout for UMA bonus (same fee rate applies)
        uint256 bonusPayout = 0;
        uint256 bonusFee = 0;
        if (_umaBonus > 0) {
            (bonusPayout, bonusFee) = _calculatePayout(_umaBonus, msg.sender);
        }

        uint256 totalPayout = basePayout + bonusPayout;
        uint256 totalFee = fee + bonusFee;

        escrowToken.safeTransfer(msg.sender, totalPayout);
        if (totalFee > 0) {
            escrowToken.safeTransfer(feeCollector, totalFee);
        }

        // Mint points for total value
        IConvictionPoints cp = convictionPoints;
        if (address(cp) != address(0)) {
            cp.applyDecay(msg.sender);
            cp.mintForExpressor(msg.sender, _bountyAmount + _umaBonus);
        }

        emit BountyCompleted(_bountyId, msg.sender, basePayout, fee);
        if (_umaBonus > 0) {
            emit UmaBonusClaimed(_bountyId, msg.sender, bonusPayout);
        }
    }

    /// @notice Claim only the UMA bonus for an already-completed bounty
    /// @dev For bounties where base was claimed without attestation but UMA bonus remains
    /// @param _bountyId The bounty ID
    /// @param _stakedAmount Amount of UMA staked (from attestation)
    /// @param _attestationTimestamp When attestation was created
    /// @param _expiresAt When attestation expires
    /// @param _signature Backend signature
    function claimUmaBonus(
        uint256 _bountyId,
        uint256 _stakedAmount,
        uint256 _attestationTimestamp,
        uint256 _expiresAt,
        bytes calldata _signature
    ) external nonReentrant whenNotPaused {
        Bounty storage bounty = bounties[_bountyId];

        if (bounty.expressor != msg.sender) revert NotExpressor();
        if (bounty.status != BountyStatus.COMPLETED) revert BountyNotAccepted();
        if (bounty.umaBonusClaimed) revert UmaBonusAlreadyClaimed();
        if (bounty.umaBonus == 0) revert NoUmaBonusAvailable();
        if (block.timestamp > bounty.completedAt + UMA_BONUS_CLAIM_PERIOD) revert UmaBonusClaimExpired();

        // Verify attestation
        _verifyStakerAttestation(_bountyId, msg.sender, _stakedAmount, _attestationTimestamp, _expiresAt, _signature);

        bounty.umaBonusClaimed = true;

        // Calculate and distribute UMA bonus
        (uint256 bonusPayout, uint256 bonusFee) = _calculatePayout(bounty.umaBonus, msg.sender);

        escrowToken.safeTransfer(msg.sender, bonusPayout);
        if (bonusFee > 0) {
            escrowToken.safeTransfer(feeCollector, bonusFee);
        }

        // Mint additional points for bonus
        IConvictionPoints cp = convictionPoints;
        if (address(cp) != address(0)) {
            cp.applyDecay(msg.sender);
            cp.mintForExpressor(msg.sender, bounty.umaBonus);
        }

        emit UmaBonusClaimed(_bountyId, msg.sender, bonusPayout);
    }

    /// @notice Reclaim unclaimed UMA bonus after the claim period expires
    /// @dev Only the sponsor can reclaim, and only after UMA_BONUS_CLAIM_PERIOD post-completion
    /// @param _bountyId The bounty ID
    function reclaimUmaBonus(uint256 _bountyId) external nonReentrant {
        Bounty storage bounty = bounties[_bountyId];

        if (bounty.sponsor != msg.sender) revert NotSponsor();
        if (bounty.status != BountyStatus.COMPLETED) revert UmaBonusNotReclaimable();
        if (bounty.umaBonusClaimed) revert UmaBonusAlreadyClaimed();
        if (bounty.umaBonus == 0) revert NoUmaBonusAvailable();
        if (block.timestamp <= bounty.completedAt + UMA_BONUS_CLAIM_PERIOD) revert UmaBonusNotReclaimable();

        bounty.umaBonusClaimed = true;

        escrowToken.safeTransfer(msg.sender, bounty.umaBonus);

        emit UmaBonusReclaimed(_bountyId, msg.sender, bounty.umaBonus);
    }

    /// @dev Verify a staker attestation signature
    /// @dev Signature binds to: chain, contract, bountyId, staker, amount, timestamp, expiry
    /// @dev minUmaStake is validated separately (not in hash) so admin changes don't invalidate signatures
    function _verifyStakerAttestation(
        uint256 _bountyId,
        address _stakerAddress,
        uint256 _stakedAmount,
        uint256 _timestamp,
        uint256 _expiresAt,
        bytes calldata _signature
    ) internal view {
        if (trustedAttestor == address(0)) revert AttestorNotSet();
        if (block.timestamp > _expiresAt) revert AttestationExpired();
        if (_stakedAmount < minUmaStake) revert InsufficientStake();

        // Recreate the message hash (must match backend's createAttestationMessage)
        // Uses abi.encode (not encodePacked) to prevent hash collision attacks
        // Includes chainId + address(this) + bountyId to prevent replay across chains/contracts/bounties
        bytes32 messageHash = keccak256(
            abi.encode(
                "UMA_STAKER_ATTESTATION",
                block.chainid,
                address(this),
                _bountyId,
                _stakerAddress,
                _stakedAmount,
                true, // isQualified
                _timestamp,
                _expiresAt
            )
        );

        // Convert to Ethereum signed message hash (EIP-191)
        bytes32 ethSignedHash = MessageHashUtils.toEthSignedMessageHash(messageHash);

        // Recover signer
        address signer = ECDSA.recover(ethSignedHash, _signature);
        if (signer != trustedAttestor) revert InvalidAttestation();
    }

    /// @dev Internal function to verify position was held through resolution
    /// @dev Market resolution is already verified in claimBounty before this is called
    function _verifyClaimPosition(Bounty storage bounty) internal view {
        IMarketAdapter adapter = IMarketAdapter(bounty.adapter);

        // Verify position exists at claim time (must have held through resolution)
        (bool valid, uint256 currentBalance) = adapter.verifyPosition(
            bounty.conditionId,
            bounty.holderAddress,
            bounty.desiredOutcome,
            bounty.minStakeRequired
        );

        if (!valid) revert PositionNotValid();

        // Check position delta for NEW_POSITION type
        if (bounty.bountyType == BountyType.NEW_POSITION) {
            if (currentBalance < bounty.priorBalance + bounty.minStakeRequired) {
                revert InsufficientNewPosition();
            }
        }
    }

    /// @dev Internal function to distribute payout
    /// @notice SECURITY: This function makes external calls to trusted contracts only.
    ///         The bounty status MUST be updated to COMPLETED before calling this function.
    ///         The caller MUST have the nonReentrant modifier.
    ///         ConvictionPoints is a protocol-owned contract that cannot re-enter.
    /// @param bountyAmount The total bounty amount
    /// @param bountyId The bounty ID for event emission
    /// @param expressor The expressor address (used for tier-based fee calculation)
    function _distributePayout(uint256 bountyAmount, uint256 bountyId, address expressor) internal {
        // Cache ConvictionPoints check (gas optimization)
        IConvictionPoints cp = convictionPoints;
        bool hasPoints = address(cp) != address(0);

        // Apply decay before checking balance for fee tier (if points enabled)
        if (hasPoints) {
            cp.applyDecay(expressor);
        }

        (uint256 payout, uint256 fee) = _calculatePayout(bountyAmount, expressor);

        escrowToken.safeTransfer(expressor, payout);
        if (fee > 0) {
            escrowToken.safeTransfer(feeCollector, fee);
        }

        // Mint expressor points if points contract is set
        if (hasPoints) {
            cp.mintForExpressor(expressor, bountyAmount);
        }

        emit BountyCompleted(bountyId, expressor, payout, fee);
    }

    // ============ Expiry Functions ============

    /// @notice Mark a bounty as expired and return funds to sponsor
    /// @param _bountyId The bounty ID to expire
    function expireBounty(uint256 _bountyId) external nonReentrant {
        Bounty storage bounty = bounties[_bountyId];

        // Cache storage reads
        BountyStatus _status = bounty.status;
        uint64 _expiresAt = bounty.expiresAt;

        // Can expire if:
        // 1. OPEN and past expiresAt
        // 2. ACCEPTED and past expiresAt (expressor didn't claim in time)
        bool canExpire = false;
        bool wasAccepted = false;

        if (_status == BountyStatus.OPEN && block.timestamp > _expiresAt) {
            canExpire = true;
        } else if (_status == BountyStatus.ACCEPTED && block.timestamp > _expiresAt) {
            canExpire = true;
            wasAccepted = true;
        }

        if (!canExpire) revert NotYetExpired();

        // Cache more storage reads
        address _adapter = bounty.adapter;
        address _sponsor = bounty.sponsor;
        uint256 _bountyAmount = bounty.bountyAmount;
        uint256 _umaBonus = bounty.umaBonus;

        bounty.status = BountyStatus.EXPIRED;
        activeAdapterBounties[_adapter]--;

        // Clear the position lock if bounty was accepted (for NEW_POSITION type)
        if (wasAccepted && bounty.bountyType == BountyType.NEW_POSITION) {
            bytes32 positionKey = keccak256(abi.encodePacked(bounty.holderAddress, bounty.conditionId, uint256(bounty.desiredOutcome)));
            activePositionBounty[positionKey] = 0;
        }

        // Return base + UMA bonus to sponsor
        uint256 totalRefund = _bountyAmount + _umaBonus;
        escrowToken.safeTransfer(_sponsor, totalRefund);

        emit BountyExpired(_bountyId);
    }

    // ============ View Functions ============

    /// @notice Get the fee rate for a user based on their CP balance
    /// @param _user The user address
    /// @return feeRate Fee rate in basis points
    function getFeeRate(address _user) public view returns (uint256 feeRate) {
        // If no points contract set, return base rate
        if (address(convictionPoints) == address(0)) {
            return FEE_BASE;
        }

        uint256 cpBalance = convictionPoints.balanceOf(_user);

        if (cpBalance >= TIER_BITCOIN) return FEE_BITCOIN;
        if (cpBalance >= TIER_DIAMOND) return FEE_DIAMOND;
        if (cpBalance >= TIER_PLATINUM) return FEE_PLATINUM;
        if (cpBalance >= TIER_GOLD) return FEE_GOLD;
        if (cpBalance >= TIER_SILVER) return FEE_SILVER;
        if (cpBalance >= TIER_BRONZE) return FEE_BRONZE;
        return FEE_BASE;
    }

    /// @notice Get the fee tier name for a user
    /// @param _user The user address
    /// @return tierName The tier name
    function getFeeTier(address _user) external view returns (string memory tierName) {
        uint256 feeRate = getFeeRate(_user);

        if (feeRate == FEE_BITCOIN) return "Bitcoin";
        if (feeRate == FEE_DIAMOND) return "Diamond";
        if (feeRate == FEE_PLATINUM) return "Platinum";
        if (feeRate == FEE_GOLD) return "Gold";
        if (feeRate == FEE_SILVER) return "Silver";
        if (feeRate == FEE_BRONZE) return "Bronze";
        return "Base";
    }

    /// @notice Get bounty details
    /// @param _bountyId The bounty ID
    /// @return The bounty struct
    function getBounty(uint256 _bountyId) external view returns (Bounty memory) {
        return bounties[_bountyId];
    }

    /// @notice Get all bounty IDs for a sponsor
    /// @param _sponsor The sponsor address
    /// @return Array of bounty IDs
    function getSponsorBounties(address _sponsor) external view returns (uint256[] memory) {
        return sponsorBounties[_sponsor];
    }

    /// @notice Get all bounty IDs for an expressor
    /// @param _expressor The expressor address
    /// @return Array of bounty IDs
    function getExpressorBounties(address _expressor) external view returns (uint256[] memory) {
        return expressorBounties[_expressor];
    }

    /// @notice Calculate the payout for a bounty amount (base rate)
    /// @param _bountyAmount The bounty amount
    /// @return payout The amount expressor receives
    /// @return fee The protocol fee
    function calculatePayout(uint256 _bountyAmount)
        external
        view
        returns (uint256 payout, uint256 fee)
    {
        return _calculatePayout(_bountyAmount, address(0));
    }

    /// @notice Calculate the payout for a bounty amount with user's tier
    /// @param _bountyAmount The bounty amount
    /// @param _user The user to calculate fee for (tier-based)
    /// @return payout The amount expressor receives
    /// @return fee The protocol fee
    function calculatePayoutForUser(uint256 _bountyAmount, address _user)
        external
        view
        returns (uint256 payout, uint256 fee)
    {
        return _calculatePayout(_bountyAmount, _user);
    }

    /// @notice Internal payout calculation with tier-based fees
    /// @param _bountyAmount The bounty amount
    /// @param _user The user (address(0) for base rate)
    function _calculatePayout(uint256 _bountyAmount, address _user)
        internal
        view
        returns (uint256 payout, uint256 fee)
    {
        uint256 feeRate = _user == address(0) ? FEE_BASE : getFeeRate(_user);
        fee = (_bountyAmount * feeRate) / 10000;
        payout = _bountyAmount - fee;
    }

    /// @notice Get bounties by status (paginated)
    /// @param _status The bounty status to filter by
    /// @param _offset The starting bounty ID offset
    /// @param _limit Maximum number of results to return
    /// @return bountyIds Array of matching bounty IDs
    function getBountiesByStatus(BountyStatus _status, uint256 _offset, uint256 _limit)
        external view returns (uint256[] memory bountyIds)
    {
        uint256 count = 0;
        uint256[] memory temp = new uint256[](_limit);
        uint256 maxBountyId = nextBountyId; // Cache storage read

        for (uint256 i = _offset + 1; i < maxBountyId && count < _limit; ) {
            if (bounties[i].status == _status) {
                temp[count] = i;
                unchecked { ++count; }
            }
            unchecked { ++i; }
        }

        bountyIds = new uint256[](count);
        for (uint256 i = 0; i < count; ) {
            bountyIds[i] = temp[i];
            unchecked { ++i; }
        }
    }

    /// @notice Get bounties by adapter (paginated)
    /// @param _adapter The adapter address to filter by
    /// @param _offset The starting bounty ID offset
    /// @param _limit Maximum number of results to return
    /// @return bountyIds Array of matching bounty IDs
    function getBountiesByAdapter(address _adapter, uint256 _offset, uint256 _limit)
        external view returns (uint256[] memory bountyIds)
    {
        uint256 count = 0;
        uint256[] memory temp = new uint256[](_limit);
        uint256 maxBountyId = nextBountyId; // Cache storage read

        for (uint256 i = _offset + 1; i < maxBountyId && count < _limit; ) {
            if (bounties[i].adapter == _adapter) {
                temp[count] = i;
                unchecked { ++count; }
            }
            unchecked { ++i; }
        }

        bountyIds = new uint256[](count);
        for (uint256 i = 0; i < count; ) {
            bountyIds[i] = temp[i];
            unchecked { ++i; }
        }
    }

    /// @notice Check if a bounty can be claimed
    /// @param _bountyId The bounty ID
    /// @return canClaimBounty Whether the bounty can be claimed
    /// @return reason The reason if it cannot be claimed
    function canClaim(uint256 _bountyId) external view returns (bool canClaimBounty, string memory reason) {
        Bounty memory bounty = bounties[_bountyId];

        if (bounty.status != BountyStatus.ACCEPTED) return (false, "Not accepted");
        if (block.timestamp > bounty.expiresAt) return (false, "Bounty expired");

        // Check if market is resolved (required for claiming)
        IMarketAdapter adapter = IMarketAdapter(bounty.adapter);
        if (!adapter.isMarketResolved(bounty.conditionId)) return (false, "Market not resolved");

        return (true, "");
    }

    // ============ Admin Functions ============

    /// @notice Enable or disable a market adapter
    /// @param _adapter The adapter address
    /// @param _enabled Whether to enable or disable
    function setAdapterEnabled(address _adapter, bool _enabled) external onlyOwner {
        if (!_enabled && activeAdapterBounties[_adapter] > 0) {
            revert AdapterHasActiveBounties();
        }
        enabledAdapters[_adapter] = _enabled;
        emit AdapterEnabled(_adapter, _enabled);
    }

    /// @notice Update whether sponsors can accept their own bounties
    /// @param _allow Whether to allow self-dealing
    function setAllowSelfDealing(bool _allow) external onlyOwner {
        allowSelfDealing = _allow;
        emit SelfDealingPolicyUpdated(_allow);
    }

    /// @notice Update the fee collector address
    /// @param _newCollector New fee collector address
    function setFeeCollector(address _newCollector) external onlyOwner {
        if (_newCollector == address(0)) revert ZeroAddress();
        emit FeeCollectorUpdated(feeCollector, _newCollector);
        feeCollector = _newCollector;
    }

    /// @notice Set or update the Conviction Points contract
    /// @param _convictionPoints Address of ConvictionPoints contract (address(0) to disable)
    function setConvictionPoints(address _convictionPoints) external onlyOwner {
        emit ConvictionPointsUpdated(address(convictionPoints), _convictionPoints);
        convictionPoints = IConvictionPoints(_convictionPoints);
    }

    // ============ UMA Admin Functions ============

    /// @notice Set the trusted attestor address (backend signing key)
    /// @param _attestor The attestor address (cannot be zero)
    function setTrustedAttestor(address _attestor) external onlyOwner {
        if (_attestor == address(0)) revert ZeroAddress();
        emit TrustedAttestorUpdated(trustedAttestor, _attestor);
        trustedAttestor = _attestor;
    }

    /// @notice Set the minimum UMA stake required for bonus eligibility
    /// @param _minStake Minimum stake in wei (18 decimals)
    function setMinUmaStake(uint256 _minStake) external onlyOwner {
        emit MinUmaStakeUpdated(minUmaStake, _minStake);
        minUmaStake = _minStake;
    }

    /// @notice Check if a user can claim UMA bonus for a bounty
    /// @param _bountyId The bounty ID
    /// @return canClaimBonus Whether the UMA bonus can be claimed
    /// @return reason The reason if it cannot be claimed
    function canClaimUmaBonus(uint256 _bountyId) external view returns (bool canClaimBonus, string memory reason) {
        Bounty memory bounty = bounties[_bountyId];

        if (bounty.umaBonus == 0) return (false, "No UMA bonus on this bounty");
        if (bounty.umaBonusClaimed) return (false, "UMA bonus already claimed");
        if (bounty.status != BountyStatus.COMPLETED) return (false, "Bounty not completed");
        if (trustedAttestor == address(0)) return (false, "Attestor not set");
        if (block.timestamp > bounty.completedAt + UMA_BONUS_CLAIM_PERIOD) return (false, "Claim period expired");

        return (true, "");
    }

    /// @notice Get bounty info with UMA details
    /// @param _bountyId The bounty ID
    /// @return bountyAmount Base bounty amount
    /// @return umaBonus UMA bonus amount
    /// @return requiresUmaStaker Whether UMA staker verification is required
    /// @return umaBonusClaimed Whether UMA bonus has been claimed
    function getBountyUmaInfo(uint256 _bountyId) external view returns (
        uint256 bountyAmount,
        uint256 umaBonus,
        bool requiresUmaStaker,
        bool umaBonusClaimed
    ) {
        Bounty memory bounty = bounties[_bountyId];
        return (bounty.bountyAmount, bounty.umaBonus, bounty.requiresUmaStaker, bounty.umaBonusClaimed);
    }

    // ============ Emergency Functions ============

    /// @notice Pause the contract in case of emergency
    /// @dev Only owner can call. Pauses createBounty, acceptBounty, claimBounty, cancelBounty
    function pause() external onlyOwner {
        _pause();
    }

    /// @notice Unpause the contract
    /// @dev Only owner can call
    function unpause() external onlyOwner {
        _unpause();
    }

    /// @notice Rescue tokens accidentally sent to the contract
    /// @dev Only owner can call. Cannot be used to steal actively escrowed funds - use responsibly.
    /// @param _token Address of the token to rescue
    /// @param _to Address to send rescued tokens to
    /// @param _amount Amount to rescue
    function rescueTokens(address _token, address _to, uint256 _amount) external onlyOwner {
        if (_to == address(0)) revert ZeroAddress();
        IERC20(_token).safeTransfer(_to, _amount);
        emit TokensRescued(_token, _to, _amount);
    }
}
