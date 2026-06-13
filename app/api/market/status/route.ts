import { NextResponse } from "next/server";
import { getMarketStatus } from "@/lib/sources/marketData";

export const revalidate = 0; // Disable static caching

export async function GET() {
  const status = getMarketStatus();
  return NextResponse.json(status);
}
