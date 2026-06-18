import { NextRequest, NextResponse } from "next/server";
import { generateDailyBrief, resolveDataMode } from "@/lib/briefing/generateDailyBrief";
import type { DataMode, UserSettings } from "@/types";
import { generateSettingsHash } from "@/lib/hash";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const mode = resolveDataMode(request.nextUrl.searchParams.get("mode") ?? undefined);
  return NextResponse.json(await generateDailyBrief({ mode }));
}

export async function POST(request: NextRequest) {
  try {
    const isDebug = request.nextUrl.searchParams.get("debug") === "1";
    const body = await request.json() as { mode?: DataMode; settings?: Partial<UserSettings> };
    
    if (isDebug) {
      console.log("BRIEF_SETTINGS_PAYLOAD", JSON.stringify(body.settings?.portfolioHoldings || [], null, 2));
    }

    const brief = await generateDailyBrief({ mode: resolveDataMode(body.mode), settings: body.settings });
    
    if (isDebug) {
      return NextResponse.json({
        ...brief,
        debug: {
          receivedPortfolioHoldings: body.settings?.portfolioHoldings || [],
          receivedSettingsHash: generateSettingsHash(body.settings || {})
        }
      });
    }

    return NextResponse.json(brief);
  } catch {
    return NextResponse.json(await generateDailyBrief({ mode: resolveDataMode() }));
  }
}
