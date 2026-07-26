// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title IConvictionPoints
/// @notice Interface for the ConvictionPoints soulbound loyalty token
/// @dev Used by ConvictionMarket, ConvictionPool, and ConvictionShop
interface IConvictionPoints {
    // ============ Minting ============

    /// @notice Mint points for a sponsor creating a bounty
    /// @param sponsor Address of the sponsor
    /// @param bountyAmountUSDC Bounty amount in USDC (6 decimals)
    function mintForSponsor(address sponsor, uint256 bountyAmountUSDC) external;

    /// @notice Mint points for an expressor claiming a bounty
    /// @param expressor Address of the expressor
    /// @param bountyAmountUSDC Bounty amount in USDC (6 decimals)
    function mintForExpressor(address expressor, uint256 bountyAmountUSDC) external;

    /// @notice Mint points for an expressor with tier-based multiplier (for pools)
    /// @param expressor Address of the expressor
    /// @param payoutAmountUSDC Payout amount in USDC (6 decimals)
    /// @param tier The expressor's tier (0-3)
    function mintForExpressorWithTier(address expressor, uint256 payoutAmountUSDC, uint8 tier) external;

    /// @notice Generic mint with custom reason
    /// @param to Recipient address
    /// @param baseAmount Base amount before multiplier
    /// @param reason Description for event logging
    function mint(address to, uint256 baseAmount, string calldata reason) external;

    // ============ Burning ============

    /// @notice Burn points from a user (for redemption)
    /// @param from Address to burn from
    /// @param amount Amount of points to burn
    /// @param reason Description for event logging
    function burn(address from, uint256 amount, string calldata reason) external;

    // ============ Decay ============

    /// @notice Apply decay to a user's balance
    /// @param user Address to apply decay to
    /// @return decayAmount Amount of points decayed
    function applyDecay(address user) external returns (uint256 decayAmount);

    // ============ View Functions ============

    /// @notice Get the balance of an account
    /// @param account Address to check
    /// @return Balance of the account
    function balanceOf(address account) external view returns (uint256);

    /// @notice Get pending decay amount for a user
    /// @param user Address to check
    /// @return pendingDecay Amount that would be decayed
    /// @return periodsElapsed Number of complete decay periods
    function getPendingDecay(address user) external view returns (uint256 pendingDecay, uint256 periodsElapsed);

    /// @notice Get user's current streak info
    /// @param user Address to check
    /// @return currentStreak Current streak count
    /// @return multiplier Current multiplier (scaled by 100)
    /// @return isActive Whether streak is still active
    function getStreakInfo(address user) external view returns (
        uint256 currentStreak,
        uint256 multiplier,
        bool isActive
    );

    /// @notice Get the streak multiplier for a given streak count
    /// @param streakCount Current streak in days
    /// @return multiplier Multiplier scaled by 100
    function getStreakMultiplier(uint256 streakCount) external pure returns (uint256 multiplier);

    /// @notice Get the CP multiplier for a given tier
    /// @param tier Tier index (0-3)
    /// @return multiplier Multiplier scaled by 100
    function getTierMultiplier(uint8 tier) external pure returns (uint256 multiplier);
}
