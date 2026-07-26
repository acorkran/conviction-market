// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {IConvictionPoints} from "./interfaces/IConvictionPoints.sol";

/// @title ConvictionShop
/// @notice Redemption contract for Conviction Points
/// @dev Burns points in exchange for off-chain fulfillment (merch, roles, badges)
contract ConvictionShop is Ownable, ReentrancyGuard {

    IConvictionPoints public immutable convictionPoints;

    /// @notice Item types for categorization
    enum ItemType {
        DIGITAL_BADGE,    // NFT or on-chain badge
        DISCORD_ROLE,     // Discord role assignment
        MERCH_STICKER,    // Physical sticker pack
        MERCH_TSHIRT,     // Physical t-shirt
        MERCH_HOODIE,     // Physical hoodie
        MERCH_LIMITED,    // Limited edition items
        CUSTOM            // Custom/special items
    }

    /// @notice Redeemable item definition
    struct Item {
        uint256 pointsCost;      // Cost in CONV points (18 decimals)
        ItemType itemType;       // Category
        string name;             // Display name
        string metadataURI;      // IPFS/URL for item details
        uint256 maxSupply;       // 0 = unlimited
        uint256 totalRedeemed;   // Counter
        bool active;             // Can be redeemed
    }

    /// @notice Redemption record
    struct Redemption {
        uint256 itemId;
        address redeemer;
        uint256 pointsBurned;
        uint256 timestamp;
        string fulfillmentData;  // Shipping info, discord ID, etc. (encrypted off-chain)
    }

    /// @notice Storage
    mapping(uint256 => Item) public items;
    uint256 public nextItemId;

    Redemption[] public redemptions;
    mapping(address => uint256[]) public userRedemptions;

    /// @notice Events
    event ItemCreated(uint256 indexed itemId, string name, uint256 pointsCost, ItemType itemType);
    event ItemUpdated(uint256 indexed itemId, uint256 pointsCost, bool active);
    event Redeemed(
        uint256 indexed redemptionId,
        uint256 indexed itemId,
        address indexed redeemer,
        uint256 pointsBurned,
        ItemType itemType
    );
    event FulfillmentUpdated(uint256 indexed redemptionId, string status);

    /// @notice Errors
    error ItemNotFound();
    error ItemNotActive();
    error ItemSoldOut();
    error InsufficientPoints();

    constructor(address _convictionPoints, address _owner) Ownable(_owner) {
        convictionPoints = IConvictionPoints(_convictionPoints);
        nextItemId = 1;
    }

    // ============ REDEMPTION ============

    /// @notice Redeem points for an item
    /// @param itemId ID of item to redeem
    /// @param fulfillmentData Encrypted data for fulfillment (shipping address, discord ID, etc.)
    /// @dev Follows checks-effects-interactions pattern for reentrancy safety
    function redeem(uint256 itemId, string calldata fulfillmentData) external nonReentrant returns (uint256 redemptionId) {
        Item storage item = items[itemId];

        // CHECKS
        if (item.pointsCost == 0) revert ItemNotFound();
        if (!item.active) revert ItemNotActive();
        if (item.maxSupply > 0 && item.totalRedeemed >= item.maxSupply) revert ItemSoldOut();

        uint256 userBalance = convictionPoints.balanceOf(msg.sender);
        if (userBalance < item.pointsCost) revert InsufficientPoints();

        // EFFECTS - Update all state BEFORE external calls
        item.totalRedeemed++;
        redemptionId = redemptions.length;

        // Cache values needed for external call and event
        uint256 pointsCost = item.pointsCost;
        ItemType itemType = item.itemType;
        string memory itemName = item.name;

        redemptions.push(Redemption({
            itemId: itemId,
            redeemer: msg.sender,
            pointsBurned: pointsCost,
            timestamp: block.timestamp,
            fulfillmentData: fulfillmentData
        }));

        userRedemptions[msg.sender].push(redemptionId);

        // INTERACTIONS - External call LAST
        convictionPoints.burn(msg.sender, pointsCost, itemName);

        emit Redeemed(redemptionId, itemId, msg.sender, pointsCost, itemType);
    }

    // ============ VIEWS ============

    /// @notice Get item details
    function getItem(uint256 itemId) external view returns (Item memory) {
        return items[itemId];
    }

    /// @notice Get all active items
    function getActiveItems() external view returns (uint256[] memory itemIds, Item[] memory itemList) {
        // Cache nextItemId for gas
        uint256 maxItemId = nextItemId;

        // Count active items
        uint256 count = 0;
        for (uint256 i = 1; i < maxItemId; ) {
            if (items[i].active) {
                unchecked { ++count; }
            }
            unchecked { ++i; }
        }

        // Build arrays
        itemIds = new uint256[](count);
        itemList = new Item[](count);
        uint256 idx = 0;
        for (uint256 i = 1; i < maxItemId; ) {
            if (items[i].active) {
                itemIds[idx] = i;
                itemList[idx] = items[i];
                unchecked { ++idx; }
            }
            unchecked { ++i; }
        }
    }

    /// @notice Get user's redemption history
    function getUserRedemptions(address user) external view returns (uint256[] memory) {
        return userRedemptions[user];
    }

    /// @notice Get redemption details
    function getRedemption(uint256 redemptionId) external view returns (Redemption memory) {
        return redemptions[redemptionId];
    }

    /// @notice Total redemptions count
    function totalRedemptions() external view returns (uint256) {
        return redemptions.length;
    }

    // ============ ADMIN ============

    /// @notice Create a new redeemable item
    function createItem(
        uint256 pointsCost,
        ItemType itemType,
        string calldata name,
        string calldata metadataURI,
        uint256 maxSupply
    ) external onlyOwner returns (uint256 itemId) {
        itemId = nextItemId++;

        items[itemId] = Item({
            pointsCost: pointsCost,
            itemType: itemType,
            name: name,
            metadataURI: metadataURI,
            maxSupply: maxSupply,
            totalRedeemed: 0,
            active: true
        });

        emit ItemCreated(itemId, name, pointsCost, itemType);
    }

    /// @notice Update item details
    function updateItem(
        uint256 itemId,
        uint256 pointsCost,
        bool active,
        string calldata metadataURI
    ) external onlyOwner {
        if (items[itemId].pointsCost == 0) revert ItemNotFound();

        items[itemId].pointsCost = pointsCost;
        items[itemId].active = active;
        items[itemId].metadataURI = metadataURI;

        emit ItemUpdated(itemId, pointsCost, active);
    }

    /// @notice Mark fulfillment status (for off-chain tracking)
    function updateFulfillment(uint256 redemptionId, string calldata status) external onlyOwner {
        emit FulfillmentUpdated(redemptionId, status);
    }

    /// @notice Batch create items for initial setup
    function batchCreateItems(
        uint256[] calldata pointsCosts,
        ItemType[] calldata itemTypes,
        string[] calldata names,
        string[] calldata metadataURIs,
        uint256[] calldata maxSupplies
    ) external onlyOwner {
        require(
            pointsCosts.length == itemTypes.length &&
            itemTypes.length == names.length &&
            names.length == metadataURIs.length &&
            metadataURIs.length == maxSupplies.length,
            "Array length mismatch"
        );

        uint256 len = pointsCosts.length;
        uint256 itemId = nextItemId;

        for (uint256 i = 0; i < len; ) {
            items[itemId] = Item({
                pointsCost: pointsCosts[i],
                itemType: itemTypes[i],
                name: names[i],
                metadataURI: metadataURIs[i],
                maxSupply: maxSupplies[i],
                totalRedeemed: 0,
                active: true
            });
            emit ItemCreated(itemId, names[i], pointsCosts[i], itemTypes[i]);
            unchecked { ++itemId; ++i; }
        }

        nextItemId = itemId;
    }
}
