import { NextRequest, NextResponse } from "next/server";

const GAMMA_API = "https://gamma-api.polymarket.com";

interface PolymarketMarket {
  id: string;
  question: string;
  conditionId: string;
  slug: string;
  outcomes: string;
  outcomePrices: string;
  volume: string;
  liquidity: string;
  active: boolean;
  closed: boolean;
}

interface SearchEvent {
  id: string;
  title: string;
  slug: string;
  markets?: PolymarketMarket[];
}

interface SearchResponse {
  events?: SearchEvent[];
  markets?: PolymarketMarket[];
}

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const query = searchParams.get("q") || "";
  const limit = parseInt(searchParams.get("limit") || "20");

  try {
    // Use the public-search endpoint which actually works for text search
    const res = await fetch(`${GAMMA_API}/public-search?q=${encodeURIComponent(query)}`, {
      headers: {
        Accept: "application/json",
      },
    });

    if (!res.ok) {
      return NextResponse.json(
        { error: `Polymarket API error: ${res.status}` },
        { status: res.status }
      );
    }

    const data: SearchResponse = await res.json();

    // Extract markets from events (public-search returns events with nested markets)
    const markets: PolymarketMarket[] = [];

    if (data.events) {
      for (const event of data.events) {
        if (event.markets) {
          for (const market of event.markets) {
            if (market.active && !market.closed) {
              markets.push(market);
            }
          }
        }
      }
    }

    // Also include direct markets if any
    if (data.markets) {
      for (const market of data.markets) {
        if (market.active && !market.closed) {
          markets.push(market);
        }
      }
    }

    return NextResponse.json(markets.slice(0, limit));
  } catch (error) {
    console.error("Error searching markets:", error);
    return NextResponse.json(
      { error: "Failed to search markets" },
      { status: 500 }
    );
  }
}
