// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/// @title TestFixtures
/// @notice Real Polymarket condition IDs and addresses for fork testing
/// @dev These are real values from Polygon mainnet - use with fork testing
library TestFixtures {
    // ============ Polymarket Contract Addresses (Polygon Mainnet) ============
    
    /// @notice Conditional Token Framework (CTF) - ERC-1155 position tokens
    address constant CTF = 0x4D97DCd97eC945f40cF65F87097ACe5EA0476045;
    
    /// @notice CTF Exchange - order matching
    address constant CTF_EXCHANGE = 0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E;
    
    /// @notice USDC.e - collateral token
    address constant USDC = 0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174;
    
    /// @notice UMA CTF Adapter - oracle resolution
    address constant UMA_ADAPTER = 0x6A9D222616C90FcA5754cd1333cFD9b7fb6a4F74;
    
    /// @notice NegRisk Adapter - multi-outcome markets
    address constant NEGRISK_ADAPTER = 0xd91E80cF2E7be2e162c6513ceD06f1dD0dA35296;

    // ============ Real Condition IDs (from Polygon mainnet) ============
    
    /// @notice Example condition ID from PositionSplit event
    /// @dev Found in tx: 0xdcdd020d4bee2f77801f9295291106533f654ba443a99fc4e88cdb3485b862f6
    bytes32 constant CONDITION_1 = 0xEB8DAA8385C373D32C2F8E7219EAD79EA0836F973FC3FAA4B62731330A9D2F5D;
    
    /// @notice Another real condition ID from PositionSplit event
    /// @dev Found in tx: 0x15023ac7dfec3fe359f34a6f5ecf3b0fcbc157ca1c813e384bc694dc753fa64d
    bytes32 constant CONDITION_2 = 0x9D3E4BBAAF5432BBBB2F151498DF84148FBA9BEE0CBB5678F231F704F2A08BD4;
    
    /// @notice NHL game condition ID (from quantpylib docs)
    bytes32 constant CONDITION_NHL = 0x9915bea232fa12b20058f9cea1187ea51366352bf833393676cd0db557a58249;

    // ============ Real Position Holders (from Polygon mainnet) ============
    
    /// @notice Active trader address with CTF positions
    /// @dev Found receiving positions in multiple transactions
    address constant HOLDER_1 = 0x6031B6eed1C97e853c6e0F03Ad3ce3529351F96d;
    
    /// @notice Another active trader
    address constant HOLDER_2 = 0x7D8a547ecAe47A031eA46Fff45876e400c28217a;
    
    /// @notice Another position holder
    address constant HOLDER_3 = 0xca85f4b9e472B542e1DF039594eeAebb6d466bF2;

    // ============ Real Position IDs (ERC-1155 token IDs) ============
    
    /// @notice Example position ID (large uint256 derived from condition + outcome)
    uint256 constant POSITION_ID_1 = 59672119164608545645300737737175894609776511216330454577165230746960964879989;
    
    /// @notice Another position ID
    uint256 constant POSITION_ID_2 = 88999396939627229559884727894160790864170826876564396292238452962392898895721;
    
    /// @notice Another position ID
    uint256 constant POSITION_ID_3 = 113489992828418523273694421073890010380896100888900322708488766030027207133980;

    // ============ Test Amounts ============
    
    /// @notice 100 USDC (6 decimals)
    uint256 constant BOUNTY_100 = 100e6;
    
    /// @notice 500 USDC stake requirement
    uint256 constant STAKE_500 = 500e6;
    
    /// @notice 1000 USDC stake requirement  
    uint256 constant STAKE_1000 = 1000e6;
    
    /// @notice 10 USDC (small position for testing)
    uint256 constant SMALL_AMOUNT = 10e6;
}

/// @title PolymarketTestHelpers
/// @notice Helper functions for Polymarket fork testing
contract PolymarketTestHelpers {
    
    /// @notice Query the Gamma API to get active markets
    /// @dev This is documentation - actual implementation would be off-chain
    /// 
    /// To get active Polymarket markets with condition IDs:
    /// 
    /// 1. Gamma API (no auth required):
    ///    GET https://gamma-api.polymarket.com/markets?active=true&limit=10
    ///    Response includes: condition_id, question, tokens, etc.
    /// 
    /// 2. The Graph Subgraph:
    ///    Endpoint: https://api.goldsky.com/api/public/project_cl6mb8i9h0003e201j6li0diw/subgraphs/polymarket-subgraph/prod/gn
    ///    Query:
    ///    {
    ///      fixedProductMarketMakers(first: 10, where: { scaledCollateralVolume_gt: "1000" }) {
    ///        id
    ///        conditions { id }
    ///        scaledCollateralVolume
    ///        outcomeTokenPrices
    ///      }
    ///    }
    /// 
    /// 3. Polygonscan Events:
    ///    - Look for ConditionPreparation events on CTF contract
    ///    - Look for PositionSplit events for active trading
    ///    - TransferSingle events show position movements
    
    /// @notice Calculate position ID from condition (for reference)
    /// @dev This matches the CTF contract logic
    /// 
    /// Position ID = CTF.getPositionId(collateral, collectionId)
    /// Collection ID = CTF.getCollectionId(parentCollectionId, conditionId, indexSet)
    /// 
    /// Where:
    /// - collateral = USDC address
    /// - parentCollectionId = bytes32(0) for root positions
    /// - conditionId = market identifier
    /// - indexSet = 1 for YES, 2 for NO (binary markets)
}
