/**
 * SponsorAgent - Creates bounties on Conviction Market
 */

import { BaseAgent } from '@elata-biosciences/agentforge';
import type { Action, TickContext } from '@elata-biosciences/agentforge';
import { BountyStatus, BountyType, type ConvictionWorldState } from '../packs/ConvictionPack.js';

export class SponsorAgent extends BaseAgent {
  constructor(id: string, params: Record<string, unknown> = {}) {
    super(id, params);
  }

  async step(ctx: TickContext): Promise<Action | null> {
    const world = ctx.world as ConvictionWorldState;

    const createProbability = this.getParam('createProbability', 0.3);
    const cancelProbability = this.getParam('cancelProbability', 0.05);
    const minBountyAmount = this.getParam('minBountyAmount', 10);
    const maxBountyAmount = this.getParam('maxBountyAmount', 100);
    const minStakeMultiplier = this.getParam('minStakeMultiplier', 5);
    const maxStakeMultiplier = this.getParam('maxStakeMultiplier', 20);
    const expiryTicks = this.getParam('expiryTicks', 48);
    const outcomePreference = this.getParam('outcomePreference', 0.5);

    // Maybe cancel an existing bounty
    const myOpenBounties = world.bounties.filter(
      (b) => b.sponsor === this.id && b.status === BountyStatus.OPEN
    );
    if (myOpenBounties.length > 0 && ctx.rng.chance(cancelProbability)) {
      const bounty = ctx.rng.pickOne(myOpenBounties);
      return {
        id: this.generateActionId('cancel', ctx.tick),
        name: 'cancelBounty',
        params: { bountyId: bounty.id },
      };
    }

    // Maybe create a new bounty
    if (ctx.rng.chance(createProbability)) {
      // Find an unresolved market
      const unresolvedMarkets = world.markets.filter((m) => !m.resolved);
      if (unresolvedMarkets.length === 0) return null;

      const market = ctx.rng.pickOne(unresolvedMarkets);

      // Random bounty amount
      const bountyAmount = ctx.rng.nextInt(minBountyAmount, maxBountyAmount);

      // Check balance
      if (world.agentBalance.usdc < bountyAmount) return null;

      // Random stake multiplier
      const stakeMultiplier = minStakeMultiplier + ctx.rng.nextFloat() * (maxStakeMultiplier - minStakeMultiplier);
      const minStakeRequired = Math.floor(bountyAmount * stakeMultiplier);

      // Choose outcome based on preference
      const desiredOutcome = ctx.rng.chance(outcomePreference) ? 0 : 1;

      // Expiry time
      const expiresAt = ctx.timestamp + expiryTicks * 3600;

      // Bounty type
      const bountyType = ctx.rng.chance(0.7) ? BountyType.NEW_POSITION : BountyType.HOLDING;

      return {
        id: this.generateActionId('create', ctx.tick),
        name: 'createBounty',
        params: {
          conditionId: market.conditionId,
          desiredOutcome,
          bountyAmount,
          minStakeRequired,
          expiresAt,
          bountyType,
        },
      };
    }

    return null;
  }
}

export default SponsorAgent;
