// Polymarket Gamma API integration
// Uses local API routes to avoid CORS issues

export interface PolymarketTag {
  label: string;
  slug: string;
}

export interface PolymarketMarket {
  id: string;
  question: string;
  description: string;
  conditionId: string;
  slug: string;
  endDate: string;
  liquidity: string;
  volume: string;
  volume24hr?: number;
  outcomes: string[];
  outcomePrices: string[];
  active: boolean;
  closed: boolean;
  image: string;
  icon?: string;
  // Category and tags
  tags?: PolymarketTag[];
  // Market type indicators
  marketType?: string;
  groupItemTitle?: string;
  // For multi-outcome markets
  groupItemThreshold?: number;
  // Price changes
  oneDayPriceChange?: number;
  // Liquidity numeric
  liquidityNum?: number;
  volumeNum?: number;
}

// Determine card type based on market characteristics
export type CardType = 'binary' | 'multi-outcome' | 'sports' | 'crypto' | 'politics';

export function getCardType(market: PolymarketMarket): CardType {
  const tags = market.tags?.map(t => t.slug.toLowerCase()) || [];
  const question = market.question.toLowerCase();

  // Check for sports
  if (tags.some(t => ['nfl', 'nba', 'mlb', 'nhl', 'soccer', 'ufc', 'tennis', 'golf', 'sports'].includes(t)) ||
      question.includes('vs.') || question.includes(' vs ')) {
    return 'sports';
  }

  // Check for crypto
  if (tags.some(t => ['crypto', 'bitcoin', 'ethereum', 'defi', 'blockchain'].includes(t)) ||
      question.includes('bitcoin') || question.includes('btc') || question.includes('ethereum') || question.includes('eth')) {
    return 'crypto';
  }

  // Check for politics
  if (tags.some(t => ['politics', 'elections', 'government'].includes(t)) ||
      question.includes('president') || question.includes('election') || question.includes('congress')) {
    return 'politics';
  }

  // Check for multi-outcome (more than 2 outcomes)
  if (market.outcomes && market.outcomes.length > 2) {
    return 'multi-outcome';
  }

  return 'binary';
}

// Get primary category from tags
export function getPrimaryCategory(market: PolymarketMarket): string | null {
  if (!market.tags || market.tags.length === 0) return null;

  // Priority order for display
  const priorityTags = ['politics', 'crypto', 'sports', 'pop-culture', 'economy', 'science'];

  for (const priority of priorityTags) {
    const found = market.tags.find(t => t.slug.toLowerCase() === priority);
    if (found) return found.label;
  }

  // Return first tag if no priority match
  return market.tags[0]?.label || null;
}

// Get display tags (up to 3)
export function getDisplayTags(market: PolymarketMarket, limit = 3): PolymarketTag[] {
  if (!market.tags) return [];
  return market.tags.slice(0, limit);
}

export interface PolymarketResponse {
  data: PolymarketMarket[];
  next_cursor?: string;
}

// Search markets by query (via local API proxy)
export async function searchMarkets(query: string, limit = 20): Promise<PolymarketMarket[]> {
  try {
    const params = new URLSearchParams({
      q: query,
      limit: limit.toString(),
    });

    const res = await fetch(`/api/polymarket/search?${params}`);

    if (!res.ok) {
      throw new Error(`API error: ${res.status}`);
    }

    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("Error searching markets:", error);
    return [];
  }
}

// Get active markets (via local API proxy)
export async function getActiveMarkets(limit = 20): Promise<PolymarketMarket[]> {
  try {
    const params = new URLSearchParams({
      limit: limit.toString(),
    });

    const res = await fetch(`/api/polymarket/active?${params}`);

    if (!res.ok) {
      throw new Error(`API error: ${res.status}`);
    }

    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("Error fetching active markets:", error);
    return [];
  }
}

// Get market by condition ID (via local API proxy)
export async function getMarketByConditionId(conditionId: string): Promise<PolymarketMarket | null> {
  try {
    const params = new URLSearchParams({
      condition_id: conditionId,
    });

    const res = await fetch(`/api/polymarket/market?${params}`);

    if (!res.ok) {
      throw new Error(`API error: ${res.status}`);
    }

    const data = await res.json();
    return data || null;
  } catch (error) {
    console.error("Error fetching market by condition ID:", error);
    return null;
  }
}

