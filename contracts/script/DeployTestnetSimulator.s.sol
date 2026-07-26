// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {Script, console2} from "forge-std/Script.sol";
import {ConvictionMarket} from "../src/ConvictionMarket.sol";
import {ConvictionPoints} from "../src/ConvictionPoints.sol";
import {ConvictionPool} from "../src/ConvictionPool.sol";
import {MockCTF} from "../src/testing/MockCTF.sol";
import {PolymarketSimulator} from "../src/testing/PolymarketSimulator.sol";
import {TestnetPolymarketAdapter} from "../src/testing/TestnetPolymarketAdapter.sol";
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";

/// @title MockERC20
/// @notice Simple mock ERC20 for test USDC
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

    function burn(address from, uint256 amount) external {
        require(balanceOf[from] >= amount, "Insufficient balance");
        balanceOf[from] -= amount;
        totalSupply -= amount;
        emit Transfer(from, address(0), amount);
    }

    function approve(address spender, uint256 amount) external returns (bool) {
        allowance[msg.sender][spender] = amount;
        emit Approval(msg.sender, spender, amount);
        return true;
    }

    function transfer(address to, uint256 amount) external returns (bool) {
        require(balanceOf[msg.sender] >= amount, "Insufficient balance");
        balanceOf[msg.sender] -= amount;
        balanceOf[to] += amount;
        emit Transfer(msg.sender, to, amount);
        return true;
    }

    function transferFrom(address from, address to, uint256 amount) external returns (bool) {
        require(allowance[from][msg.sender] >= amount, "Insufficient allowance");
        require(balanceOf[from] >= amount, "Insufficient balance");
        allowance[from][msg.sender] -= amount;
        balanceOf[from] -= amount;
        balanceOf[to] += amount;
        emit Transfer(from, to, amount);
        return true;
    }
}

