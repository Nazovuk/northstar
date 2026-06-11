import { NextRequest, NextResponse } from "next/server";
import { generateDailyBrief } from "@/lib/briefing/generateDailyBrief";
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const result = await generateDailyBrief();
  return NextResponse.json({ ok: true, generatedAt: result.brief.generatedAt, briefId: result.brief.id, sourceStatuses: result.sourceStatuses });
}
