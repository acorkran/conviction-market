// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title IMarketAdapter
/// @notice Interface for prediction market position verification adapters
/// @dev Implement this interface for each supported prediction market
interface IMarketAdapter {
    /// @notice Verify that an address holds a position meeting requirements
    /// @param conditionId The market/condition identifier
    /// @param holder The address to verify (may be EOA or proxy wallet)
    /// @param outcomeIndex The outcome index (0 for first outcome, 1 for second, etc.)
    /// @param minAmount Minimum position size required
    /// @return valid Whether the position meets requirements
    /// @return balance The actual position balance
    function verifyPosition(
        bytes32 conditionId,
        address holder,
        uint256 outcomeIndex,
        uint256 minAmount
    ) external view returns (bool valid, uint256 balance);

    /// @notice Get the position balance for a holder
    /// @param conditionId The market/condition identifier
    /// @param holder The address to query
    /// @param outcomeIndex The outcome index (0 for first outcome, 1 for second, etc.)
    /// @return The position balance
    function getPositionBalance(
        bytes32 conditionId,
        address holder,
        uint256 outcomeIndex
    ) external view returns (uint256);

    /// @notice Check if a market/condition is supported by this adapter
    /// @param conditionId The market/condition identifier
    /// @return Whether the market is supported
    function isMarketSupported(bytes32 conditionId) external view returns (bool);

    /// @notice Get the name of the prediction market this adapter supports
    /// @return The market name (e.g., "Polymarket", "Kalshi")
    function marketName() external pure returns (string memory);

    /// @notice Check if a market/condition has been resolved
    /// @param conditionId The market/condition identifier
    /// @return Whether the market is resolved
    function isMarketResolved(bytes32 conditionId) external view returns (bool);

    /// @notice Get number of outcomes for a market (2 for binary, more for multi-outcome)
    /// @param conditionId The market/condition identifier
    /// @return Number of possible outcomes
    function getOutcomeCount(bytes32 conditionId) external view returns (uint256);
}