/// @title DeployTestnetSimulator
/// @notice Deploy complete testnet simulation environment for Conviction Market
/// @dev Target network: Polygon Amoy testnet (chain ID: 80002)
/// @dev Run with: forge script script/DeployTestnetSimulator.s.sol:DeployTestnetSimulator --rpc-url $POLYGON_AMOY_RPC_URL --broadcast
contract DeployTestnetSimulator is Script {
    // ============ Deployed Addresses ============

    MockERC20 public testUSDC;
    MockCTF public mockCTF;
    PolymarketSimulator public simulator;
    TestnetPolymarketAdapter public adapter;
    ConvictionMarket public market;
    ConvictionPoints public convictionPoints;
    ConvictionPool public pool;

    function run() external {
        // Get deployer from private key
        uint256 deployerPrivateKey = vm.envUint("PRIVATE_KEY");
        address deployer = vm.addr(deployerPrivateKey);

        console2.log("=== Testnet Simulator Deployment ===");
        console2.log("Deployer:", deployer);
        console2.log("Chain ID:", block.chainid);

        // Verify we're on Amoy testnet or local
        if (block.chainid != 80002 && block.chainid != 31337) {
            console2.log("WARNING: Not on Polygon Amoy (80002) or local (31337)");
            console2.log("Current chain ID:", block.chainid);
        }

        vm.startBroadcast(deployerPrivateKey);

        // ============ 1. Deploy Mock USDC ============
        testUSDC = new MockERC20("Test USD Coin", "USDC", 6);
        console2.log("1. Test USDC deployed at:", address(testUSDC));

        // ============ 2. Deploy MockCTF ============
        mockCTF = new MockCTF(address(testUSDC));
        console2.log("2. MockCTF deployed at:", address(mockCTF));

        // ============ 3. Deploy PolymarketSimulator ============
        simulator = new PolymarketSimulator(address(mockCTF));
        console2.log("3. PolymarketSimulator deployed at:", address(simulator));

        // ============ 4. Deploy TestnetPolymarketAdapter ============
        adapter = new TestnetPolymarketAdapter(address(mockCTF), address(testUSDC));
        console2.log("4. TestnetPolymarketAdapter deployed at:", address(adapter));

        // ============ 5. Deploy ConvictionPoints (UUPS proxy) ============
        ConvictionPoints cpImplementation = new ConvictionPoints();
        console2.log("5a. ConvictionPoints implementation:", address(cpImplementation));

        bytes memory initData = abi.encodeWithSelector(
            ConvictionPoints.initialize.selector,
            deployer
        );
        ERC1967Proxy cpProxy = new ERC1967Proxy(address(cpImplementation), initData);
        convictionPoints = ConvictionPoints(address(cpProxy));
        console2.log("5b. ConvictionPoints proxy:", address(convictionPoints));

        // ============ 6. Deploy ConvictionMarket ============
        market = new ConvictionMarket(address(testUSDC), deployer);
        console2.log("6. ConvictionMarket deployed at:", address(market));

        // ============ 7. Deploy ConvictionPool ============
        pool = new ConvictionPool(address(testUSDC), deployer);
        console2.log("7. ConvictionPool deployed at:", address(pool));

        // ============ 8. Wire Everything Together ============
        console2.log("\n=== Wiring Contracts ===");

        // Enable adapter on ConvictionMarket
        market.setAdapterEnabled(address(adapter), true);
        console2.log("8a. Adapter enabled on ConvictionMarket");

        // Enable adapter on ConvictionPool
        pool.setAdapterEnabled(address(adapter), true);
        console2.log("8b. Adapter enabled on ConvictionPool");

        // Link ConvictionPoints to market
        market.setConvictionPoints(address(convictionPoints));
        console2.log("8c. ConvictionPoints linked to ConvictionMarket");

        // Link ConvictionPoints to pool
        pool.setConvictionPoints(address(convictionPoints));
        console2.log("8d. ConvictionPoints linked to ConvictionPool");

        // Authorize market and pool to mint/burn CP
        convictionPoints.setMinter(address(market), true);
        console2.log("8e. ConvictionMarket authorized as CP minter");

        convictionPoints.setMinter(address(pool), true);
        console2.log("8f. ConvictionPool authorized as CP minter");

        // ============ 9. Initial Test USDC Mint ============
        uint256 initialMint = 1_000_000e6; // 1 million test USDC
        testUSDC.mint(deployer, initialMint);
        console2.log("9. Minted", initialMint / 1e6, "test USDC to deployer");

        vm.stopBroadcast();

        // ============ Output Deployment Summary ============
        _printDeploymentSummary(deployer);
    }

    function _printDeploymentSummary(address deployer) internal view {
        console2.log("\n");
        console2.log("========================================");
        console2.log("  TESTNET SIMULATOR DEPLOYMENT SUMMARY  ");
        console2.log("========================================");
        console2.log("");
        console2.log("Network:", block.chainid == 80002 ? "Polygon Amoy Testnet" : block.chainid == 31337 ? "Local Anvil" : "Unknown");
        console2.log("Chain ID:", block.chainid);
        console2.log("");
        console2.log("--- Mock Infrastructure ---");
        console2.log("Test USDC:              ", address(testUSDC));
        console2.log("MockCTF:                ", address(mockCTF));
        console2.log("PolymarketSimulator:    ", address(simulator));
        console2.log("");
        console2.log("--- Conviction Market Core ---");
        console2.log("TestnetPolymarketAdapter:", address(adapter));
        console2.log("ConvictionMarket:        ", address(market));
        console2.log("ConvictionPool:          ", address(pool));
        console2.log("ConvictionPoints (proxy):", address(convictionPoints));
        console2.log("");
        console2.log("--- Configuration ---");
        console2.log("Fee Collector:          ", deployer);
        console2.log("Base Fee:               ", market.FEE_BASE(), "bps (3%)");
        console2.log("Min Fee (Bitcoin tier): ", market.FEE_BITCOIN(), "bps (1%)");
        console2.log("Claims:                  Require market resolution");
        console2.log("");
        console2.log("--- Faucet ---");
        console2.log("Initial USDC minted:     1,000,000 USDC");
        console2.log("");
        console2.log("========================================");
        console2.log("  NEXT STEPS                            ");
        console2.log("========================================");
        console2.log("");
        console2.log("1. Run seed script to add sample markets:");
        console2.log("   forge script script/seed-testnet.s.sol --rpc-url $POLYGON_AMOY_RPC_URL --broadcast");
        console2.log("");
        console2.log("2. Use PolymarketSimulator to add more markets:");
        console2.log("   simulator.addMarket(conditionId, question, outcomes, endTime, imageUrl)");
        console2.log("");
        console2.log("3. Users can get test positions via MockCTF:");
        console2.log("   mockCTF.mintPosition(conditionId, outcomeIndex, amount)");
        console2.log("");
        console2.log("4. Create bounties on ConvictionMarket:");
        console2.log("   market.createBounty(adapter, conditionId, outcome, amount, minStake, expiry, type)");
        console2.log("");
        console2.log("========================================");

        // Output JSON for programmatic use
        console2.log("\n--- JSON Output for Scripts ---");
        console2.log("{");
        console2.log('  "testUSDC": "', address(testUSDC), '",');
        console2.log('  "mockCTF": "', address(mockCTF), '",');
        console2.log('  "polymarketSimulator": "', address(simulator), '",');
        console2.log('  "testnetAdapter": "', address(adapter), '",');
        console2.log('  "convictionMarket": "', address(market), '",');
        console2.log('  "convictionPool": "', address(pool), '",');
        console2.log('  "convictionPoints": "', address(convictionPoints), '",');
        console2.log('  "chainId":', block.chainid);
        console2.log("}");
    }
}

