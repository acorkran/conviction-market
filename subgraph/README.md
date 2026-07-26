# Conviction Market Subgraph

> The Graph subgraph for indexing Conviction Market events

**Status:** ✅ Deployed to Local Graph Node (syncing Polygon Amoy)

**Query Endpoint:** `http://localhost:6999/subgraphs/name/conviction-market/conviction-market`

---

## Overview

This subgraph indexes:
- Bounty lifecycle events (created, accepted, completed, etc.)
- User activity (sponsors and expressors)
- Protocol statistics (volume, fees collected)

---

## Deployment

```bash
# Install Graph CLI
npm install -g @graphprotocol/graph-cli

# Initialize (after deploying contracts)
graph init --from-contract <CONTRACT_ADDRESS> \
  --network matic \
  --abi ../contracts/out/ConvictionMarket.sol/ConvictionMarket.json \
  conviction-market/conviction-market-subgraph

# Generate types
graph codegen

# Build
graph build

# Deploy to hosted service
graph deploy --node https://api.thegraph.com/deploy/ \
  --ipfs https://api.thegraph.com/ipfs/ \
  <GITHUB_USER>/conviction-market
```

---

## Entities

### Bounty
Represents a single bounty created by a sponsor.

### User  
Tracks both sponsor and expressor activity for an address.

### Protocol
Singleton entity for global protocol statistics.

### BountySnapshot
Historical snapshots of bounty state changes.

---

## Example Queries

### Get Open Bounties
```graphql
{
  bounties(where: { status: OPEN }, orderBy: bountyAmount, orderDirection: desc) {
    id
    bountyId
    sponsor
    conditionId
    desiredPosition
    bountyAmount
    minStakeRequired
    expiresAt
  }
}
```

### Get User Activity
```graphql
{
  user(id: "0x...") {
    bountiesCreated {
      id
      bountyAmount
      status
    }
    bountiesAccepted {
      id
      bountyAmount
      status
    }
    totalSponsored
    totalEarned
  }
}
```

### Get Protocol Stats
```graphql
{
  protocol(id: "singleton") {
    totalBounties
    totalVolume
    totalFees
    totalCompleted
  }
}
```

---

## Files

- `schema.graphql` — Entity definitions
- `subgraph.yaml` — Manifest (needs contract address)
- `src/mapping.ts` — Event handlers (to be written)
