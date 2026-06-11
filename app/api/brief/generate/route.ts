import { NextRequest, NextResponse } from "next/server";
import { generateDailyBrief, resolveDataMode } from "@/lib/briefing/generateDailyBrief";
import type { DataMode, UserSettings } from "@/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const mode = resolveDataMode(request.nextUrl.searchParams.get("mode") ?? undefined);
  return NextResponse.json(await generateDailyBrief({ mode }));
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json() as { mode?: DataMode; settings?: Partial<UserSettings> };
    return NextResponse.json(await generateDailyBrief({ mode: resolveDataMode(body.mode), settings: body.settings }));
  } catch {
    return NextResponse.json(await generateDailyBrief({ mode: resolveDataMode() }));
  }
}
