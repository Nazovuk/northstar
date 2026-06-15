import type { EconomicEvent, EconomicCalendarDiagnostics } from "@/types";

const BLS_CALENDAR_URL = "https://www.bls.gov/schedule/2026/home.htm";
const LONDON_TIMEZONE = "Europe/London";

interface CalendarCandidate extends EconomicEvent {
  guessed: boolean;
  origin: "live" | "mock";
}

function text(value: string): string {
  return value.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}

function zonedDateToIso(dateText: string, timeText: string, timeZone: string): string | undefined {
  const parsed = new Date(`${dateText} ${timeText}`);
  if (!Number.isFinite(parsed.getTime())) return undefined;
  const desired = {
    year: parsed.getFullYear(),
    month: parsed.getMonth() + 1,
    day: parsed.getDate(),
    hour: parsed.getHours(),
    minute: parsed.getMinutes(),
  };
  let utc = Date.UTC(desired.year, desired.month - 1, desired.day, desired.hour, desired.minute);
  const formatter = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  const parts = Object.fromEntries(formatter.formatToParts(new Date(utc)).map((part) => [part.type, part.value]));
  const represented = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute));
  utc += Date.UTC(desired.year, desired.month - 1, desired.day, desired.hour, desired.minute) - represented;
  return new Date(utc).toISOString();
}

function londonDisplay(eventDate: string): Pick<EconomicEvent, "date" | "time" | "period"> {
  const value = new Date(eventDate);
  const now = new Date();
  const date = new Intl.DateTimeFormat("tr-TR", { timeZone: LONDON_TIMEZONE, day: "2-digit", month: "short" }).format(value);
  const time = new Intl.DateTimeFormat("en-GB", { timeZone: LONDON_TIMEZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(value);
  const period = value.getTime() - now.getTime() <= 7 * 24 * 60 * 60 * 1000 ? "This week" : "Upcoming";
  return { date, time, period };
}

async function fetchBlsCpi(): Promise<CalendarCandidate[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(BLS_CALENDAR_URL, {
      headers: { "User-Agent": "Northstar/1.0" },
      next: { revalidate: 3600 },
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`BLS calendar request failed (${response.status})`);
    const sourceTimestamp = response.headers.get("date");
    if (!sourceTimestamp) return [];
    const html = await response.text();
    return [...html.matchAll(/<tr[^>]*>[\s\S]*?<td class="date-cell"><p>([\s\S]*?)<\/p><\/td>[\s\S]*?<td class="time-cell"><p>([\s\S]*?)<\/p><\/td>[\s\S]*?<td class="desc-cell"><p>([\s\S]*?)<\/p><\/td>[\s\S]*?<\/tr>/gi)]
      .filter((match) => /Consumer Price Index/i.test(text(match[3])))
      .flatMap((match, index) => {
        const eventDate = zonedDateToIso(text(match[1]), text(match[2]), "America/New_York");
        if (!eventDate) return [];
        return [{
          id: `bls-cpi-${eventDate}`,
          ...londonDisplay(eventDate),
          country: "USA",
          event: text(match[3]),
          importance: "High" as const,
          source: "U.S. Bureau of Labor Statistics",
          sourceUrl: BLS_CALENDAR_URL,
          updatedAt: new Date(sourceTimestamp).toISOString(),
          status: "live" as const,
          eventDate,
          timezone: LONDON_TIMEZONE,
          guessed: false,
          origin: "live" as const,
        }];
      });
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchVerifiedEconomicCalendar(now = new Date()): Promise<{ events: EconomicEvent[]; diagnostics: EconomicCalendarDiagnostics }> {
  let raw: CalendarCandidate[] = [];
  let unavailableSources = 0;
  try {
    raw = await fetchBlsCpi();
  } catch (error) {
    unavailableSources += 1;
    console.warn("[Northstar Economic Calendar] source unavailable", { source: "BLS", error: error instanceof Error ? error.message : "unknown error" });
  }

  const staleBoundary = now.getTime() - 2 * 60 * 60 * 1000;
  let rejectedStale = 0;
  let rejectedGuessed = 0;
  let rejectedMissingTimestamp = 0;
  let rejectedMock = 0;
  const events = raw.filter((event) => {
    if (event.origin === "mock") { rejectedMock += 1; return false; }
    if (event.guessed) { rejectedGuessed += 1; return false; }
    if (!event.updatedAt) { rejectedMissingTimestamp += 1; return false; }
    if (Date.parse(event.eventDate) < staleBoundary) { rejectedStale += 1; return false; }
    return true;
  }).sort((a, b) => Date.parse(a.eventDate) - Date.parse(b.eventDate)).slice(0, 5)
    .map(({ guessed: _guessed, origin: _origin, ...event }) => event);

  const diagnostics = { rawEventsFound: raw.length, rejectedStale, rejectedGuessed, rejectedMissingTimestamp, rejectedMock, unavailableSources, finalShown: events.length };
  console.info("[Northstar Economic Calendar Diagnostics]", diagnostics);
  return { events, diagnostics };
}
