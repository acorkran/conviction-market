// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {IConditionalTokens} from "../interfaces/IConditionalTokens.sol";

/// @title IMockCTF
/// @notice Interface for MockCTF-specific functions not in IConditionalTokens
interface IMockCTF is IConditionalTokens {
    /// @notice Mint position tokens (simulates buying)
    function mintPosition(bytes32 conditionId, uint256 outcomeIndex, uint256 amount) external;

    /// @notice Burn position tokens (simulates selling)
    function burnPosition(bytes32 conditionId, uint256 outcomeIndex, uint256 amount) external;

    /// @notice Get position ID for a condition and outcome
    function getPositionIdForOutcome(bytes32 conditionId, uint256 outcomeIndex) external view returns (uint256);

    /// @notice Check if a condition exists
    function conditionExists(bytes32 conditionId) external view returns (bool);

    /// @notice Check if a condition is resolved
    function isResolved(bytes32 conditionId) external view returns (bool);

    /// @notice Prepare a condition (admin only on MockCTF)
    function prepareCondition(bytes32 conditionId, uint256 outcomeSlotCount) external;

    /// @notice Resolve a condition (admin only on MockCTF)
    function resolveCondition(bytes32 conditionId, uint256[] calldata payouts) external;
}

/// @title PolymarketSimulator
/// @notice Simulates Polymarket market interactions on testnet using MockCTF
/// @dev Works alongside MockCTF.sol to provide a complete testnet simulation
/// @dev Stores market metadata synced from real Polymarket API
contract PolymarketSimulator {
    // ============ Structs ============

    /// @notice Market metadata structure
    struct Market {
        bytes32 conditionId;
        string question;
        string[] outcomes;
        uint256 endTime;
        string imageUrl;
        bool exists;
        bool resolved;
        uint256 winningOutcome;
    }

    // ============ Storage ============

    /// @notice Reference to MockCTF contract
    IMockCTF public mockCTF;

    /// @notice Admin address for market management
    address public admin;

    /// @notice Array of all condition IDs for enumeration
    bytes32[] public marketConditionIds;

    /// @notice Mapping of conditionId to Market metadata
    mapping(bytes32 => Market) public markets;

    /// @notice Mapping to check if a market exists by conditionId
    mapping(bytes32 => bool) public marketExists;

    // ============ Events ============

    event MarketAdded(
        bytes32 indexed conditionId,
        string question,
        string[] outcomes,
        uint256 endTime
    );

    event MarketUpdated(
        bytes32 indexed conditionId,
        string question,
        uint256 endTime,
        string imageUrl
    );

    event MarketResolved(
        bytes32 indexed conditionId,
        uint256 winningOutcome
    );

    event PositionBought(
        address indexed user,
        bytes32 indexed conditionId,
        uint256 outcomeIndex,
        uint256 amount
    );

    event PositionSold(
        address indexed user,
        bytes32 indexed conditionId,
        uint256 outcomeIndex,
        uint256 amount
    );

    event MockCTFUpdated(address indexed oldCTF, address indexed newCTF);

    event AdminTransferred(address indexed oldAdmin, address indexed newAdmin);

    // ============ Errors ============

    error Unauthorized();
    error ZeroAddress();
    error MarketAlreadyExists();
    error MarketDoesNotExist();
    error MarketAlreadyResolved();
    error MarketNotResolved();
    error InvalidOutcomeIndex();
    error ArrayLengthMismatch();
    error EmptyOutcomes();
    error InvalidEndTime();

    // ============ Modifiers ============

    modifier onlyAdmin() {
        if (msg.sender != admin) revert Unauthorized();
        _;
    }

    // ============ Constructor ============

    /// @notice Initialize the PolymarketSimulator
    /// @param _mockCTF Address of the MockCTF contract
    constructor(address _mockCTF) {
        if (_mockCTF == address(0)) revert ZeroAddress();
        mockCTF = IMockCTF(_mockCTF);
        admin = msg.sender;
    }

    // ============ Admin Functions ============

    /// @notice Transfer admin role to a new address
    /// @param newAdmin The new admin address
    function transferAdmin(address newAdmin) external onlyAdmin {
        if (newAdmin == address(0)) revert ZeroAddress();
        emit AdminTransferred(admin, newAdmin);
        admin = newAdmin;
    }

    /// @notice Update the MockCTF address
    /// @param _newMockCTF The new MockCTF contract address
    function setMockCTF(address _newMockCTF) external onlyAdmin {
        if (_newMockCTF == address(0)) revert ZeroAddress();
        emit MockCTFUpdated(address(mockCTF), _newMockCTF);
        mockCTF = IMockCTF(_newMockCTF);
    }

    /// @notice Add a new market (synced from Polymarket API)
    /// @param _conditionId The condition ID from Polymarket
    /// @param _question The market question
    /// @param _outcomes Array of outcome labels (e.g., ["Yes", "No"])
    /// @param _endTime Unix timestamp when market ends
    /// @param _imageUrl URL to market image
    function addMarket(
        bytes32 _conditionId,
        string calldata _question,
        string[] calldata _outcomes,
        uint256 _endTime,
        string calldata _imageUrl
    ) external onlyAdmin {
        if (marketExists[_conditionId]) revert MarketAlreadyExists();
        if (_outcomes.length == 0) revert EmptyOutcomes();

        // Create market struct
        Market storage market = markets[_conditionId];
        market.conditionId = _conditionId;
        market.question = _question;
        market.outcomes = _outcomes;
        market.endTime = _endTime;
        market.imageUrl = _imageUrl;
        market.exists = true;
        market.resolved = false;

        marketExists[_conditionId] = true;
        marketConditionIds.push(_conditionId);

        // Prepare condition on MockCTF if not already prepared
        if (!mockCTF.conditionExists(_conditionId)) {
            mockCTF.prepareCondition(_conditionId, _outcomes.length);
        }

        emit MarketAdded(_conditionId, _question, _outcomes, _endTime);
    }

    /// @notice Batch add multiple markets
    /// @param _conditionIds Array of condition IDs
    /// @param _questions Array of market questions
    /// @param _outcomes Array of outcome arrays
    /// @param _endTimes Array of end timestamps
    /// @param _imageUrls Array of image URLs
    function batchAddMarkets(
        bytes32[] calldata _conditionIds,
        string[] calldata _questions,
        string[][] calldata _outcomes,
        uint256[] calldata _endTimes,
        string[] calldata _imageUrls
    ) external onlyAdmin {
        uint256 length = _conditionIds.length;
        if (
            length != _questions.length ||
            length != _outcomes.length ||
            length != _endTimes.length ||
            length != _imageUrls.length
        ) revert ArrayLengthMismatch();

        for (uint256 i = 0; i < length; i++) {
            _addMarketInternal(
                _conditionIds[i],
                _questions[i],
                _outcomes[i],
                _endTimes[i],
                _imageUrls[i]
            );
        }
    }

    /// @notice Update market metadata
    /// @param _conditionId The condition ID
    /// @param _question Updated question (empty string to keep existing)
    /// @param _endTime Updated end time (0 to keep existing)
    /// @param _imageUrl Updated image URL (empty string to keep existing)
    function updateMarket(
        bytes32 _conditionId,
        string calldata _question,
        uint256 _endTime,
        string calldata _imageUrl
    ) external onlyAdmin {
        if (!marketExists[_conditionId]) revert MarketDoesNotExist();

        Market storage market = markets[_conditionId];
        if (market.resolved) revert MarketAlreadyResolved();

        if (bytes(_question).length > 0) {
            market.question = _question;
        }
        if (_endTime > 0) {
            market.endTime = _endTime;
        }
        if (bytes(_imageUrl).length > 0) {
            market.imageUrl = _imageUrl;
        }

        emit MarketUpdated(_conditionId, market.question, market.endTime, market.imageUrl);
    }

    /// @notice Resolve a market with the winning outcome
    /// @param _conditionId The condition ID
    /// @param _winningOutcome The index of the winning outcome
    function resolveMarket(bytes32 _conditionId, uint256 _winningOutcome) external onlyAdmin {
        if (!marketExists[_conditionId]) revert MarketDoesNotExist();

        Market storage market = markets[_conditionId];
        if (market.resolved) revert MarketAlreadyResolved();
        if (_winningOutcome >= market.outcomes.length) revert InvalidOutcomeIndex();

        market.resolved = true;
        market.winningOutcome = _winningOutcome;

        // Resolve on MockCTF
        uint256[] memory payouts = new uint256[](market.outcomes.length);
        payouts[_winningOutcome] = 1;
        mockCTF.resolveCondition(_conditionId, payouts);

        emit MarketResolved(_conditionId, _winningOutcome);
    }

    // ============ User Functions ============

    /// @notice Buy a position (mints position tokens via MockCTF)
    /// @param _conditionId The market condition ID
    /// @param _outcomeIndex The outcome to buy (0 = first outcome, 1 = second, etc.)
    /// @param _amount Amount of position tokens to buy
    function buyPosition(
        bytes32 _conditionId,
        uint256 _outcomeIndex,
        uint256 _amount
    ) external {
        if (!marketExists[_conditionId]) revert MarketDoesNotExist();

        Market storage market = markets[_conditionId];
        if (market.resolved) revert MarketAlreadyResolved();
        if (_outcomeIndex >= market.outcomes.length) revert InvalidOutcomeIndex();

        mockCTF.mintPosition(_conditionId, _outcomeIndex, _amount);

        // Transfer the minted tokens to the user
        // Note: MockCTF mints to msg.sender (this contract), so we need to transfer
        uint256 positionId = mockCTF.getPositionIdForOutcome(_conditionId, _outcomeIndex);
        mockCTF.safeTransferFrom(address(this), msg.sender, positionId, _amount, "");

        emit PositionBought(msg.sender, _conditionId, _outcomeIndex, _amount);
    }

    /// @notice Sell a position (burns position tokens via MockCTF)
    /// @param _conditionId The market condition ID
    /// @param _outcomeIndex The outcome to sell
    /// @param _amount Amount of position tokens to sell
    function sellPosition(
        bytes32 _conditionId,
        uint256 _outcomeIndex,
        uint256 _amount
    ) external {
        if (!marketExists[_conditionId]) revert MarketDoesNotExist();

        Market storage market = markets[_conditionId];
        if (_outcomeIndex >= market.outcomes.length) revert InvalidOutcomeIndex();

        // Transfer tokens from user to this contract
        uint256 positionId = mockCTF.getPositionIdForOutcome(_conditionId, _outcomeIndex);
        mockCTF.safeTransferFrom(msg.sender, address(this), positionId, _amount, "");

        // Burn the tokens
        mockCTF.burnPosition(_conditionId, _outcomeIndex, _amount);

        emit PositionSold(msg.sender, _conditionId, _outcomeIndex, _amount);
    }

    // ============ View Functions ============

    /// @notice Get market metadata by condition ID
    /// @param _conditionId The condition ID
    /// @return conditionId The condition ID
    /// @return question The market question
    /// @return outcomes Array of outcome labels
    /// @return endTime Market end timestamp
    /// @return imageUrl Market image URL
    /// @return resolved Whether market is resolved
    /// @return winningOutcome The winning outcome index (only valid if resolved)
    function getMarket(bytes32 _conditionId)
        external
        view
        returns (
            bytes32 conditionId,
            string memory question,
            string[] memory outcomes,
            uint256 endTime,
            string memory imageUrl,
            bool resolved,
            uint256 winningOutcome
        )
    {
        if (!marketExists[_conditionId]) revert MarketDoesNotExist();

        Market storage market = markets[_conditionId];
        return (
            market.conditionId,
            market.question,
            market.outcomes,
            market.endTime,
            market.imageUrl,
            market.resolved,
            market.winningOutcome
        );
    }

    /// @notice Get all active (non-resolved) markets
    /// @return conditionIds Array of active market condition IDs
    function getActiveMarkets() external view returns (bytes32[] memory conditionIds) {
        uint256 activeCount = 0;

        // First pass: count active markets
        for (uint256 i = 0; i < marketConditionIds.length; i++) {
            if (!markets[marketConditionIds[i]].resolved) {
                activeCount++;
            }
        }

        // Second pass: populate array
        conditionIds = new bytes32[](activeCount);
        uint256 index = 0;
        for (uint256 i = 0; i < marketConditionIds.length; i++) {
            if (!markets[marketConditionIds[i]].resolved) {
                conditionIds[index++] = marketConditionIds[i];
            }
        }
    }

    /// @notice Get all markets (paginated)
    /// @param _offset Starting index
    /// @param _limit Maximum number of results
    /// @return conditionIds Array of market condition IDs
    function getAllMarkets(uint256 _offset, uint256 _limit)
        external
        view
        returns (bytes32[] memory conditionIds)
    {
        uint256 total = marketConditionIds.length;
        if (_offset >= total) {
            return new bytes32[](0);
        }

        uint256 end = _offset + _limit;
        if (end > total) {
            end = total;
        }

        uint256 resultLength = end - _offset;
        conditionIds = new bytes32[](resultLength);

        for (uint256 i = 0; i < resultLength; i++) {
            conditionIds[i] = marketConditionIds[_offset + i];
        }
    }

    /// @notice Get user positions for a specific market
    /// @param _user The user address
    /// @param _conditionId The market condition ID
    /// @return balances Array of position balances for each outcome
    function getUserPositions(address _user, bytes32 _conditionId)
        external
        view
        returns (uint256[] memory balances)
    {
        if (!marketExists[_conditionId]) revert MarketDoesNotExist();

        Market storage market = markets[_conditionId];
        uint256 outcomeCount = market.outcomes.length;
        balances = new uint256[](outcomeCount);

        for (uint256 i = 0; i < outcomeCount; i++) {
            uint256 positionId = mockCTF.getPositionIdForOutcome(_conditionId, i);
            balances[i] = mockCTF.balanceOf(_user, positionId);
        }
    }

    /// @notice Get user positions across all markets
    /// @param _user The user address
    /// @return conditionIds Array of condition IDs where user has positions
    /// @return allBalances Array of balance arrays for each market
    function getUserAllPositions(address _user)
        external
        view
        returns (bytes32[] memory conditionIds, uint256[][] memory allBalances)
    {
        uint256 marketsWithPositions = 0;

        // First pass: count markets where user has any position
        for (uint256 i = 0; i < marketConditionIds.length; i++) {
            bytes32 conditionId = marketConditionIds[i];
            Market storage market = markets[conditionId];

            for (uint256 j = 0; j < market.outcomes.length; j++) {
                uint256 positionId = mockCTF.getPositionIdForOutcome(conditionId, j);
                if (mockCTF.balanceOf(_user, positionId) > 0) {
                    marketsWithPositions++;
                    break;
                }
            }
        }

        // Allocate arrays
        conditionIds = new bytes32[](marketsWithPositions);
        allBalances = new uint256[][](marketsWithPositions);

        // Second pass: populate
        uint256 index = 0;
        for (uint256 i = 0; i < marketConditionIds.length; i++) {
            bytes32 conditionId = marketConditionIds[i];
            Market storage market = markets[conditionId];

            bool hasPosition = false;
            uint256[] memory balances = new uint256[](market.outcomes.length);

            for (uint256 j = 0; j < market.outcomes.length; j++) {
                uint256 positionId = mockCTF.getPositionIdForOutcome(conditionId, j);
                uint256 balance = mockCTF.balanceOf(_user, positionId);
                balances[j] = balance;
                if (balance > 0) {
                    hasPosition = true;
                }
            }

            if (hasPosition) {
                conditionIds[index] = conditionId;
                allBalances[index] = balances;
                index++;
            }
        }
    }

    /// @notice Get total number of markets
    /// @return The total market count
    function getMarketCount() external view returns (uint256) {
        return marketConditionIds.length;
    }

    /// @notice Check if a market exists
    /// @param _conditionId The condition ID
    /// @return Whether the market exists
    function isMarketExists(bytes32 _conditionId) external view returns (bool) {
        return marketExists[_conditionId];
    }

    /// @notice Check if a market is resolved
    /// @param _conditionId The condition ID
    /// @return Whether the market is resolved
    function isMarketResolved(bytes32 _conditionId) external view returns (bool) {
        if (!marketExists[_conditionId]) revert MarketDoesNotExist();
        return markets[_conditionId].resolved;
    }

    /// @notice Get outcome labels for a market
    /// @param _conditionId The condition ID
    /// @return The outcome labels array
    function getOutcomes(bytes32 _conditionId) external view returns (string[] memory) {
        if (!marketExists[_conditionId]) revert MarketDoesNotExist();
        return markets[_conditionId].outcomes;
    }

    // ============ Internal Functions ============

    /// @dev Internal function to add a market
    function _addMarketInternal(
        bytes32 _conditionId,
        string calldata _question,
        string[] calldata _outcomes,
        uint256 _endTime,
        string calldata _imageUrl
    ) internal {
        if (marketExists[_conditionId]) revert MarketAlreadyExists();
        if (_outcomes.length == 0) revert EmptyOutcomes();

        Market storage market = markets[_conditionId];
        market.conditionId = _conditionId;
        market.question = _question;
        market.outcomes = _outcomes;
        market.endTime = _endTime;
        market.imageUrl = _imageUrl;
        market.exists = true;
        market.resolved = false;

        marketExists[_conditionId] = true;
        marketConditionIds.push(_conditionId);

        // Prepare condition on MockCTF if not already prepared
        if (!mockCTF.conditionExists(_conditionId)) {
            mockCTF.prepareCondition(_conditionId, _outcomes.length);
        }

        emit MarketAdded(_conditionId, _question, _outcomes, _endTime);
    }

    // ============ ERC-1155 Receiver ============

    /// @notice Handle receipt of ERC-1155 token
    /// @dev Required for receiving position tokens from MockCTF
    function onERC1155Received(
        address,
        address,
        uint256,
        uint256,
        bytes calldata
    ) external pure returns (bytes4) {
        return this.onERC1155Received.selector;
    }

    /// @notice Handle receipt of multiple ERC-1155 tokens
    /// @dev Required for batch receiving position tokens from MockCTF
    function onERC1155BatchReceived(
        address,
        address,
        uint256[] calldata,
        uint256[] calldata,
        bytes calldata
    ) external pure returns (bytes4) {
        return this.onERC1155BatchReceived.selector;
    }

    /// @notice ERC-165 interface support
    function supportsInterface(bytes4 interfaceId) external pure returns (bool) {
        return
            interfaceId == 0x01ffc9a7 || // ERC-165
            interfaceId == 0x4e2312e0;   // ERC-1155 Receiver
    }
}
