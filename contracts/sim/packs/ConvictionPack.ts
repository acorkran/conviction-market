/**
 * ConvictionPack - Simulates Conviction Market protocol logic
 *
 * Models the bounty lifecycle without actual contract deployment.
 * Useful for testing mechanism design and agent strategies.
 */

import type { Action, ActionResult, Pack, WorldState } from '@elata-biosciences/agentforge';

// Bounty status enum
export enum BountyStatus {
  OPEN = 0,
  ACCEPTED = 1,
  COMPLETED = 2,
  EXPIRED = 3,
  CANCELLED = 4,
}

// Bounty type enum
export enum BountyType {
  NEW_POSITION = 0,
  HOLDING = 1,
}

export interface Bounty {
  id: number;
  sponsor: string;
  bountyAmount: number;
  minStakeRequired: number;
  conditionId: string;
  desiredOutcome: number;
  status: BountyStatus;
  bountyType: BountyType;
  createdAt: number;
  expiresAt: number;
  expressor?: string;
  acceptedAt?: number;
}

export interface Market {
  conditionId: string;
  resolved: boolean;
  winningOutcome?: number;
  createdAt: number;
}

export interface AgentBalance {
  usdc: number;
  positions: Map<string, number>; // conditionId_outcome -> balance
}

export interface ConvictionWorldState extends WorldState {
  tick: number;
  timestamp: number;
  bounties: Bounty[];
  markets: Market[];
  agentBalance: AgentBalance;
  protocolStats: {
    totalVolume: number;
    totalFees: number;
    bountiesCreated: number;
    bountiesAccepted: number;
    bountiesClaimed: number;
    bountiesExpired: number;
  };
}

export interface ConvictionPackConfig {
  /** Initial USDC balance for each agent */
  initialUSDC?: number;
  /** Protocol fee in basis points (default: 300 = 3%) */
  protocolFeeBps?: number;
  /** Number of pre-created markets */
  marketCount?: number;
}

export class ConvictionPack implements Pack {
  readonly name = 'ConvictionPack';

  private config: Required<ConvictionPackConfig>;
  private bounties: Map<number, Bounty> = new Map();
  private markets: Map<string, Market> = new Map();
  private balances: Map<string, AgentBalance> = new Map();
  private nextBountyId = 1;
  private currentTick = 0;
  private currentTimestamp = 0;
  private currentAgentId = '';

  // Protocol stats
  private totalVolume = 0;
  private totalFees = 0;
  private bountiesCreated = 0;
  private bountiesAccepted = 0;
  private bountiesClaimed = 0;
  private bountiesExpired = 0;

  constructor(config: ConvictionPackConfig = {}) {
    this.config = {
      initialUSDC: config.initialUSDC ?? 10000,
      protocolFeeBps: config.protocolFeeBps ?? 300,
      marketCount: config.marketCount ?? 5,
    };
  }

  async initialize(): Promise<void> {
    // Create initial markets
    for (let i = 0; i < this.config.marketCount; i++) {
      const conditionId = `market_${i}`;
      this.markets.set(conditionId, {
        conditionId,
        resolved: false,
        createdAt: 0,
      });
    }
  }

  onTick(tick: number, timestamp: number): void {
    this.currentTick = tick;
    this.currentTimestamp = timestamp;

    // Check for expired bounties
    for (const bounty of this.bounties.values()) {
      if (bounty.status === BountyStatus.OPEN && timestamp >= bounty.expiresAt) {
        bounty.status = BountyStatus.EXPIRED;
        this.bountiesExpired++;

        // Refund sponsor
        const sponsor = this.getOrCreateBalance(bounty.sponsor);
        sponsor.usdc += bounty.bountyAmount;
      }
    }
  }

  setCurrentAgent(agentId: string): void {
    this.currentAgentId = agentId;
    // Ensure agent has balance
    this.getOrCreateBalance(agentId);
  }

  getWorldState(): ConvictionWorldState {
    const agentBalance = this.getOrCreateBalance(this.currentAgentId);

    return {
      tick: this.currentTick,
      timestamp: this.currentTimestamp,
      bounties: Array.from(this.bounties.values()),
      markets: Array.from(this.markets.values()),
      agentBalance: {
        usdc: agentBalance.usdc,
        positions: agentBalance.positions,
      },
      protocolStats: {
        totalVolume: this.totalVolume,
        totalFees: this.totalFees,
        bountiesCreated: this.bountiesCreated,
        bountiesAccepted: this.bountiesAccepted,
        bountiesClaimed: this.bountiesClaimed,
        bountiesExpired: this.bountiesExpired,
      },
    };
  }

