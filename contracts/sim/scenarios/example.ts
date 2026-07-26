/**
 * Example simulation scenario
 *
 * This scenario demonstrates the basic structure of an AgentForge simulation.
 * Customize it for your protocol.
 */

import { defineScenario } from '@elata-biosciences/agentforge';
import {
  ToyPack,
  RandomTraderAgent,
  MomentumAgent,
  HolderAgent,
} from '@elata-biosciences/agentforge/toy';

export default defineScenario({
  name: 'example',
  seed: 42,
  ticks: 50,
  tickSeconds: 3600, // 1 hour per tick

  pack: new ToyPack({
    assets: [
      { name: 'TOKEN', initialPrice: 100, volatility: 0.05 },
    ],
    initialCash: 10000,
  }),

  agents: [
    {
      type: RandomTraderAgent,
      count: 5,
      params: {
        buyWeight: 0.3,
        sellWeight: 0.3,
        holdWeight: 0.4,
      },
    },
    {
      type: MomentumAgent,
      count: 2,
      params: {
        threshold: 2,
        tradePercent: 0.1,
      },
    },
    {
      type: HolderAgent,
      count: 3,
    },
  ],

  metrics: {
    sampleEveryTicks: 1,
  },

  assertions: [
    { type: 'gt', metric: 'totalVolume', value: 0 },
  ],
});