// Format market odds for display
// Handles both array and JSON string formats from API
export function formatOdds(outcomePrices: string[] | string | null | undefined): { yes: number; no: number } {
  if (!outcomePrices) {
    return { yes: 50, no: 50 };
  }

  // Parse if it's a JSON string
  let prices: string[];
  if (typeof outcomePrices === 'string') {
    try {
      prices = JSON.parse(outcomePrices);
    } catch {
      return { yes: 50, no: 50 };
    }
  } else {
    prices = outcomePrices;
  }

  if (!Array.isArray(prices) || prices.length < 2) {
    return { yes: 50, no: 50 };
  }

  const yes = Math.round(parseFloat(prices[0]) * 100);
  const no = Math.round(parseFloat(prices[1]) * 100);

  // Handle NaN
  if (isNaN(yes) || isNaN(no)) {
    return { yes: 50, no: 50 };
  }

  return { yes, no };
}

// Format volume for display
export function formatVolume(volume: string | number | null | undefined): string {
  if (volume === null || volume === undefined) {
    return '$0';
  }
  const num = typeof volume === 'string' ? parseFloat(volume) : volume;
  if (isNaN(num)) {
    return '$0';
  }
  if (num >= 1_000_000) {
    return `$${(num / 1_000_000).toFixed(1)}M`;
  } else if (num >= 1_000) {
    return `$${(num / 1_000).toFixed(1)}K`;
  }
  return `$${num.toFixed(0)}`;
}

// Format liquidity for display
export function formatLiquidity(liquidity: string): string {
  const num = parseFloat(liquidity);
  if (num >= 1_000_000) {
    return `$${(num / 1_000_000).toFixed(1)}M`;
  } else if (num >= 1_000) {
    return `$${(num / 1_000).toFixed(1)}K`;
  }
  return `$${num.toFixed(0)}`;
}

// Bounty suggestion based on market characteristics
export interface BountySuggestion {
  minStake: number;
  bountyAmount: number;
  roi: number;
  reasoning: string;
}

export function suggestBounty(market: PolymarketMarket, desiredOutcome: 0 | 1): BountySuggestion {
  const volume = parseFloat(market.volume) || 0;
  const liquidity = parseFloat(market.liquidity) || 0;
  const odds = formatOdds(market.outcomePrices);

  // Get the odds for the desired outcome
  const outcomeOdds = desiredOutcome === 0 ? odds.yes : odds.no;

  // Base min stake on market size
  let suggestedMinStake: number;
  if (volume >= 1_000_000) {
    suggestedMinStake = 500; // Large market: $500 stake
  } else if (volume >= 100_000) {
    suggestedMinStake = 200; // Medium market: $200 stake
  } else if (volume >= 10_000) {
    suggestedMinStake = 100; // Small market: $100 stake
  } else {
    suggestedMinStake = 50; // Very small market: $50 stake
  }

  // Adjust stake based on liquidity (higher liquidity = easier to enter)
  if (liquidity > 50_000) {
    suggestedMinStake = Math.min(suggestedMinStake * 1.5, 1000);
  }

  // Calculate target ROI based on odds
  // Contrarian positions (going against the market) need higher incentive
  let targetRoi: number;
  let reasoning: string;

  if (outcomeOdds <= 20) {
    // Very contrarian (betting on unlikely outcome)
    targetRoi = 0.15; // 15% ROI
    reasoning = "High incentive needed - you're asking expressors to take a contrarian position";
  } else if (outcomeOdds <= 35) {
    // Somewhat contrarian
    targetRoi = 0.10; // 10% ROI
    reasoning = "Moderate incentive - position goes against current market sentiment";
  } else if (outcomeOdds <= 65) {
    // Near 50/50 - competitive
    targetRoi = 0.07; // 7% ROI
    reasoning = "Standard incentive - market is competitive, expressors take balanced risk";
  } else if (outcomeOdds <= 80) {
    // Aligned with market
    targetRoi = 0.05; // 5% ROI
    reasoning = "Lower incentive acceptable - position aligns with market consensus";
  } else {
    // Strongly aligned (>80%)
    targetRoi = 0.04; // 4% ROI
    reasoning = "Minimal incentive needed - expressors are betting on the favorite";
  }

  // Calculate suggested bounty
  const suggestedBounty = Math.ceil(suggestedMinStake * targetRoi);

  // Ensure minimum bounty of $1
  const finalBounty = Math.max(suggestedBounty, 1);

  return {
    minStake: suggestedMinStake,
    bountyAmount: finalBounty,
    roi: (finalBounty / suggestedMinStake) * 100,
    reasoning,
  };
}
