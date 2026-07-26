// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import {Script, console2} from "forge-std/Script.sol";
import {ConvictionMarket} from "../src/ConvictionMarket.sol";
import {ConvictionPoints} from "../src/ConvictionPoints.sol";
import {ConvictionPool} from "../src/ConvictionPool.sol";
import {PolymarketAdapter} from "../src/adapters/PolymarketAdapter.sol";
import {ERC1967Proxy} from "@openzeppelin/contracts/proxy/ERC1967/ERC1967Proxy.sol";

/// @title DeployToFork
/// @notice Deploy Conviction Market contracts to a Polygon mainnet fork
/// @dev This script deploys contracts pointing to REAL Polymarket CTF and USDC
///
/// Usage:
///   # Start the fork first
///   ./script/fork-test.sh --bg
///
///   # Deploy contracts to fork
///   forge script script/deploy-to-fork.s.sol:DeployToFork \
///     --rpc-url http://localhost:8545 \
///     --broadcast \
///     -vvv
///
/// The deployed contracts will work with real Polymarket positions!
contract DeployToFork is Script {
    // ============ Real Polygon Mainnet Addresses ============

    /// @notice Polymarket CTF (Conditional Token Framework)
    address constant CTF = 0x4D97DCd97eC945f40cF65F87097ACe5EA0476045;

    /// @notice USDC.e on Polygon mainnet
    address constant USDC = 0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174;

    /// @notice CTF Exchange for order matching
    address constant CTF_EXCHANGE = 0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E;

    // ============ Anvil Default Accounts ============

    /// @notice Anvil account 0 private key
    uint256 constant ANVIL_PRIVATE_KEY_0 = 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80;

    /// @notice Anvil account 0 address
    address constant ANVIL_ACCOUNT_0 = 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266;

    // ============ Deployed Contract Addresses (set after deployment) ============

    ConvictionMarket public market;
    ConvictionPoints public convictionPoints;
    ConvictionPool public pool;
    PolymarketAdapter public adapter;

    function run() external virtual {
        // Use Anvil's default account or custom key
        uint256 deployerKey = vm.envOr("PRIVATE_KEY", ANVIL_PRIVATE_KEY_0);
        address deployer = vm.addr(deployerKey);

        console2.log("=== Deploying to Polygon Fork ===");
        console2.log("Deployer:", deployer);
        console2.log("Chain ID:", block.chainid);
        console2.log("");

        // Verify we're on a fork (chain ID should be 137 for Polygon)
        require(block.chainid == 137 || block.chainid == 31337, "Not on Polygon fork");

        vm.startBroadcast(deployerKey);

        // 1. Deploy PolymarketAdapter (points to real CTF)
        adapter = new PolymarketAdapter();
        console2.log("PolymarketAdapter deployed:", address(adapter));
        console2.log("  -> Points to CTF:", CTF);
        console2.log("  -> Uses collateral:", USDC);

        // 2. Deploy ConvictionPoints (UUPS proxy)
        ConvictionPoints cpImpl = new ConvictionPoints();
        console2.log("ConvictionPoints implementation:", address(cpImpl));

        bytes memory cpInitData = abi.encodeWithSelector(
            ConvictionPoints.initialize.selector,
            deployer
        );
        ERC1967Proxy cpProxy = new ERC1967Proxy(address(cpImpl), cpInitData);
        convictionPoints = ConvictionPoints(address(cpProxy));
        console2.log("ConvictionPoints proxy:", address(convictionPoints));

        // 3. Deploy ConvictionMarket with REAL USDC
        market = new ConvictionMarket(USDC, deployer);
        console2.log("ConvictionMarket deployed:", address(market));
        console2.log("  -> Uses escrow token:", USDC);

        // 4. Deploy ConvictionPool with REAL USDC
        pool = new ConvictionPool(USDC, deployer);
        console2.log("ConvictionPool deployed:", address(pool));

        // 5. Configure ConvictionMarket
        market.setAdapterEnabled(address(adapter), true);
        market.setConvictionPoints(address(convictionPoints));
        console2.log("Market configured with adapter and points");

        // 6. Configure ConvictionPool
        pool.setAdapterEnabled(address(adapter), true);
        pool.setConvictionPoints(address(convictionPoints));
        console2.log("Pool configured with adapter and points");

        // 7. Authorize minters on ConvictionPoints
        convictionPoints.setMinter(address(market), true);
        convictionPoints.setMinter(address(pool), true);
        console2.log("Market and Pool authorized as CP minters");

        vm.stopBroadcast();

        // Print deployment summary
        _printSummary(deployer);

        // Write addresses to file for easy reference
        _writeAddressesFile();
    }

    function _printSummary(address deployer) internal view {
        console2.log("");
        console2.log("============================================================");
        console2.log("           DEPLOYMENT SUMMARY - POLYGON FORK");
        console2.log("============================================================");
        console2.log("");
        console2.log("Deployed Contracts:");
        console2.log("  ConvictionMarket:    ", address(market));
        console2.log("  ConvictionPool:      ", address(pool));
        console2.log("  ConvictionPoints:    ", address(convictionPoints));
        console2.log("  PolymarketAdapter:   ", address(adapter));
        console2.log("");
        console2.log("External Contracts (Real Polygon):");
        console2.log("  USDC.e:              ", USDC);
        console2.log("  Polymarket CTF:      ", CTF);
        console2.log("  CTF Exchange:        ", CTF_EXCHANGE);
        console2.log("");
        console2.log("Configuration:");
        console2.log("  Fee Collector:       ", deployer);
        console2.log("  Base Fee:            ", market.FEE_BASE(), "bps (3%)");
        console2.log("  Min Fee (Bitcoin):   ", market.FEE_BITCOIN(), "bps (1%)");
        console2.log("  Claims:               Require market resolution");
        console2.log("");
        console2.log("============================================================");
        console2.log("");
        console2.log("Next Steps:");
        console2.log("  1. Run setup script to fund test accounts:");
        console2.log("     forge script script/setup-fork-test.s.sol --rpc-url http://localhost:8545 --broadcast");
        console2.log("");
        console2.log("  2. Interact with contracts via cast or frontend");
        console2.log("");
        console2.log("  3. See FORK_TESTING.md for detailed testing guide");
        console2.log("============================================================");
    }

    function _writeAddressesFile() internal {
        // Create a simple JSON-like output for programmatic use
        string memory output = string(abi.encodePacked(
            "# Fork Deployment Addresses\n",
            "# Generated by deploy-to-fork.s.sol\n\n",
            "CONVICTION_MARKET=", vm.toString(address(market)), "\n",
            "CONVICTION_POOL=", vm.toString(address(pool)), "\n",
            "CONVICTION_POINTS=", vm.toString(address(convictionPoints)), "\n",
            "POLYMARKET_ADAPTER=", vm.toString(address(adapter)), "\n",
            "USDC=", vm.toString(USDC), "\n",
            "CTF=", vm.toString(CTF), "\n",
            "CTF_EXCHANGE=", vm.toString(CTF_EXCHANGE), "\n"
        ));

        vm.writeFile("fork-addresses.env", output);
        console2.log("Addresses written to: fork-addresses.env");
    }
}