  async executeAction(action: Action, agentId: string): Promise<ActionResult> {
    try {
      switch (action.name) {
        case 'createBounty':
          return this.executeCreateBounty(action, agentId);
        case 'acceptBounty':
          return this.executeAcceptBounty(action, agentId);
        case 'claimBounty':
          return this.executeClaimBounty(action, agentId);
        case 'cancelBounty':
          return this.executeCancelBounty(action, agentId);
        case 'resolveMarket':
          return this.executeResolveMarket(action);
        case 'takePosition':
          return this.executeTakePosition(action, agentId);
        default:
          return { ok: false, error: `Unknown action: ${action.name}` };
      }
    } catch (err) {
      return { ok: false, error: (err as Error).message };
    }
  }

  private executeCreateBounty(action: Action, agentId: string): ActionResult {
    const { conditionId, desiredOutcome, bountyAmount, minStakeRequired, expiresAt, bountyType } =
      action.params as {
        conditionId: string;
        desiredOutcome: number;
        bountyAmount: number;
        minStakeRequired: number;
        expiresAt: number;
        bountyType: BountyType;
      };

    const balance = this.getOrCreateBalance(agentId);

    // Check balance
    if (balance.usdc < bountyAmount) {
      return { ok: false, error: 'Insufficient USDC balance' };
    }

    // Check market exists and is not resolved
    const market = this.markets.get(conditionId);
    if (!market) {
      return { ok: false, error: 'Market not found' };
    }
    if (market.resolved) {
      return { ok: false, error: 'Market already resolved' };
    }

    // Deduct balance
    balance.usdc -= bountyAmount;

    // Create bounty
    const bountyId = this.nextBountyId++;
    const bounty: Bounty = {
      id: bountyId,
      sponsor: agentId,
      bountyAmount,
      minStakeRequired,
      conditionId,
      desiredOutcome,
      status: BountyStatus.OPEN,
      bountyType,
      createdAt: this.currentTimestamp,
      expiresAt,
    };
    this.bounties.set(bountyId, bounty);

    this.totalVolume += bountyAmount;
    this.bountiesCreated++;

    return {
      ok: true,
      events: [{ name: 'BountyCreated', args: { bountyId, sponsor: agentId, bountyAmount } }],
    };
  }

  private executeAcceptBounty(action: Action, agentId: string): ActionResult {
    const { bountyId } = action.params as { bountyId: number };

    const bounty = this.bounties.get(bountyId);
    if (!bounty) {
      return { ok: false, error: 'Bounty not found' };
    }
    if (bounty.status !== BountyStatus.OPEN) {
      return { ok: false, error: 'Bounty not open' };
    }

    // Check market not resolved
    const market = this.markets.get(bounty.conditionId);
    if (market?.resolved) {
      return { ok: false, error: 'Market already resolved' };
    }

    // Check expiry
    if (this.currentTimestamp >= bounty.expiresAt) {
      return { ok: false, error: 'Bounty expired' };
    }

    // Accept bounty
    bounty.status = BountyStatus.ACCEPTED;
    bounty.expressor = agentId;
    bounty.acceptedAt = this.currentTimestamp;

    this.bountiesAccepted++;

    return {
      ok: true,
      events: [{ name: 'BountyAccepted', args: { bountyId, expressor: agentId } }],
    };
  }

