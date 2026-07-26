// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IMarketAdapter} from "../interfaces/IMarketAdapter.sol";
import {IConditionalTokens} from "../interfaces/IConditionalTokens.sol";

/// @title TestnetPolymarketAdapter
/// @notice Adapter for verifying positions via MockCTF on testnet
/// @dev Same interface as PolymarketAdapter but with configurable CTF/collateral addresses
/// @dev Use this for testnet deployments where MockCTF replaces the real CTF
contract TestnetPolymarketAdapter is IMarketAdapter {
    // ============ State ============

    /// @notice MockCTF contract address (configurable for testnet)
    IConditionalTokens public immutable CTF;

    /// @notice Collateral token address (test USDC on testnet)
    address public immutable COLLATERAL;

    /// @notice Index set for YES outcome (binary: 01) - kept for backward compatibility
    uint256 public constant YES_INDEX_SET = 1;

    /// @notice Index set for NO outcome (binary: 10) - kept for backward compatibility
    uint256 public constant NO_INDEX_SET = 2;

    // ============ Errors ============

    /// @notice Thrown when outcome index is out of bounds for the market
    error InvalidOutcomeIndex();

    /// @notice Thrown when zero address is provided
    error ZeroAddress();

    // ============ Constructor ============

    /// @notice Initialize the adapter with testnet addresses
    /// @param _ctf Address of MockCTF contract
    /// @param _collateral Address of test collateral token (test USDC)
    constructor(address _ctf, address _collateral) {
        if (_ctf == address(0) || _collateral == address(0)) revert ZeroAddress();
        CTF = IConditionalTokens(_ctf);
        COLLATERAL = _collateral;
    }

    // ============ IMarketAdapter Implementation ============

    /// @inheritdoc IMarketAdapter
    function verifyPosition(
        bytes32 conditionId,
        address holder,
        uint256 outcomeIndex,
        uint256 minAmount
    ) external view override returns (bool valid, uint256 balance) {
        balance = _getPositionBalance(conditionId, holder, outcomeIndex);
        valid = balance >= minAmount;
        return (valid, balance);
    }

    /// @inheritdoc IMarketAdapter
    function getPositionBalance(
        bytes32 conditionId,
        address holder,
        uint256 outcomeIndex
    ) external view override returns (uint256) {
        return _getPositionBalance(conditionId, holder, outcomeIndex);
    }

    /// @inheritdoc IMarketAdapter
    function isMarketSupported(bytes32 conditionId) external view override returns (bool) {
        // A condition is valid if it has outcome slots configured
        // getOutcomeSlotCount returns 0 for non-existent conditions
        try CTF.getOutcomeSlotCount(conditionId) returns (uint256 slots) {
            return slots > 0;
        } catch {
            return false;
        }
    }

    /// @inheritdoc IMarketAdapter
    function marketName() external pure override returns (string memory) {
        return "Polymarket (Testnet)";
    }

    /// @inheritdoc IMarketAdapter
    function isMarketResolved(bytes32 conditionId) external view override returns (bool) {
        return CTF.payoutDenominator(conditionId) > 0;
    }

    /// @inheritdoc IMarketAdapter
    function getOutcomeCount(bytes32 conditionId) external view override returns (uint256) {
        return CTF.getOutcomeSlotCount(conditionId);
    }

    // ============ Polymarket-Specific Functions ============

    /// @notice Get the position ID for any outcome
    /// @param conditionId The Polymarket condition ID
    /// @param outcomeIndex The outcome index (0, 1, 2, etc.)
    /// @return The ERC-1155 position ID
    function getPositionId(bytes32 conditionId, uint256 outcomeIndex) external view returns (uint256) {
        return _getPositionId(conditionId, outcomeIndex);
    }

    /// @notice Get the collection ID for an outcome
    /// @param conditionId The Polymarket condition ID
    /// @param outcomeIndex The outcome index (0, 1, 2, etc.)
    /// @return The collection ID
    function getCollectionId(bytes32 conditionId, uint256 outcomeIndex) external view returns (bytes32) {
        uint256 indexSet = 1 << outcomeIndex;
        return CTF.getCollectionId(bytes32(0), conditionId, indexSet);
    }

    /// @notice Check if a condition has been resolved
    /// @param conditionId The condition ID
    /// @return Whether the condition is resolved
    function isConditionResolved(bytes32 conditionId) external view returns (bool) {
        // Condition is resolved if payout denominator > 0
        return CTF.payoutDenominator(conditionId) > 0;
    }

    /// @notice Get balances for all outcomes for a holder
    /// @param conditionId The condition ID
    /// @param holder The address to query
    /// @return balances Array of balances for each outcome
    function getPositions(
        bytes32 conditionId,
        address holder
    ) external view returns (uint256[] memory balances) {
        uint256 outcomeCount = CTF.getOutcomeSlotCount(conditionId);
        balances = new uint256[](outcomeCount);
        for (uint256 i = 0; i < outcomeCount; i++) {
            balances[i] = _getPositionBalance(conditionId, holder, i);
        }
    }

    /// @notice Batch verify multiple positions
    /// @param conditionIds Array of condition IDs
    /// @param holders Array of holder addresses
    /// @param outcomeIndices Array of outcome indices
    /// @param minAmounts Array of minimum amounts
    /// @return valids Array of validity results
    /// @return balances Array of actual balances
    function batchVerifyPositions(
        bytes32[] calldata conditionIds,
        address[] calldata holders,
        uint256[] calldata outcomeIndices,
        uint256[] calldata minAmounts
    ) external view returns (bool[] memory valids, uint256[] memory balances) {
        require(
            conditionIds.length == holders.length &&
                holders.length == outcomeIndices.length &&
                outcomeIndices.length == minAmounts.length,
            "Array length mismatch"
        );

        valids = new bool[](conditionIds.length);
        balances = new uint256[](conditionIds.length);

        for (uint256 i = 0; i < conditionIds.length; i++) {
            balances[i] = _getPositionBalance(conditionIds[i], holders[i], outcomeIndices[i]);
            valids[i] = balances[i] >= minAmounts[i];
        }
    }

    // ============ Internal Functions ============

    /// @dev Get the position balance for a holder
    function _getPositionBalance(
        bytes32 conditionId,
        address holder,
        uint256 outcomeIndex
    ) internal view returns (uint256) {
        uint256 positionId = _getPositionId(conditionId, outcomeIndex);
        return CTF.balanceOf(holder, positionId);
    }

    /// @dev Calculate the position ID from condition and outcome index
    /// @param conditionId The condition identifier
    /// @param outcomeIndex The outcome index (0, 1, 2, etc.)
    /// @return The ERC-1155 position ID
    function _getPositionId(bytes32 conditionId, uint256 outcomeIndex) internal view returns (uint256) {
        // Validate outcome index
        uint256 outcomeCount = CTF.getOutcomeSlotCount(conditionId);
        if (outcomeIndex >= outcomeCount) revert InvalidOutcomeIndex();

        // The indexSet for outcome N is: 1 << outcomeIndex (bit N set)
        // For binary: outcome 0 (YES) = 1, outcome 1 (NO) = 2
        uint256 indexSet = 1 << outcomeIndex;

        bytes32 collectionId = CTF.getCollectionId(
            bytes32(0), // parentCollectionId (root)
            conditionId,
            indexSet
        );

        return CTF.getPositionId(COLLATERAL, collectionId);
    }
}
