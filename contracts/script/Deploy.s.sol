// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {Script, console2} from "forge-std/Script.sol";
import {ConvictionMarket} from "../src/ConvictionMarket.sol";
import {ConvictionPoints} from "../src/ConvictionPoints.sol";
import {PolymarketAdapter} from "../src/adapters/PolymarketAdapter.sol";
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";

/// @title DeployPolygon
/// @notice Deployment script for Polygon mainnet/testnet
/// @dev Run with: forge script script/Deploy.s.sol --rpc-url $POLYGON_RPC_URL --broadcast
contract DeployPolygon is Script {
    // Polygon mainnet addresses
    address constant USDC_POLYGON = 0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174;

    // Polygon Amoy testnet USDC (need to verify this address)
    address constant USDC_AMOY = 0x41E94Eb019C0762f9Bfcf9Fb1E58725BfB0e7582;

    function run() external {
        // Get deployer from private key
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);

        console2.log("Deployer:", deployer);
        console2.log("Chain ID:", block.chainid);

        // Determine USDC address based on chain
        address usdc;
        if (block.chainid == 137) {
            // Polygon mainnet
            usdc = USDC_POLYGON;
            console2.log("Deploying to Polygon Mainnet");
        } else if (block.chainid == 80002) {
            // Polygon Amoy testnet
            usdc = USDC_AMOY;
            console2.log("Deploying to Polygon Amoy Testnet");
        } else {
            revert("Unsupported chain");
        }

        vm.startBroadcast(deployerPrivateKey);

        // Deploy PolymarketAdapter
        PolymarketAdapter adapter = new PolymarketAdapter();
        console2.log("PolymarketAdapter deployed at:", address(adapter));

        // Deploy ConvictionPoints (UUPS proxy pattern)
        ConvictionPoints cpImplementation = new ConvictionPoints();
        console2.log("ConvictionPoints implementation:", address(cpImplementation));

        bytes memory initData = abi.encodeWithSelector(
            ConvictionPoints.initialize.selector,
            deployer
        );
        ERC1967Proxy cpProxy = new ERC1967Proxy(address(cpImplementation), initData);
        ConvictionPoints convictionPoints = ConvictionPoints(address(cpProxy));
        console2.log("ConvictionPoints proxy:", address(convictionPoints));

        // Deploy ConvictionMarket with deployer as fee collector
        ConvictionMarket market = new ConvictionMarket(usdc, deployer);
        console2.log("ConvictionMarket deployed at:", address(market));

        // Enable the adapter
        market.setAdapterEnabled(address(adapter), true);
        console2.log("Adapter enabled");

        // Link ConvictionPoints to market
        market.setConvictionPoints(address(convictionPoints));
        console2.log("ConvictionPoints linked to market");

        // Authorize market to mint/burn CP
        convictionPoints.setMinter(address(market), true);
        console2.log("Market authorized as CP minter");

        vm.stopBroadcast();

        // Log deployment summary
        console2.log("\n=== Deployment Summary (v0.8.0) ===");
        console2.log("Network:", block.chainid == 137 ? "Polygon Mainnet" : "Polygon Amoy");
        console2.log("PolymarketAdapter:", address(adapter));
        console2.log("ConvictionPoints (proxy):", address(convictionPoints));
        console2.log("ConvictionPoints (impl):", address(cpImplementation));
        console2.log("ConvictionMarket:", address(market));
        console2.log("USDC:", usdc);
        console2.log("Fee Collector:", deployer);
        console2.log("Base Fee:", market.FEE_BASE(), "bps (3%)");
        console2.log("Min Fee (Diamond):", market.FEE_DIAMOND(), "bps (1.5%)");
        console2.log("Min Fee (Bitcoin):", market.FEE_BITCOIN(), "bps (1%)");
        console2.log("Claims: Require market resolution");
    }
}

/// @title DeployLocal
/// @notice Deployment script for local Anvil testing
/// @dev Run with: forge script script/Deploy.s.sol:DeployLocal --broadcast
contract DeployLocal is Script {
    function run() external {
        // Use Anvil's default account
        uint256 deployerPrivateKey = 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80;
        address deployer = vm.addr(deployerPrivateKey);

        console2.log("Deployer:", deployer);

        vm.startBroadcast(deployerPrivateKey);

        // Deploy mock USDC for testing
        MockERC20 usdc = new MockERC20("USD Coin", "USDC", 6);
        console2.log("Mock USDC deployed at:", address(usdc));

        // Deploy PolymarketAdapter
        PolymarketAdapter adapter = new PolymarketAdapter();
        console2.log("PolymarketAdapter deployed at:", address(adapter));

        // Deploy ConvictionPoints (UUPS proxy pattern)
        ConvictionPoints cpImplementation = new ConvictionPoints();
        bytes memory initData = abi.encodeWithSelector(
            ConvictionPoints.initialize.selector,
            deployer
        );
        ERC1967Proxy cpProxy = new ERC1967Proxy(address(cpImplementation), initData);
        ConvictionPoints convictionPoints = ConvictionPoints(address(cpProxy));
        console2.log("ConvictionPoints deployed at:", address(convictionPoints));

        // Deploy ConvictionMarket with deployer as fee collector
        ConvictionMarket market = new ConvictionMarket(address(usdc), deployer);
        console2.log("ConvictionMarket deployed at:", address(market));

        // Enable the adapter
        market.setAdapterEnabled(address(adapter), true);

        // Link ConvictionPoints to market
        market.setConvictionPoints(address(convictionPoints));

        // Authorize market to mint/burn CP
        convictionPoints.setMinter(address(market), true);

        // Mint some USDC to deployer for testing
        usdc.mint(deployer, 1000000e6); // 1M USDC

        vm.stopBroadcast();

        console2.log("\n=== Local Deployment Summary ===");
        console2.log("Mock USDC:", address(usdc));
        console2.log("PolymarketAdapter:", address(adapter));
        console2.log("ConvictionPoints:", address(convictionPoints));
        console2.log("ConvictionMarket:", address(market));
        console2.log("Fee Collector:", deployer);
        console2.log("Claims: Require market resolution");
    }
}

/// @title MockERC20
/// @notice Simple mock ERC20 for testing
contract MockERC20 {
    string public name;
    string public symbol;
    uint8 public decimals;
    uint256 public totalSupply;

    mapping(address => uint256) public balanceOf;
    mapping(address => mapping(address => uint256)) public allowance;

    event Transfer(address indexed from, address indexed to, uint256 value);
    event Approval(address indexed owner, address indexed spender, uint256 value);

    constructor(string memory _name, string memory _symbol, uint8 _decimals) {
        name = _name;
        symbol = _symbol;
        decimals = _decimals;
    }

    function mint(address to, uint256 amount) external {
        balanceOf[to] += amount;
        totalSupply += amount;
        emit Transfer(address(0), to, amount);
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        emit Transfer(msg.sender, to, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        allowance[from][msg.sender] -= amount;
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        emit Transfer(from, to, amount);
        return true;
    }
}
