import { NextRequest, NextResponse } from "next/server";

const GAMMA_API = "https://gamma-api.polymarket.com";

export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl.searchParams;
  const limit = searchParams.get("limit") || "20";

  try {
    const params = new URLSearchParams({
      active: "true",
      closed: "false",
      limit: limit,
      order: "volumeNum",
      ascending: "false",
    });

    const res = await fetch(`${GAMMA_API}/markets?${params}`, {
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
    return NextResponse.json(Array.isArray(data) ? data : []);
  } catch (error) {
    console.error("Error fetching active markets:", error);
    return NextResponse.json(
      { error: "Failed to fetch active markets" },
      { status: 500 }
    );
  }
}
