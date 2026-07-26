// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "@openzeppelin/contracts-upgradeable/token/ERC20/ERC20Upgradeable.sol";
import "@openzeppelin/contracts-upgradeable/access/OwnableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/UUPSUpgradeable.sol";

/// @title ConvictionPoints
/// @notice Soulbound loyalty points with streak multipliers for Conviction Market
/// @dev UUPS upgradeable for future improvements
/// @dev TRUST ASSUMPTIONS: This contract is called by ConvictionMarket/Pool/Shop contracts.
///      Those contracts use nonReentrant guards, so callbacks from this contract cannot re-enter them.
///      This contract does NOT have a receive() or fallback() function - ETH transfers will revert.
contract ConvictionPoints is ERC20Upgradeable, OwnableUpgradeable, UUPSUpgradeable {

    // ============ Constants ============

    uint256 public constant STREAK_WINDOW = 7 days;        // Max gap to maintain streak (extended for pool-based model)
    uint256 public constant STREAK_RESET_THRESHOLD = 7 days;

    // Tier CP multipliers for pool-based claims (scaled by 100)
    // Tier 0 (True Believer): 2x, Tier 1 (Early Adopter): 1.5x, Tier 2 (Late Joiner): 1.25x, Tier 3 (Last Minute): 1x
    uint256 public constant TIER_0_MULTIPLIER = 200;
    uint256 public constant TIER_1_MULTIPLIER = 150;
    uint256 public constant TIER_2_MULTIPLIER = 125;
    uint256 public constant TIER_3_MULTIPLIER = 100;

    // Decay constants: 5% per 30 days
    uint256 public constant DECAY_RATE_BPS = 500;          // 5% in basis points
    uint256 public constant DECAY_PERIOD = 30 days;

    // ============ State ============

    /// @notice Addresses authorized to mint/burn points
    mapping(address => bool) public minters;

    /// @notice Track first activity for bonus eligibility
    mapping(address => bool) public hasReceivedFirstBonus;

    /// @notice Last activity timestamp per user (for streak calculation)
    mapping(address => uint256) public lastActivityAt;

    /// @notice Current streak count per user (in days)
    mapping(address => uint256) public streakDays;

    /// @notice Last decay application timestamp per user
    mapping(address => uint256) public lastDecayAt;

    /// @notice Base points rate (points per USDC, scaled - 1e18 = 1 point per 1 USDC)
    uint256 public baseRate;

    /// @notice First-time bonus amount
    uint256 public firstBonusAmount;

    // ============ Events ============

    event MinterUpdated(address indexed minter, bool authorized);
    event PointsMinted(address indexed to, uint256 amount, uint256 streakMultiplier, string reason);
    event PointsBurned(address indexed from, uint256 amount, string reason);
    event StreakUpdated(address indexed user, uint256 newStreak, uint256 multiplier);
    event RatesUpdated(uint256 baseRate, uint256 firstBonus);
    event DecayApplied(address indexed user, uint256 amount, uint256 periodsElapsed);

    // ============ Errors ============

    error NotAuthorizedMinter();
    error SoulboundNonTransferable();

    /// @custom:oz-upgrades-unsafe-allow constructor
    constructor() {
        _disableInitializers();
    }

    /// @notice Initialize the contract (proxy pattern)
    function initialize(address _owner) external initializer {
        __ERC20_init("Conviction Points", "CP");
        __Ownable_init(_owner);

        // Base rate: 1 CP per $1 USDC (before multiplier)
        baseRate = 1e18;
        firstBonusAmount = 100e18; // 100 CP first-time bonus
    }

    // ============ SOULBOUND OVERRIDES ============

    /// @notice Transfers are disabled - points are soulbound
    function transfer(address, uint256) public pure override returns (bool) {
        revert SoulboundNonTransferable();
    }

    /// @notice Transfers are disabled - points are soulbound
    function transferFrom(address, address, uint256) public pure override returns (bool) {
        revert SoulboundNonTransferable();
    }

    /// @notice Approvals are disabled - points are soulbound
    function approve(address, uint256) public pure override returns (bool) {
        revert SoulboundNonTransferable();
    }

    // ============ STREAK LOGIC ============

    /// @notice Calculate streak multiplier (1x to 4x)
    /// @param streakCount Current streak in days
    /// @return multiplier Multiplier scaled by 100 (100 = 1x, 400 = 4x)
    function getStreakMultiplier(uint256 streakCount) external pure returns (uint256 multiplier) {
        return _getStreakMultiplierInternal(streakCount);
    }

    /// @dev Internal streak multiplier calculation
    function _getStreakMultiplierInternal(uint256 streakCount) internal pure returns (uint256) {
        if (streakCount >= 7) return 400; // 4x
        if (streakCount >= 5) return 300; // 3x
        if (streakCount >= 3) return 200; // 2x
        return 100; // 1x
    }

    /// @notice Update user's streak based on activity
    /// @param user Address to update
    /// @return newStreak Updated streak count
    /// @return multiplier Current multiplier (scaled by 100)
    function _updateStreak(address user) internal returns (uint256 newStreak, uint256 multiplier) {
        uint256 lastActivity = lastActivityAt[user];
        uint256 currentTime = block.timestamp;

        if (lastActivity == 0) {
            // First activity ever
            newStreak = 1;
        } else {
            uint256 timeSinceLastActivity;
            unchecked { timeSinceLastActivity = currentTime - lastActivity; }

            if (timeSinceLastActivity <= STREAK_WINDOW) {
                // Within window - check if new activity period (at least 1 day to prevent gaming)
                if (timeSinceLastActivity >= 1 days) {
                    unchecked { newStreak = streakDays[user] + 1; }
                } else {
                    // Same day activity - keep streak but don't increment
                    newStreak = streakDays[user];
                    if (newStreak == 0) newStreak = 1;
                }
            } else {
                // Missed the window - reset streak
                newStreak = 1;
            }
        }

        streakDays[user] = newStreak;
        lastActivityAt[user] = currentTime;
        multiplier = _getStreakMultiplierInternal(newStreak);

        emit StreakUpdated(user, newStreak, multiplier);
    }

    /// @notice Get user's current streak info (view function)
    /// @param user Address to check
    /// @return currentStreak Current streak count
    /// @return multiplier Current multiplier (scaled by 100)
    /// @return isActive Whether streak is still active (within window)
    function getStreakInfo(address user) external view returns (
        uint256 currentStreak,
        uint256 multiplier,
        bool isActive
    ) {
        uint256 lastActivity = lastActivityAt[user];

        if (lastActivity == 0) {
            return (0, 100, false);
        }

        uint256 timeSinceLastActivity;
        unchecked { timeSinceLastActivity = block.timestamp - lastActivity; }
        isActive = timeSinceLastActivity <= STREAK_WINDOW;

        if (isActive) {
            currentStreak = streakDays[user];
        } else {
            currentStreak = 0; // Would reset on next activity
        }

        multiplier = _getStreakMultiplierInternal(currentStreak);
    }

    // ============ DECAY LOGIC ============

    /// @notice Apply decay to a user's balance (5% per 30-day period)
    /// @param user Address to apply decay to
    /// @return decayAmount Amount of points decayed (0 if none)
    function applyDecay(address user) public returns (uint256 decayAmount) {
        uint256 lastDecay = lastDecayAt[user];

        // First interaction - initialize decay timestamp
        if (lastDecay == 0) {
            lastDecayAt[user] = block.timestamp;
            return 0;
        }

        uint256 elapsed;
        unchecked { elapsed = block.timestamp - lastDecay; }

        // No decay if less than one period has passed
        if (elapsed < DECAY_PERIOD) {
            return 0;
        }

        // Calculate number of complete decay periods
        uint256 periods;
        unchecked { periods = elapsed / DECAY_PERIOD; }

        uint256 balance = super.balanceOf(user);
        if (balance == 0) {
            lastDecayAt[user] = block.timestamp;
            return 0;
        }

        // Calculate decay: 5% per period (compounding would be complex, use simple)
        unchecked { decayAmount = (balance * DECAY_RATE_BPS * periods) / 10000; }

        // Cap decay at balance
        if (decayAmount > balance) {
            decayAmount = balance;
        }

        if (decayAmount > 0) {
            _burn(user, decayAmount);
            emit DecayApplied(user, decayAmount, periods);
        }

        // Update last decay timestamp
        lastDecayAt[user] = block.timestamp;
    }

    /// @notice Get pending decay amount for a user (view function)
    /// @param user Address to check
    /// @return pendingDecay Amount that would be decayed if applyDecay were called
    /// @return periodsElapsed Number of complete decay periods since last decay
    function getPendingDecay(address user) external view returns (uint256 pendingDecay, uint256 periodsElapsed) {
        uint256 lastDecay = lastDecayAt[user];

        if (lastDecay == 0) {
            return (0, 0);
        }

        uint256 elapsed;
        unchecked { elapsed = block.timestamp - lastDecay; }
        if (elapsed < DECAY_PERIOD) {
            return (0, 0);
        }

        unchecked { periodsElapsed = elapsed / DECAY_PERIOD; }
        uint256 balance = super.balanceOf(user);

        unchecked { pendingDecay = (balance * DECAY_RATE_BPS * periodsElapsed) / 10000; }
        if (pendingDecay > balance) {
            pendingDecay = balance;
        }
    }

    // ============ MINTING ============

    modifier onlyMinter() {
        if (!minters[msg.sender]) revert NotAuthorizedMinter();
        _;
    }

    /// @notice Mint points to a user with streak multiplier
    /// @param to Recipient address
    /// @param baseAmount Base amount before multiplier
    /// @param reason Description for event logging
    function mint(address to, uint256 baseAmount, string calldata reason) external onlyMinter {
        // Apply decay before minting new points
        applyDecay(to);

        (, uint256 multiplier) = _updateStreak(to);

        uint256 finalAmount;
        unchecked { finalAmount = (baseAmount * multiplier) / 100; }

        // First-time bonus (not affected by multiplier)
        if (!hasReceivedFirstBonus[to] && firstBonusAmount > 0) {
            hasReceivedFirstBonus[to] = true;
            unchecked { finalAmount += firstBonusAmount; }
        }

        _mint(to, finalAmount);
        emit PointsMinted(to, finalAmount, multiplier, reason);
    }

    /// @notice Mint points for sponsor (creating bounty)
    /// @param sponsor Address of the sponsor
    /// @param bountyAmountUSDC Bounty amount in USDC (6 decimals)
    function mintForSponsor(address sponsor, uint256 bountyAmountUSDC) external onlyMinter {
        // Apply decay before minting new points
        applyDecay(sponsor);

        // Cache baseRate for gas
        uint256 _baseRate = baseRate;
        uint256 basePoints;
        unchecked { basePoints = (bountyAmountUSDC * _baseRate) / 1e6; }

        (, uint256 multiplier) = _updateStreak(sponsor);
        uint256 finalAmount;
        unchecked { finalAmount = (basePoints * multiplier) / 100; }

        // First-time bonus
        uint256 _firstBonusAmount = firstBonusAmount;
        if (!hasReceivedFirstBonus[sponsor] && _firstBonusAmount > 0) {
            hasReceivedFirstBonus[sponsor] = true;
            unchecked { finalAmount += _firstBonusAmount; }
        }

        _mint(sponsor, finalAmount);
        emit PointsMinted(sponsor, finalAmount, multiplier, "sponsor_bounty");
    }

    /// @notice Mint points for expressor (claiming bounty)
    /// @param expressor Address of the expressor
    /// @param bountyAmountUSDC Bounty amount in USDC (6 decimals)
    function mintForExpressor(address expressor, uint256 bountyAmountUSDC) external onlyMinter {
        // Apply decay before minting new points
        applyDecay(expressor);

        // Cache baseRate for gas
        uint256 _baseRate = baseRate;
        uint256 basePoints;
        unchecked { basePoints = (bountyAmountUSDC * _baseRate) / 1e6; }

        (, uint256 multiplier) = _updateStreak(expressor);
        uint256 finalAmount;
        unchecked { finalAmount = (basePoints * multiplier) / 100; }

        // First-time bonus
        uint256 _firstBonusAmount = firstBonusAmount;
        if (!hasReceivedFirstBonus[expressor] && _firstBonusAmount > 0) {
            hasReceivedFirstBonus[expressor] = true;
            unchecked { finalAmount += _firstBonusAmount; }
        }

        _mint(expressor, finalAmount);
        emit PointsMinted(expressor, finalAmount, multiplier, "expressor_claim");
    }

    /// @notice Mint points for expressor with tier-based multiplier (for ConvictionPool claims)
    /// @param expressor Address of the expressor
    /// @param payoutAmountUSDC Payout amount in USDC (6 decimals)
    /// @param tier The expressor's tier (0-3) - earlier = higher multiplier
    function mintForExpressorWithTier(address expressor, uint256 payoutAmountUSDC, uint8 tier) external onlyMinter {
        // Apply decay before minting new points
        applyDecay(expressor);

        // Cache baseRate for gas
        uint256 _baseRate = baseRate;
        uint256 basePoints;
        unchecked { basePoints = (payoutAmountUSDC * _baseRate) / 1e6; }

        // Get tier multiplier (rewards early conviction)
        uint256 tierMultiplier = _getTierMultiplierInternal(tier);

        // Also apply streak multiplier
        (, uint256 streakMultiplier) = _updateStreak(expressor);

        // Apply both multipliers: tier rewards early joining, streak rewards consistent activity
        // Combined: basePoints * tierMultiplier * streakMultiplier / 10000
        uint256 finalAmount;
        unchecked { finalAmount = (basePoints * tierMultiplier * streakMultiplier) / 10000; }

        // First-time bonus
        uint256 _firstBonusAmount = firstBonusAmount;
        if (!hasReceivedFirstBonus[expressor] && _firstBonusAmount > 0) {
            hasReceivedFirstBonus[expressor] = true;
            unchecked { finalAmount += _firstBonusAmount; }
        }

        _mint(expressor, finalAmount);
        emit PointsMinted(expressor, finalAmount, tierMultiplier, "expressor_pool_claim");
    }

    /// @notice Get the CP multiplier for a given tier
    /// @param tier Tier index (0-3)
    /// @return multiplier Multiplier scaled by 100 (200 = 2x, 100 = 1x)
    function getTierMultiplier(uint8 tier) external pure returns (uint256 multiplier) {
        return _getTierMultiplierInternal(tier);
    }

    /// @dev Internal tier multiplier - uses constant array indexing for gas optimization
    function _getTierMultiplierInternal(uint8 tier) internal pure returns (uint256) {
        // Unrolled if-chain (equivalent to array but cheaper for 4 elements)
        if (tier == 0) return TIER_0_MULTIPLIER;      // 2x - True Believer
        if (tier == 1) return TIER_1_MULTIPLIER;      // 1.5x - Early Adopter
        if (tier == 2) return TIER_2_MULTIPLIER;      // 1.25x - Late Joiner
        return TIER_3_MULTIPLIER;                      // 1x - Last Minute
    }

    // ============ BURNING (for redemption) ============

    /// @notice Burn points from a user (only authorized minters - shop contract)
    /// @param from Address to burn from
    /// @param amount Amount of points to burn
    /// @param reason Description for event logging
    function burn(address from, uint256 amount, string calldata reason) external onlyMinter {
        _burn(from, amount);
        emit PointsBurned(from, amount, reason);
    }

    // ============ ADMIN ============

    /// @notice Set minter authorization
    function setMinter(address minter, bool authorized) external onlyOwner {
        minters[minter] = authorized;
        emit MinterUpdated(minter, authorized);
    }

    /// @notice Update rates
    function setRates(uint256 _baseRate, uint256 _firstBonusAmount) external onlyOwner {
        baseRate = _baseRate;
        firstBonusAmount = _firstBonusAmount;
        emit RatesUpdated(_baseRate, _firstBonusAmount);
    }

    // ============ UPGRADE ============

    /// @notice Authorize upgrade (only owner)
    function _authorizeUpgrade(address newImplementation) internal override onlyOwner {}

    /// @notice Get current version
    function version() external pure returns (string memory) {
        return "4.0.0";  // Added tier-based multipliers and 7-day streak window
    }
}