/// @title DeployTestnetSimulatorLocal
/// @notice Deploy to local Anvil for development
/// @dev Run with: forge script script/DeployTestnetSimulator.s.sol:DeployTestnetSimulatorLocal --broadcast
contract DeployTestnetSimulatorLocal is Script {
    function run() external {
        // Use Anvil's default account
        uint256 deployerPrivateKey = 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80;
        address deployer = vm.addr(deployerPrivateKey);

        console2.log("=== Local Simulator Deployment ===");
        console2.log("Deployer:", deployer);

        vm.startBroadcast(deployerPrivateKey);

        // Deploy Mock USDC
        MockERC20 testUSDC = new MockERC20("Test USD Coin", "USDC", 6);
        console2.log("Test USDC:", address(testUSDC));

        // Deploy MockCTF
        MockCTF mockCTF = new MockCTF(address(testUSDC));
        console2.log("MockCTF:", address(mockCTF));

        // Deploy PolymarketSimulator
        PolymarketSimulator simulator = new PolymarketSimulator(address(mockCTF));
        console2.log("PolymarketSimulator:", address(simulator));

        // Deploy TestnetPolymarketAdapter
        TestnetPolymarketAdapter adapter = new TestnetPolymarketAdapter(address(mockCTF), address(testUSDC));
        console2.log("TestnetPolymarketAdapter:", address(adapter));

        // Deploy ConvictionPoints (UUPS proxy)
        ConvictionPoints cpImpl = new ConvictionPoints();
        bytes memory initData = abi.encodeWithSelector(ConvictionPoints.initialize.selector, deployer);
        ERC1967Proxy cpProxy = new ERC1967Proxy(address(cpImpl), initData);
        ConvictionPoints convictionPoints = ConvictionPoints(address(cpProxy));
        console2.log("ConvictionPoints:", address(convictionPoints));

        // Deploy ConvictionMarket
        ConvictionMarket market = new ConvictionMarket(address(testUSDC), deployer);
        console2.log("ConvictionMarket:", address(market));

        // Deploy ConvictionPool
        ConvictionPool pool = new ConvictionPool(address(testUSDC), deployer);
        console2.log("ConvictionPool:", address(pool));

        // Wire everything
        market.setAdapterEnabled(address(adapter), true);
        pool.setAdapterEnabled(address(adapter), true);
        market.setConvictionPoints(address(convictionPoints));
        pool.setConvictionPoints(address(convictionPoints));
        convictionPoints.setMinter(address(market), true);
        convictionPoints.setMinter(address(pool), true);

        // Mint test USDC
        testUSDC.mint(deployer, 10_000_000e6); // 10M for local testing

        vm.stopBroadcast();

        console2.log("\n=== Local Deployment Complete ===");
        console2.log("All contracts wired and ready for testing");
    }
}
