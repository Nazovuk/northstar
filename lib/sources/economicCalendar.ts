import type { EconomicEvent, EconomicCalendarDiagnostics, EconomicEventCategory } from "@/types";

const LONDON_TIMEZONE = "Europe/London";
const TRADING_ECONOMICS_URL = "https://tradingeconomics.com/calendar";
const INVESTING_URL = "https://www.investing.com/economic-calendar/";
const BLS_CALENDAR_URL = "https://www.bls.gov/schedule/2026/home.htm";
const ONS_CALENDAR_URL = "https://www.ons.gov.uk/releasecalendar";

interface CalendarCandidate extends EconomicEvent {
  guessed: boolean;
  providerReliability: number;
}

export interface CalendarProvider {
  name: string;
  reliability: number;
  sourceUrl: string;
  fetchEvents(): Promise<CalendarCandidate[]>;
}

function clean(value: string): string {
  return value.replace(/<[^>]+>/g, " ").replace(/&amp;/g, "&").replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
}

async function fetchHtml(url: string): Promise<{ html: string; updatedAt: string }> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 Northstar/1.0" }, cache: "no-store", signal: controller.signal });
    if (!response.ok) throw new Error(`request failed (${response.status})`);
    const sourceTimestamp = response.headers.get("date");
    if (!sourceTimestamp) throw new Error("source timestamp missing");
    return { html: await response.text(), updatedAt: new Date(sourceTimestamp).toISOString() };
  } finally {
    clearTimeout(timeout);
  }
}

function zonedDateToIso(date: string, time: string, timeZone: string): string | undefined {
  if (!/^\d{2}:\d{2}$/.test(time)) return undefined;
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  if (![year, month, day, hour, minute].every(Number.isFinite)) return undefined;
  let utc = Date.UTC(year, month - 1, day, hour, minute);
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(utc)).map((part) => [part.type, part.value]));
  const represented = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute));
  utc += Date.UTC(year, month - 1, day, hour, minute) - represented;
  return new Date(utc).toISOString();
}

function categoryFor(title: string): EconomicEventCategory {
  if (/cpi|consumer price|inflation|ppi|price index/i.test(title)) return "inflation";
  if (/payroll|employment|unemployment|job|claim|wage|average earnings|earnings growth/i.test(title)) return "jobs";
  if (/gdp|growth|production|retail sales|trade balance/i.test(title)) return "growth";
  if (/interest rate decision|fomc|monetary policy|central bank|boe|ecb|tcmb/i.test(title)) return "central-bank";
  if (/oil|gas|petroleum|energy|inventory/i.test(title)) return "energy";
  if (/earnings (release|report)|quarterly results|company results/i.test(title)) return "earnings";
  if (/rate|yield|bond/i.test(title)) return "rates";
  return "other";
}

