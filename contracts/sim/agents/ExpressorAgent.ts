/**
 * ExpressorAgent - Accepts and claims bounties on Conviction Market
 */

import { BaseAgent } from '@elata-biosciences/agentforge';
import type { Action, TickContext } from '@elata-biosciences/agentforge';
import { BountyStatus, type ConvictionWorldState } from '../packs/ConvictionPack.js';

interface AcceptedBounty {
  bountyId: number;
  conditionId: string;
  desiredOutcome: number;
  minStakeRequired: number;
}

export class ExpressorAgent extends BaseAgent {
  private acceptedBounties: AcceptedBounty[] = [];

  constructor(id: string, params: Record<string, unknown> = {}) {
    super(id, params);
  }

  async step(ctx: TickContext): Promise<Action | null> {
    const world = ctx.world as ConvictionWorldState;

    const acceptProbability = this.getParam('acceptProbability', 0.4);
    const minAcceptAmount = this.getParam('minAcceptAmount', 5);
    const maxStakeAmount = this.getParam('maxStakeAmount', 5000);
    const claimAggressiveness = this.getParam('claimAggressiveness', 0.8);

    // Try to claim accepted bounties where market has resolved
    for (const accepted of this.acceptedBounties) {
      const market = world.markets.find((m) => m.conditionId === accepted.conditionId);
      if (market?.resolved && ctx.rng.chance(claimAggressiveness)) {
        // First take the position if we don't have it
        const positionKey = `${accepted.conditionId}_${accepted.desiredOutcome}`;
        const currentPosition = world.agentBalance.positions.get(positionKey) ?? 0;

        if (currentPosition < accepted.minStakeRequired) {
          // Take position first
          return {
            id: this.generateActionId('position', ctx.tick),
            name: 'takePosition',
            params: {
              conditionId: accepted.conditionId,
              outcomeIndex: accepted.desiredOutcome,
              amount: accepted.minStakeRequired * 2,
            },
          };
        }

        // Try to claim
        this.acceptedBounties = this.acceptedBounties.filter((b) => b.bountyId !== accepted.bountyId);
        return {
          id: this.generateActionId('claim', ctx.tick),
          name: 'claimBounty',
          params: { bountyId: accepted.bountyId },
        };
      }
    }

    // Try to accept new bounties
    if (ctx.rng.chance(acceptProbability)) {
      // Find open bounties that meet criteria
      const openBounties = world.bounties.filter(
        (b) =>
          b.status === BountyStatus.OPEN &&
          b.bountyAmount >= minAcceptAmount &&
          b.minStakeRequired <= maxStakeAmount &&
          !world.markets.find((m) => m.conditionId === b.conditionId)?.resolved
      );

      if (openBounties.length > 0) {
        const bounty = ctx.rng.pickOne(openBounties);

        this.acceptedBounties.push({
          bountyId: bounty.id,
          conditionId: bounty.conditionId,
          desiredOutcome: bounty.desiredOutcome,
          minStakeRequired: bounty.minStakeRequired,
        });

        return {
          id: this.generateActionId('accept', ctx.tick),
          name: 'acceptBounty',
          params: { bountyId: bounty.id },
        };
      }
    }

    return null;
  }
}

export default ExpressorAgent;
