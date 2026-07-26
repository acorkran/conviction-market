// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

/// @title IConditionalTokens
/// @notice Interface for Gnosis Conditional Token Framework (CTF)
/// @dev Used by Polymarket for position tokens (ERC-1155)
/// @dev Deployed on Polygon at 0x4D97DCd97eC945f40cF65F87097ACe5EA0476045
interface IConditionalTokens {
    /// @notice Get the balance of a position for an account
    /// @param owner The address to query
    /// @param positionId The position ID (derived from collateral + collectionId)
    /// @return The balance of the position
    function balanceOf(address owner, uint256 positionId) external view returns (uint256);

    /// @notice Get the position ID from collateral token and collection ID
    /// @param collateralToken The collateral token address (e.g., USDC)
    /// @param collectionId The collection ID (derived from condition + outcome)
    /// @return The position ID for use with balanceOf
    function getPositionId(
        address collateralToken,
        bytes32 collectionId
    ) external pure returns (uint256);

    /// @notice Get the collection ID for a specific outcome
    /// @param parentCollectionId The parent collection (bytes32(0) for root)
    /// @param conditionId The condition ID (identifies the market/question)
    /// @param indexSet The outcome index set (1 for YES, 2 for NO in binary markets)
    /// @return The collection ID
    function getCollectionId(
        bytes32 parentCollectionId,
        bytes32 conditionId,
        uint256 indexSet
    ) external view returns (bytes32);

    /// @notice Get the outcome slot count for a condition
    /// @param conditionId The condition ID
    /// @return The number of outcome slots (typically 2 for YES/NO)
    function getOutcomeSlotCount(bytes32 conditionId) external view returns (uint256);

    /// @notice Check if a condition has been resolved
    /// @param conditionId The condition ID
    /// @return payoutNumerators Array of payout numerators (empty if not resolved)
    function payoutNumerators(
        bytes32 conditionId,
        uint256 index
    ) external view returns (uint256);

    /// @notice Get payout denominator for a condition
    /// @param conditionId The condition ID  
    /// @return The payout denominator
    function payoutDenominator(bytes32 conditionId) external view returns (uint256);

    // ============ ERC-1155 Standard Functions ============

    /// @notice Get balances for multiple position IDs
    function balanceOfBatch(
        address[] calldata owners,
        uint256[] calldata ids
    ) external view returns (uint256[] memory);

    /// @notice Check if an operator is approved for all
    function isApprovedForAll(
        address owner,
        address operator
    ) external view returns (bool);

    /// @notice Set approval for all
    function setApprovalForAll(address operator, bool approved) external;

    /// @notice Safe transfer
    function safeTransferFrom(
        address from,
        address to,
        uint256 id,
        uint256 value,
        bytes calldata data
    ) external;

    /// @notice Batch safe transfer
    function safeBatchTransferFrom(
        address from,
        address to,
        uint256[] calldata ids,
        uint256[] calldata values,
        bytes calldata data
    ) external;
}