  private executeClaimBounty(action: Action, agentId: string): ActionResult {
    const { bountyId } = action.params as { bountyId: number };

    const bounty = this.bounties.get(bountyId);
    if (!bounty) {
      return { ok: false, error: 'Bounty not found' };
    }
    if (bounty.status !== BountyStatus.ACCEPTED) {
      return { ok: false, error: 'Bounty not accepted' };
    }
    if (bounty.expressor !== agentId) {
      return { ok: false, error: 'Not the expressor' };
    }

    // Check market resolved
    const market = this.markets.get(bounty.conditionId);
    if (!market?.resolved) {
      return { ok: false, error: 'Market not resolved' };
    }

    // Check position held
    const balance = this.getOrCreateBalance(agentId);
    const positionKey = `${bounty.conditionId}_${bounty.desiredOutcome}`;
    const positionBalance = balance.positions.get(positionKey) ?? 0;
    if (positionBalance < bounty.minStakeRequired) {
      return { ok: false, error: 'Insufficient position' };
    }

    // Calculate payout
    const fee = Math.floor((bounty.bountyAmount * this.config.protocolFeeBps) / 10000);
    const payout = bounty.bountyAmount - fee;

    // Update state
    bounty.status = BountyStatus.COMPLETED;
    balance.usdc += payout;
    this.totalFees += fee;
    this.bountiesClaimed++;

    return {
      ok: true,
      events: [{ name: 'BountyClaimed', args: { bountyId, expressor: agentId, payout, fee } }],
    };
  }

  private executeCancelBounty(action: Action, agentId: string): ActionResult {
    const { bountyId } = action.params as { bountyId: number };

    const bounty = this.bounties.get(bountyId);
    if (!bounty) {
      return { ok: false, error: 'Bounty not found' };
    }
    if (bounty.status !== BountyStatus.OPEN) {
      return { ok: false, error: 'Bounty not open' };
    }
    if (bounty.sponsor !== agentId) {
      return { ok: false, error: 'Not the sponsor' };
    }

    // Refund
    const balance = this.getOrCreateBalance(agentId);
    balance.usdc += bounty.bountyAmount;
    bounty.status = BountyStatus.CANCELLED;

    return {
      ok: true,
      events: [{ name: 'BountyCancelled', args: { bountyId } }],
    };
  }

  private executeResolveMarket(action: Action): ActionResult {
    const { conditionId, winningOutcome } = action.params as {
      conditionId: string;
      winningOutcome: number;
    };

    const market = this.markets.get(conditionId);
    if (!market) {
      return { ok: false, error: 'Market not found' };
    }
    if (market.resolved) {
      return { ok: false, error: 'Market already resolved' };
    }

    market.resolved = true;
    market.winningOutcome = winningOutcome;

    return {
      ok: true,
      events: [{ name: 'MarketResolved', args: { conditionId, winningOutcome } }],
    };
  }

  private executeTakePosition(action: Action, agentId: string): ActionResult {
    const { conditionId, outcomeIndex, amount } = action.params as {
      conditionId: string;
      outcomeIndex: number;
      amount: number;
    };

    const balance = this.getOrCreateBalance(agentId);
    const positionKey = `${conditionId}_${outcomeIndex}`;

    // Simulate taking position (in reality this would cost USDC, but we simplify)
    const currentPosition = balance.positions.get(positionKey) ?? 0;
    balance.positions.set(positionKey, currentPosition + amount);

    return {
      ok: true,
      events: [{ name: 'PositionTaken', args: { conditionId, outcomeIndex, amount } }],
    };
  }

  private getOrCreateBalance(agentId: string): AgentBalance {
    let balance = this.balances.get(agentId);
    if (!balance) {
      balance = {
        usdc: this.config.initialUSDC,
        positions: new Map(),
      };
      this.balances.set(agentId, balance);
    }
    return balance;
  }

  getMetrics(): Record<string, number | bigint | string> {
    return {
      totalVolume: this.totalVolume,
      totalFees: this.totalFees,
      bountiesCreated: this.bountiesCreated,
      bountiesAccepted: this.bountiesAccepted,
      bountiesClaimed: this.bountiesClaimed,
      bountiesExpired: this.bountiesExpired,
      activeMarkets: Array.from(this.markets.values()).filter((m) => !m.resolved).length,
      resolvedMarkets: Array.from(this.markets.values()).filter((m) => m.resolved).length,
      openBounties: Array.from(this.bounties.values()).filter(
        (b) => b.status === BountyStatus.OPEN
      ).length,
      acceptedBounties: Array.from(this.bounties.values()).filter(
        (b) => b.status === BountyStatus.ACCEPTED
      ).length,
    };
  }

  async cleanup(): Promise<void> {
    // Nothing to clean up for toy simulation
  }

  // Helper for external access
  getMarkets(): Market[] {
    return Array.from(this.markets.values());
  }

  getBounties(): Bounty[] {
    return Array.from(this.bounties.values());
  }
}

export default ConvictionPack;
