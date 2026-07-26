import { NextRequest, NextResponse } from "next/server";

const GAMMA_API = "https://gamma-api.polymarket.com";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const conditionId = searchParams.get("condition_id");

  if (!conditionId) {
    return NextResponse.json(
      { error: "condition_id is required" },
      { status: 400 }
    );
  }

  try {
    const res = await fetch(`${GAMMA_API}/markets?condition_id=${conditionId}`, {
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

    const data = await res.json();

    // Return the first matching market or null
    if (Array.isArray(data) && data.length > 0) {
      return NextResponse.json(data[0]);
    }

    return NextResponse.json(null);
  } catch (error) {
    console.error("Error fetching market by condition ID:", error);
    return NextResponse.json(
      { error: "Failed to fetch market" },
      { status: 500 }
    );
  }
}