/// @title DeployToForkQuick
/// @notice Quick deployment without verbose output
/// @dev Usage: forge script script/deploy-to-fork.s.sol:DeployToForkQuick --rpc-url http://localhost:8545 --broadcast
contract DeployToForkQuick is DeployToFork {
    function run() external override {
        uint256 deployerKey = vm.envOr("PRIVATE_KEY", ANVIL_PRIVATE_KEY_0);

        vm.startBroadcast(deployerKey);

        // Quick deploy all contracts
        adapter = new PolymarketAdapter();

        ConvictionPoints cpImpl = new ConvictionPoints();
        bytes memory cpInitData = abi.encodeWithSelector(ConvictionPoints.initialize.selector, vm.addr(deployerKey));
        ERC1967Proxy cpProxy = new ERC1967Proxy(address(cpImpl), cpInitData);
        convictionPoints = ConvictionPoints(address(cpProxy));

        market = new ConvictionMarket(USDC, vm.addr(deployerKey));
        pool = new ConvictionPool(USDC, vm.addr(deployerKey));

        // Configure
        market.setAdapterEnabled(address(adapter), true);
        market.setConvictionPoints(address(convictionPoints));
        pool.setAdapterEnabled(address(adapter), true);
        pool.setConvictionPoints(address(convictionPoints));
        convictionPoints.setMinter(address(market), true);
        convictionPoints.setMinter(address(pool), true);

        vm.stopBroadcast();

        console2.log("ConvictionMarket:", address(market));
        console2.log("ConvictionPool:", address(pool));
        console2.log("ConvictionPoints:", address(convictionPoints));
        console2.log("PolymarketAdapter:", address(adapter));
    }
}
