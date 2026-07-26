// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "../interfaces/IMarketAdapter.sol";

/// @title TestMarketAdapter
/// @notice A controllable adapter for E2E testing on testnets
/// @dev Allows setting arbitrary positions to test the full bounty lifecycle
contract TestMarketAdapter is IMarketAdapter {
    /// @notice Owner who can set positions
    address public owner;

    /// @notice Mapping: conditionId => holder => outcomeIndex => balance
    mapping(bytes32 => mapping(address => mapping(uint256 => uint256))) public positions;

    /// @notice Mapping: conditionId => isResolved
    mapping(bytes32 => bool) public resolvedMarkets;

    /// @notice Mapping: conditionId => outcomeCount (default 2 for binary)
    mapping(bytes32 => uint256) public outcomeCountMap;

    event PositionSet(bytes32 indexed conditionId, address indexed holder, uint256 outcomeIndex, uint256 balance);
    event MarketResolved(bytes32 indexed conditionId, bool resolved);
    event OwnershipTransferred(address indexed previousOwner, address indexed newOwner);

    error NotOwner();

    modifier onlyOwner() {
        if (msg.sender != owner) revert NotOwner();
        _;
    }

    constructor() {
        owner = msg.sender;
    }

    /// @notice Transfer ownership to a new address
    function transferOwnership(address newOwner) external onlyOwner {
        emit OwnershipTransferred(owner, newOwner);
        owner = newOwner;
    }

    /// @notice Set a position balance for testing
    /// @param conditionId The market condition ID
    /// @param holder The address holding the position
    /// @param outcomeIndex The outcome (0=YES, 1=NO for binary)
    /// @param balance The position balance to set
    function setPosition(
        bytes32 conditionId,
        address holder,
        uint256 outcomeIndex,
        uint256 balance
    ) external onlyOwner {
        positions[conditionId][holder][outcomeIndex] = balance;
        emit PositionSet(conditionId, holder, outcomeIndex, balance);
    }

    /// @notice Batch set multiple positions
    function setPositions(
        bytes32[] calldata conditionIds,
        address[] calldata holders,
        uint256[] calldata outcomeIndexes,
        uint256[] calldata balances
    ) external onlyOwner {
        require(
            conditionIds.length == holders.length &&
            holders.length == outcomeIndexes.length &&
            outcomeIndexes.length == balances.length,
            "Array length mismatch"
        );

        for (uint256 i = 0; i < conditionIds.length; i++) {
            positions[conditionIds[i]][holders[i]][outcomeIndexes[i]] = balances[i];
            emit PositionSet(conditionIds[i], holders[i], outcomeIndexes[i], balances[i]);
        }
    }

    /// @notice Set whether a market is resolved
    function setMarketResolved(bytes32 conditionId, bool resolved) external onlyOwner {
        resolvedMarkets[conditionId] = resolved;
        emit MarketResolved(conditionId, resolved);
    }

    /// @notice Set the outcome count for a market
    function setOutcomeCount(bytes32 conditionId, uint256 count) external onlyOwner {
        outcomeCountMap[conditionId] = count;
    }

    // ============ IMarketAdapter Implementation ============

    /// @inheritdoc IMarketAdapter
    function verifyPosition(
        bytes32 conditionId,
        address holder,
        uint256 outcomeIndex,
        uint256 minAmount
    ) external view override returns (bool valid, uint256 balance) {
        balance = positions[conditionId][holder][outcomeIndex];
        valid = balance >= minAmount;
    }

    /// @inheritdoc IMarketAdapter
    function getPositionBalance(
        bytes32 conditionId,
        address holder,
        uint256 outcomeIndex
    ) external view override returns (uint256) {
        return positions[conditionId][holder][outcomeIndex];
    }

    /// @inheritdoc IMarketAdapter
    function isMarketSupported(bytes32) external pure override returns (bool) {
        // All markets are "supported" in test mode
        return true;
    }

    /// @inheritdoc IMarketAdapter
    function marketName() external pure override returns (string memory) {
        return "TestMarket";
    }

    /// @inheritdoc IMarketAdapter
    function isMarketResolved(bytes32 conditionId) external view override returns (bool) {
        return resolvedMarkets[conditionId];
    }

    /// @inheritdoc IMarketAdapter
    function getOutcomeCount(bytes32 conditionId) external view override returns (uint256) {
        uint256 count = outcomeCountMap[conditionId];
        return count == 0 ? 2 : count; // Default to binary (2 outcomes)
    }
}
