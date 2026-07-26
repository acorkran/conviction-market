// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IConditionalTokens} from "../interfaces/IConditionalTokens.sol";

/// @title MockCTF
/// @notice Mock implementation of Gnosis Conditional Token Framework for testnet
/// @dev Implements the same interface as the real CTF on Polygon mainnet
/// @dev Allows simulated position buying/selling with real market condition IDs
contract MockCTF is IConditionalTokens {
    // ============ Storage ============

    /// @notice ERC-1155 balances: owner => positionId => balance
    mapping(address => mapping(uint256 => uint256)) private _balances;

    /// @notice ERC-1155 operator approvals: owner => operator => approved
    mapping(address => mapping(address => bool)) private _operatorApprovals;

    /// @notice Condition data: conditionId => outcomeSlotCount
    mapping(bytes32 => uint256) public outcomeSlotCounts;

    /// @notice Resolution data: conditionId => payoutDenominator
    mapping(bytes32 => uint256) private _payoutDenominators;

    /// @notice Resolution data: conditionId => outcomeIndex => payoutNumerator
    mapping(bytes32 => mapping(uint256 => uint256)) private _payoutNumerators;

    /// @notice Collateral token (USDC address for compatibility)
    address public collateral;

    /// @notice Admin who can create conditions and resolve markets
    address public admin;

    // ============ Events ============

    event TransferSingle(
        address indexed operator,
        address indexed from,
        address indexed to,
        uint256 id,
        uint256 value
    );

    event TransferBatch(
        address indexed operator,
        address indexed from,
        address indexed to,
        uint256[] ids,
        uint256[] values
    );

    event ApprovalForAll(
        address indexed owner,
        address indexed operator,
        bool approved
    );

    event ConditionPreparation(
        bytes32 indexed conditionId,
        address indexed oracle,
        bytes32 indexed questionId,
        uint256 outcomeSlotCount
    );

    event ConditionResolution(
        bytes32 indexed conditionId,
        address indexed oracle,
        bytes32 indexed questionId,
        uint256 outcomeSlotCount,
        uint256[] payoutNumerators
    );

    event PositionsMinted(
        address indexed holder,
        bytes32 indexed conditionId,
        uint256 outcomeIndex,
        uint256 amount
    );

    // ============ Errors ============

    error Unauthorized();
    error ConditionNotPrepared();
    error ConditionAlreadyResolved();
    error InvalidOutcomeIndex();
    error InsufficientBalance();
    error ArrayLengthMismatch();

    // ============ Constructor ============

    constructor(address _collateral) {
        collateral = _collateral;
        admin = msg.sender;
    }

    // ============ Admin Functions ============

    /// @notice Transfer admin role
    function setAdmin(address newAdmin) external {
        if (msg.sender != admin) revert Unauthorized();
        admin = newAdmin;
    }

    /// @notice Prepare a condition (create a market)
    /// @param conditionId The condition ID (use real Polymarket condition IDs)
    /// @param outcomeSlotCount Number of outcomes (2 for binary YES/NO)
    function prepareCondition(bytes32 conditionId, uint256 outcomeSlotCount) external {
        if (msg.sender != admin) revert Unauthorized();
        outcomeSlotCounts[conditionId] = outcomeSlotCount;

        emit ConditionPreparation(
            conditionId,
            msg.sender,
            conditionId, // questionId same as conditionId for simplicity
            outcomeSlotCount
        );
    }

    /// @notice Batch prepare multiple conditions
    function batchPrepareConditions(
        bytes32[] calldata conditionIds,
        uint256[] calldata outcomeCounts
    ) external {
        if (msg.sender != admin) revert Unauthorized();
        if (conditionIds.length != outcomeCounts.length) revert ArrayLengthMismatch();

        for (uint256 i = 0; i < conditionIds.length; i++) {
            outcomeSlotCounts[conditionIds[i]] = outcomeCounts[i];
            emit ConditionPreparation(
                conditionIds[i],
                msg.sender,
                conditionIds[i],
                outcomeCounts[i]
            );
        }
    }

    /// @notice Resolve a condition (set winning outcome)
    /// @param conditionId The condition ID
    /// @param payouts Array of payout numerators (e.g., [1,0] for YES wins, [0,1] for NO wins)
    function resolveCondition(bytes32 conditionId, uint256[] calldata payouts) external {
        if (msg.sender != admin) revert Unauthorized();
        if (outcomeSlotCounts[conditionId] == 0) revert ConditionNotPrepared();
        if (_payoutDenominators[conditionId] > 0) revert ConditionAlreadyResolved();

        uint256 denominator = 0;
        for (uint256 i = 0; i < payouts.length; i++) {
            _payoutNumerators[conditionId][i] = payouts[i];
            denominator += payouts[i];
        }
        _payoutDenominators[conditionId] = denominator;

        emit ConditionResolution(
            conditionId,
            msg.sender,
            conditionId,
            payouts.length,
            payouts
        );
    }

    // ============ User Functions (Simulate Trading) ============

    /// @notice Mint position tokens to simulate buying on Polymarket
    /// @param conditionId The condition ID
    /// @param outcomeIndex The outcome to buy (0 = YES, 1 = NO for binary)
    /// @param amount Amount of position tokens to mint
    function mintPosition(bytes32 conditionId, uint256 outcomeIndex, uint256 amount) external {
        if (outcomeSlotCounts[conditionId] == 0) revert ConditionNotPrepared();
        if (outcomeIndex >= outcomeSlotCounts[conditionId]) revert InvalidOutcomeIndex();

        uint256 positionId = _calculatePositionId(conditionId, outcomeIndex);
        _balances[msg.sender][positionId] += amount;

        emit TransferSingle(msg.sender, address(0), msg.sender, positionId, amount);
        emit PositionsMinted(msg.sender, conditionId, outcomeIndex, amount);
    }

    /// @notice Burn position tokens to simulate selling
    /// @param conditionId The condition ID
    /// @param outcomeIndex The outcome to sell
    /// @param amount Amount of position tokens to burn
    function burnPosition(bytes32 conditionId, uint256 outcomeIndex, uint256 amount) external {
        uint256 positionId = _calculatePositionId(conditionId, outcomeIndex);
        if (_balances[msg.sender][positionId] < amount) revert InsufficientBalance();

        _balances[msg.sender][positionId] -= amount;

        emit TransferSingle(msg.sender, msg.sender, address(0), positionId, amount);
    }

    /// @notice Admin can mint positions to any address (for testing setup)
    function adminMintPosition(
        address to,
        bytes32 conditionId,
        uint256 outcomeIndex,
        uint256 amount
    ) external {
        if (msg.sender != admin) revert Unauthorized();
        if (outcomeSlotCounts[conditionId] == 0) revert ConditionNotPrepared();
        if (outcomeIndex >= outcomeSlotCounts[conditionId]) revert InvalidOutcomeIndex();

        uint256 positionId = _calculatePositionId(conditionId, outcomeIndex);
        _balances[to][positionId] += amount;

        emit TransferSingle(msg.sender, address(0), to, positionId, amount);
        emit PositionsMinted(to, conditionId, outcomeIndex, amount);
    }

    // ============ IConditionalTokens Implementation ============

    /// @inheritdoc IConditionalTokens
    function balanceOf(address owner, uint256 positionId) external view override returns (uint256) {
        return _balances[owner][positionId];
    }

    /// @inheritdoc IConditionalTokens
    function getPositionId(
        address collateralToken,
        bytes32 collectionId
    ) external pure override returns (uint256) {
        return uint256(keccak256(abi.encodePacked(collateralToken, collectionId)));
    }

    /// @inheritdoc IConditionalTokens
    function getCollectionId(
        bytes32 parentCollectionId,
        bytes32 conditionId,
        uint256 indexSet
    ) external pure override returns (bytes32) {
        return keccak256(abi.encodePacked(parentCollectionId, conditionId, indexSet));
    }

    /// @inheritdoc IConditionalTokens
    function getOutcomeSlotCount(bytes32 conditionId) external view override returns (uint256) {
        return outcomeSlotCounts[conditionId];
    }

    /// @inheritdoc IConditionalTokens
    function payoutNumerators(
        bytes32 conditionId,
        uint256 index
    ) external view override returns (uint256) {
        return _payoutNumerators[conditionId][index];
    }

    /// @inheritdoc IConditionalTokens
    function payoutDenominator(bytes32 conditionId) external view override returns (uint256) {
        return _payoutDenominators[conditionId];
    }

    // ============ ERC-1155 Implementation ============

    /// @inheritdoc IConditionalTokens
    function balanceOfBatch(
        address[] calldata owners,
        uint256[] calldata ids
    ) external view override returns (uint256[] memory) {
        if (owners.length != ids.length) revert ArrayLengthMismatch();

        uint256[] memory batchBalances = new uint256[](owners.length);
        for (uint256 i = 0; i < owners.length; i++) {
            batchBalances[i] = _balances[owners[i]][ids[i]];
        }
        return batchBalances;
    }

    /// @inheritdoc IConditionalTokens
    function isApprovedForAll(
        address owner,
        address operator
    ) external view override returns (bool) {
        return _operatorApprovals[owner][operator];
    }

    /// @inheritdoc IConditionalTokens
    function setApprovalForAll(address operator, bool approved) external override {
        _operatorApprovals[msg.sender][operator] = approved;
        emit ApprovalForAll(msg.sender, operator, approved);
    }

    /// @inheritdoc IConditionalTokens
    function safeTransferFrom(
        address from,
        address to,
        uint256 id,
        uint256 value,
        bytes calldata
    ) external override {
        if (from != msg.sender && !_operatorApprovals[from][msg.sender]) revert Unauthorized();
        if (_balances[from][id] < value) revert InsufficientBalance();

        _balances[from][id] -= value;
        _balances[to][id] += value;

        emit TransferSingle(msg.sender, from, to, id, value);
    }

    /// @inheritdoc IConditionalTokens
    function safeBatchTransferFrom(
        address from,
        address to,
        uint256[] calldata ids,
        uint256[] calldata values,
        bytes calldata
    ) external override {
        if (from != msg.sender && !_operatorApprovals[from][msg.sender]) revert Unauthorized();
        if (ids.length != values.length) revert ArrayLengthMismatch();

        for (uint256 i = 0; i < ids.length; i++) {
            if (_balances[from][ids[i]] < values[i]) revert InsufficientBalance();
            _balances[from][ids[i]] -= values[i];
            _balances[to][ids[i]] += values[i];
        }

        emit TransferBatch(msg.sender, from, to, ids, values);
    }

    // ============ View Helpers ============

    /// @notice Get position ID for a condition and outcome (convenience function)
    function getPositionIdForOutcome(
        bytes32 conditionId,
        uint256 outcomeIndex
    ) external view returns (uint256) {
        return _calculatePositionId(conditionId, outcomeIndex);
    }

    /// @notice Check if a condition exists
    function conditionExists(bytes32 conditionId) external view returns (bool) {
        return outcomeSlotCounts[conditionId] > 0;
    }

    /// @notice Check if a condition is resolved
    function isResolved(bytes32 conditionId) external view returns (bool) {
        return _payoutDenominators[conditionId] > 0;
    }

    // ============ Internal Functions ============

    /// @dev Calculate position ID matching the real CTF formula
    function _calculatePositionId(
        bytes32 conditionId,
        uint256 outcomeIndex
    ) internal view returns (uint256) {
        uint256 indexSet = 1 << outcomeIndex;
        bytes32 collectionId = keccak256(abi.encodePacked(bytes32(0), conditionId, indexSet));
        return uint256(keccak256(abi.encodePacked(collateral, collectionId)));
    }

    // ============ ERC-165 Support ============

    function supportsInterface(bytes4 interfaceId) external pure returns (bool) {
        return
            interfaceId == 0x01ffc9a7 || // ERC-165
            interfaceId == 0xd9b67a26;   // ERC-1155
    }
}
