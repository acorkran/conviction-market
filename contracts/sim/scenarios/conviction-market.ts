/**
 * Conviction Market Simulation Scenario
 *
 * Simulates the full bounty lifecycle with multiple sponsors and expressors
 * competing for bounties across several prediction markets.
 */

import { defineScenario } from '@elata-biosciences/agentforge';
import { ConvictionPack } from '../packs/ConvictionPack.js';
import { SponsorAgent } from '../agents/SponsorAgent.js';
import { ExpressorAgent } from '../agents/ExpressorAgent.js';
import { MarketResolverAgent } from '../agents/MarketResolverAgent.js';

export default defineScenario({
  name: 'conviction-market-stress-test',
  seed: 12345,
  ticks: 100,
  tickSeconds: 3600, // 1 hour per tick

  pack: new ConvictionPack({
    initialUSDC: 10000,
    protocolFeeBps: 300,
    marketCount: 10,
  }),

  agents: [
    // Aggressive sponsors
    {
      type: SponsorAgent,
      count: 5,
      params: {
        createProbability: 0.4,
        cancelProbability: 0.02,
        minBountyAmount: 10,
        maxBountyAmount: 200,
        minStakeMultiplier: 5,
        maxStakeMultiplier: 15,
        expiryTicks: 72,
        outcomePreference: 0.6,
      },
    },
    // Conservative sponsors
    {
      type: SponsorAgent,
      count: 3,
      params: {
        createProbability: 0.2,
        cancelProbability: 0.1,
        minBountyAmount: 50,
        maxBountyAmount: 500,
        minStakeMultiplier: 10,
        maxStakeMultiplier: 20,
        expiryTicks: 48,
        outcomePreference: 0.4,
      },
    },
    // Aggressive expressors
    {
      type: ExpressorAgent,
      count: 8,
      params: {
        acceptProbability: 0.5,
        minAcceptAmount: 5,
        maxStakeAmount: 3000,
        claimAggressiveness: 0.9,
      },
    },
    // Selective expressors
    {
      type: ExpressorAgent,
      count: 4,
      params: {
        acceptProbability: 0.3,
        minAcceptAmount: 50,
        maxStakeAmount: 10000,
        claimAggressiveness: 1.0,
      },
    },
    // Market resolver
    {
      type: MarketResolverAgent,
      count: 1,
      params: {
        resolveProbability: 0.15,
        yesWinProbability: 0.55,
        minTicksBeforeResolve: 10,
      },
    },
  ],

  metrics: {
    sampleEveryTicks: 1,
  },

  assertions: [
    { type: 'gt', metric: 'totalVolume', value: 0 },
    { type: 'gt', metric: 'bountiesCreated', value: 10 },
    { type: 'gt', metric: 'bountiesAccepted', value: 5 },
    { type: 'gte', metric: 'bountiesClaimed', value: 0 },
    { type: 'gt', metric: 'resolvedMarkets', value: 0 },
  ],
});
