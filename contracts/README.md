# Conviction Market Contracts

Smart contracts for the Conviction Market protocol — a permissionless coordination layer for prediction market position incentives.

## Overview

```
contracts/
├── src/
│   ├── ConvictionMarket.sol          # Main protocol contract
│   ├── interfaces/
│   │   ├── IConditionalTokens.sol    # Gnosis CTF interface
│   │   └── IMarketAdapter.sol        # Market adapter interface
│   └── adapters/
│       └── PolymarketAdapter.sol     # Polymarket CTF verification
├── test/
│   └── ConvictionMarket.t.sol        # Foundry tests
├── script/
│   └── Deploy.s.sol                  # Deployment scripts
├── foundry.toml
└── .env.example
```

## Quick Start

### Prerequisites

- [Foundry](https://book.getfoundry.sh/getting-started/installation)
- Node.js 18+ (for tooling)

### Setup

```bash
cd contracts

# Install dependencies
forge install OpenZeppelin/openzeppelin-contracts --no-commit
forge install foundry-rs/forge-std --no-commit

# Copy environment file
cp .env.example .env
# Edit .env with your values

# Build
forge build

# Test (local)
forge test

# Test with Polygon fork (verifies real CTF positions)
forge test --fork-url $POLYGON_RPC_URL -vvv
```

## Contracts

### ConvictionMarket.sol

Main protocol contract handling:
- **Bounty creation** — Sponsors deposit USDC and specify target market, position, stake requirements
- **Bounty acceptance** — Expressors commit to taking positions
- **Proof submission** — Expressors submit proof they've taken position
- **Challenge mechanism** — 24h challenge period with 100 USDC bond
- **Payout distribution** — 4% protocol fee, 96% to expressor

**Key Functions:**
```solidity
createBounty(adapter, conditionId, position, amount, minStake, expiry, deadline)
acceptBounty(bountyId)
submitProof(bountyId)
claimBounty(bountyId)
challengeProof(bountyId)
expireBounty(bountyId)
```

### PolymarketAdapter.sol

Verifies positions on Polymarket via Gnosis Conditional Token Framework (CTF):

```solidity
// Verify a holder has sufficient position
verifyPosition(conditionId, holder, position, minAmount) → (valid, balance)

// Get position balance
getPositionBalance(conditionId, holder, position) → balance

// Get both YES and NO balances
getPositions(conditionId, holder) → (yesBalance, noBalance)
```

**How CTF Verification Works:**
1. Each Polymarket market has a `conditionId` (bytes32)
2. Positions are ERC-1155 tokens with `positionId` derived from:
   - `collateralToken` (USDC)
   - `collectionId` = CTF.getCollectionId(parentCollectionId, conditionId, indexSet)
3. indexSet: 1 = YES, 2 = NO
4. We call `CTF.balanceOf(holder, positionId)` to verify

## Deployment

### Local (Anvil)

```bash
# Start Anvil
anvil

# In another terminal
forge script script/Deploy.s.sol:DeployLocal --broadcast
```

### Polygon Amoy (Testnet)

```bash
# Set your private key in .env
source .env

forge script script/Deploy.s.sol:DeployPolygon \
  --rpc-url $POLYGON_AMOY_RPC_URL \
  --broadcast \
  --verify
```

### Polygon Mainnet

```bash
forge script script/Deploy.s.sol:DeployPolygon \
  --rpc-url $POLYGON_RPC_URL \
  --broadcast \
  --verify
```

## Testing

```bash
# Run all tests
forge test

# Run with verbosity
forge test -vvv

# Run specific test
forge test --match-test test_CreateBounty

# Run fork tests (requires RPC)
forge test --fork-url $POLYGON_RPC_URL

# Gas report
forge test --gas-report
```

## Key External Contracts (Polygon)

| Contract | Address | Purpose |
|----------|---------|---------|
| Polymarket CTF | `0x4D97DCd97eC945f40cF65F87097ACe5EA0476045` | Position verification (ERC-1155) |
| USDC.e | `0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174` | Collateral/escrow |
| CTF Exchange | `0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E` | Order matching |

## Protocol Parameters

| Parameter | Value | Description |
|-----------|-------|-------------|
| Protocol Fee | 4% (400 bps) | Fee taken from bounty payouts |
| Challenge Period | 24 hours | Time window to challenge proofs |
| Challenge Bond | 100 USDC | Bond required to challenge |
| Min Bounty | 1 USDC | Minimum bounty amount |

## Security

- [x] ReentrancyGuard on all state-changing functions
- [x] SafeERC20 for token transfers
- [x] Ownable for admin functions
- [ ] Internal review (TODO)
- [ ] External audit (TODO if funded)

## License

MIT
