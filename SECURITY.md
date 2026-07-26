# Security

> Security considerations for Conviction Market

---

## Reporting Vulnerabilities

If you discover a security vulnerability, please report it privately:

1. **Do not** open a public issue
2. Email details to [TBD - security email]
3. Include steps to reproduce
4. Allow 48 hours for initial response

---

## Threat Model

### Trust Assumptions

| Party | Trust Level | What They Can Do |
|-------|-------------|------------------|
| Contract Owner | High | Enable/disable adapters, set fees, set fee collector |
| Sponsors | Low | Create bounties, cancel own bounties |
| Expressors | Low | Accept bounties, submit proofs, claim payouts |
| Challengers | Low | Challenge proofs (with bond) |
| Adapters | Medium | Return verification results (must be owner-enabled) |

### Attack Vectors

#### 1. Reentrancy
**Risk:** Medium → Mitigated
**Mitigation:** ReentrancyGuard on all state-changing functions

#### 2. Flash Loan Attacks
**Risk:** Low
**Analysis:** Position verification checks current balance. Could theoretically flash-loan CTF tokens, but:
- CTF tokens are ERC-1155, flash loans less common
- 24h challenge period provides time for detection
- Economic incentive for challengers

#### 3. Oracle Manipulation
**Risk:** Low
**Analysis:** We verify actual token balances on-chain, not prices. No external oracle dependency for core flow.

#### 4. Malicious Adapter
**Risk:** Medium → Mitigated
**Mitigation:** Only owner can enable adapters. Adapters are audited before enabling.

#### 5. Front-Running
**Risk:** Low
**Analysis:** 
- Bounty acceptance: First-come-first-served, no MEV advantage
- Proof submission: Only expressor can submit
- Challenge: First challenger wins, but bond requirement limits griefing

#### 6. Denial of Service
**Risk:** Low
**Analysis:**
- No unbounded loops
- No external calls in loops
- Storage-bound operations only

#### 7. Integer Overflow
**Risk:** None
**Mitigation:** Solidity 0.8+ has built-in overflow protection

#### 8. Timestamp Dependence
**Risk:** Low
**Analysis:** We use timestamps for:
- Bounty expiry (days/weeks scale)
- Proof deadline (days scale)
- Challenge period (24 hours)

Block timestamp manipulation is ±15 seconds, irrelevant at these timescales.

---

## Known Limitations

### 1. Proxy Wallet Detection
**Issue:** Polymarket users often have Safe proxy wallets. Position may be in proxy, not EOA.
**Status:** Not fully addressed in MVP
**Mitigation:** Document requirement for direct CTF holdings, or query proxy ownership

### 2. Position Timing
**Issue:** Cannot verify position was acquired AFTER bounty acceptance
**Status:** Not addressed in MVP
**Mitigation:** 
- Challenge mechanism catches obvious fraud
- Future: Subgraph query for transfer timestamps

### 3. Challenge Resolution
**Issue:** Currently just flags as challenged, no automated resolution
**Status:** Manual in MVP
**Future:** UMA integration, DAO voting, or similar

### 4. Griefing via Challenges
**Issue:** Anyone can challenge with 100 USDC bond
**Risk:** Low — challenger loses bond if claim is valid
**Mitigation:** Bond is forfeited to protocol/expressor if challenge is invalid

---

## Security Features

### Access Control
```solidity
// Owner-only functions
setAdapterEnabled(address, bool)
setProtocolFee(uint256)
setFeeCollector(address)

// Sponsor-only
cancelBounty(bountyId) // only if OPEN

// Expressor-only
submitProof(bountyId)
claimBounty(bountyId)
```

### Funds Safety
- USDC held in contract escrow
- SafeERC20 for all transfers
- Only released on valid completion or cancellation/expiry

### State Machine Enforcement
```
OPEN → CLAIMED → COMPLETED
OPEN → CANCELLED
OPEN → EXPIRED
CLAIMED → EXPIRED (no proof)
```

All transitions are one-way and properly gated.

---

## Audit Status

| Component | Status | Auditor |
|-----------|--------|---------|
| ConvictionMarket.sol | Not audited | - |
| PolymarketAdapter.sol | Not audited | - |
| Subgraph | Not audited | - |

**Note:** An audit is recommended before mainnet deployment with significant value at risk.

---

## Bug Bounty

**Status:** Not active yet

When launched, bounty ranges:
- Critical (funds at risk): Up to $10,000
- High (significant impact): Up to $5,000
- Medium (limited impact): Up to $1,000
- Low (informational): Up to $100

---

## Security Checklist

Before mainnet:

- [ ] Internal code review
- [ ] All tests passing
- [ ] Fork tests with real data
- [ ] Fuzz testing
- [ ] Invariant testing
- [ ] Static analysis (Slither)
- [ ] Gas optimization review
- [ ] Access control verification
- [ ] Event emission verification
- [ ] External review (audit if funded)

---

## Dependencies

| Dependency | Version | Purpose |
|------------|---------|---------|
| OpenZeppelin | 5.x | ReentrancyGuard, Ownable, SafeERC20 |
| forge-std | latest | Testing |

Both are well-audited, widely-used libraries.

---

## Emergency Procedures

### Pause (not implemented in MVP)
If implemented:
```solidity
function pause() external onlyOwner {
    _pause();
}
```

### Disable Adapter
```solidity
// Prevents new bounties for that market type
setAdapterEnabled(adapterAddress, false);
```

### Transfer Ownership
```solidity
// In emergency, transfer to multisig
transferOwnership(newOwner);
```

---

## Contact

For security concerns:
- Email: [TBD]
- Telegram: [TBD]
- Do not discuss vulnerabilities publicly until resolved