function londonDisplay(eventDate: string): Pick<EconomicEvent, "date" | "time" | "period"> {
  const value = new Date(eventDate);
  const distance = value.getTime() - Date.now();
  return {
    date: new Intl.DateTimeFormat("tr-TR", { timeZone: LONDON_TIMEZONE, day: "2-digit", month: "short" }).format(value),
    time: new Intl.DateTimeFormat("en-GB", { timeZone: LONDON_TIMEZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(value),
    period: distance <= 7 * 24 * 60 * 60 * 1000 ? "This week" : "Upcoming",
  };
}

function candidate(input: Omit<CalendarCandidate, "date" | "time" | "period" | "timezone" | "status">): CalendarCandidate {
  return { ...input, ...londonDisplay(input.eventDate), timezone: LONDON_TIMEZONE, status: "live" };
}

const tradingEconomicsProvider: CalendarProvider = {
  name: "TradingEconomics",
  reliability: 7,
  sourceUrl: TRADING_ECONOMICS_URL,
  async fetchEvents() {
    const { html, updatedAt } = await fetchHtml(TRADING_ECONOMICS_URL);
    if (!/<option selected="selected" value="0">UTC<\/option>/.test(html)) throw new Error("calendar timezone is not verified as UTC");
    return [...html.matchAll(/<tr data-url="([^"]*)"[^>]*data-id="([^"]*)"[^>]*data-country="([^"]*)"[^>]*data-category="([^"]*)"[^>]*data-event="([^"]*)"[\s\S]*?<td[^>]*class='[^']*(\d{4}-\d{2}-\d{2})'[^>]*>[\s\S]*?<span class="event-\d+ calendar-date-(\d)">\s*([^<]+)<\/span>[\s\S]*?<td[^>]*title="([^"]*)"[^>]*class="calendar-iso">[^<]*<\/td>[\s\S]*?<a class='calendar-event'[^>]*>([^<]+)<\/a>/gi)]
      .flatMap((match) => {
        const rawTime = clean(match[8]);
        const timeMatch = rawTime.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
        if (!timeMatch) return [];
        const hour = (Number(timeMatch[1]) % 12) + (/PM/i.test(timeMatch[3]) ? 12 : 0);
        const eventDate = `${match[6]}T${String(hour).padStart(2, "0")}:${timeMatch[2]}:00.000Z`;
        const title = clean(match[10]);
        const importanceNumber = Number(match[7]);
        return [candidate({
          id: `te-${match[2]}`,
          title,
          event: title,
          country: clean(match[9]),
          importance: importanceNumber >= 3 ? "HIGH" : importanceNumber === 2 ? "MEDIUM" : "LOW",
          eventDate,
          source: "TradingEconomics",
          sourceUrl: `https://tradingeconomics.com${match[1]}`,
          updatedAt,
          category: categoryFor(title),
          guessed: false,
          providerReliability: 7,
        })];
      });
  },
};

const blsProvider: CalendarProvider = {
  name: "U.S. Bureau of Labor Statistics",
  reliability: 10,
  sourceUrl: BLS_CALENDAR_URL,
  async fetchEvents() {
    const { html, updatedAt } = await fetchHtml(BLS_CALENDAR_URL);
    return [...html.matchAll(/<tr[^>]*>[\s\S]*?<td class="date-cell"><p>([\s\S]*?)<\/p><\/td>[\s\S]*?<td class="time-cell"><p>([\s\S]*?)<\/p><\/td>[\s\S]*?<td class="desc-cell"><p>([\s\S]*?)<\/p><\/td>[\s\S]*?<\/tr>/gi)]
      .filter((match) => /Consumer Price Index|Employment Situation/i.test(clean(match[3])))
      .map((match) => {
        const parsed = new Date(`${clean(match[1])} ${clean(match[2])}`);
        const eventDate = zonedDateToIso(`${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, "0")}-${String(parsed.getDate()).padStart(2, "0")}`, `${String(parsed.getHours()).padStart(2, "0")}:${String(parsed.getMinutes()).padStart(2, "0")}`, "America/New_York");
        const title = clean(match[3]);
        if (!eventDate) throw new Error(`invalid BLS event time: ${title}`);
        return candidate({ id: `bls-${title}-${eventDate}`, title, event: title, country: "USA", importance: "HIGH", eventDate, source: this.name, sourceUrl: this.sourceUrl, updatedAt, category: categoryFor(title), guessed: false, providerReliability: this.reliability });
      });
  },
};

const onsProvider: CalendarProvider = {
  name: "Office for National Statistics",
  reliability: 10,
  sourceUrl: ONS_CALENDAR_URL,
  async fetchEvents() {
    const { html, updatedAt } = await fetchHtml(ONS_CALENDAR_URL);
    return [...html.matchAll(/<a[\s\S]*?data-gtm-release-title\s*=\s*"([^"]+)"[\s\S]*?data-gtm-release-url="([^"]+)"[\s\S]*?data-gtm-release-date="(\d{8})"[\s\S]*?data-gtm-release-time="(\d{2}:\d{2})"[\s\S]*?>/gi)]
      .filter((match) => /GDP monthly estimate|Consumer price inflation|Labour market overview/i.test(clean(match[1])))
      .map((match) => {
        const rawDate = match[3];
        const eventDate = zonedDateToIso(`${rawDate.slice(0, 4)}-${rawDate.slice(4, 6)}-${rawDate.slice(6, 8)}`, match[4], "Europe/London");
        const title = clean(match[1]);
        if (!eventDate) throw new Error(`invalid ONS event time: ${title}`);
        return candidate({ id: `ons-${match[2]}`, title, event: title, country: "UK", importance: "HIGH", eventDate, source: this.name, sourceUrl: `https://www.ons.gov.uk${match[2]}`, updatedAt, category: categoryFor(title), guessed: false, providerReliability: this.reliability });
      });
  },
};

const investingProvider: CalendarProvider = {
  name: "Investing.com",
  reliability: 6,
  sourceUrl: INVESTING_URL,
  async fetchEvents() {
    const { html } = await fetchHtml(INVESTING_URL);
    if (!/data-event-datetime|event_timestamp|economicCalendarData/i.test(html)) throw new Error("server response contains no verifiable event timestamps");
    return [];
  },
};

export const calendarProviders: CalendarProvider[] = [tradingEconomicsProvider, investingProvider, blsProvider, onsProvider];

function normalizedKey(event: EconomicEvent): string {
  const title = event.title.toLowerCase().replace(/\b(for|the|preliminary|final)\b/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return `${event.country.toLowerCase()}|${event.category}|${title}|${event.eventDate.slice(0, 10)}`;
}

function relevance(event: CalendarCandidate): number {
  const importance = event.importance === "HIGH" ? 40 : event.importance === "MEDIUM" ? 20 : 5;
  const country = /USA|United States|UK|United Kingdom|Turkey|Türkiye|Euro Area/i.test(event.country) ? 25 : 0;
  const category = ["central-bank", "inflation", "jobs", "growth", "energy"].includes(event.category) ? 20 : 5;
  return importance + country + category + event.providerReliability;
}

export async function fetchVerifiedEconomicCalendar(now = new Date()): Promise<{ events: EconomicEvent[]; diagnostics: EconomicCalendarDiagnostics }> {
  const settled = await Promise.all(calendarProviders.map(async (provider) => {
    console.info("[Northstar Economic Calendar] provider attempted", { provider: provider.name, sourceUrl: provider.sourceUrl });
    try {
      const events = await provider.fetchEvents();
      console.info("[Northstar Economic Calendar] provider result", { provider: provider.name, rawEvents: events.length });
      return { events, unavailable: false };
    } catch (error) {
      console.warn("[Northstar Economic Calendar] provider unavailable", { provider: provider.name, error: error instanceof Error ? error.message : "unknown error" });
      return { events: [] as CalendarCandidate[], unavailable: true };
    }
  }));
  const raw = settled.flatMap((result) => result.events);
  const boundary = now.getTime();
  let rejectedStale = 0;
  let rejectedGuessed = 0;
  let rejectedMissingTimestamp = 0;
  let rejectedDuplicates = 0;
  const unique = new Map<string, CalendarCandidate>();
  for (const event of raw.sort((a, b) => relevance(b) - relevance(a))) {
    if (event.guessed) { rejectedGuessed += 1; continue; }
    if (!event.source || !event.sourceUrl || !event.updatedAt || !event.eventDate) { rejectedMissingTimestamp += 1; continue; }
    if (Date.parse(event.eventDate) <= boundary) { rejectedStale += 1; continue; }
    const key = normalizedKey(event);
    const duplicateCpi = event.category === "inflation" && /consumer price|cpi/i.test(event.title) && [...unique.values()].some((item) => item.category === "inflation" && /consumer price|cpi/i.test(item.title));
    const duplicateCategory = event.importance !== "HIGH" && [...unique.values()].some((item) => item.category === event.category);
    if (unique.has(key) || duplicateCpi || duplicateCategory) { rejectedDuplicates += 1; continue; }
    unique.set(key, event);
  }
  const ranked = [...unique.values()].sort((a, b) => relevance(b) - relevance(a) || Date.parse(a.eventDate) - Date.parse(b.eventDate));
  const diverse: CalendarCandidate[] = [];
  const add = (event?: CalendarCandidate) => {
    if (event && !diverse.includes(event) && diverse.length < 8) diverse.push(event);
  };
  for (const category of ["central-bank", "inflation", "jobs", "growth", "energy"] as EconomicEventCategory[]) {
    add(ranked.find((event) => event.category === category));
  }
  add(ranked.find((event) => /United Kingdom|UK/i.test(event.country)));
  add(ranked.find((event) => /Turkey|Türkiye/i.test(event.country)));
  for (const event of ranked) {
    if (!diverse.some((selected) => selected.category === event.category)) add(event);
  }
  for (const event of ranked) {
    if (diverse.length >= 8) break;
    if (!diverse.includes(event) && event.importance === "HIGH") diverse.push(event);
  }
  const events = diverse.slice(0, 8).sort((a, b) => Date.parse(a.eventDate) - Date.parse(b.eventDate))
    .map(({ guessed: _guessed, providerReliability: _providerReliability, ...event }) => event);
  const diagnostics = {
    providersAttempted: calendarProviders.length,
    rawEventsFound: raw.length,
    rejectedStale,
    rejectedGuessed,
    rejectedMissingTimestamp,
    rejectedMock: 0,
    rejectedDuplicates,
    unavailableSources: settled.filter((result) => result.unavailable).length,
    finalShown: events.length,
  };
  console.info("[Northstar Economic Calendar Diagnostics]", diagnostics);
  return { events, diagnostics };
}
