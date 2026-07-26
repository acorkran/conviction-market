/**
 * MarketResolverAgent - Resolves prediction markets over time
 */

import { BaseAgent } from '@elata-biosciences/agentforge';
import type { Action, TickContext } from '@elata-biosciences/agentforge';
import type { ConvictionWorldState } from '../packs/ConvictionPack.js';

export class MarketResolverAgent extends BaseAgent {
  constructor(id: string, params: Record<string, unknown> = {}) {
    super(id, params);
  }

  async step(ctx: TickContext): Promise<Action | null> {
    const world = ctx.world as ConvictionWorldState;

    const resolveProbability = this.getParam('resolveProbability', 0.1);
    const yesWinProbability = this.getParam('yesWinProbability', 0.5);
    const minTicksBeforeResolve = this.getParam('minTicksBeforeResolve', 5);

    // Don't resolve markets too early
    if (ctx.tick < minTicksBeforeResolve) {
      return null;
    }

    // Find unresolved markets
    const unresolvedMarkets = world.markets.filter((m) => !m.resolved);

    for (const market of unresolvedMarkets) {
      if (ctx.rng.chance(resolveProbability)) {
        const winningOutcome = ctx.rng.chance(yesWinProbability) ? 0 : 1;

        return {
          id: this.generateActionId('resolve', ctx.tick),
          name: 'resolveMarket',
          params: {
            conditionId: market.conditionId,
            winningOutcome,
          },
        };
      }
    }

    return null;
  }
}

export default MarketResolverAgent;
