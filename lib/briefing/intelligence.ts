import type { Impact, MarketItem, NewsItem, NorthstarVerdict, PortfolioSignal, SignalTier, UserSettings, CatalystType, Sentiment, ConfidenceBadge, WatchlistSignal, PortfolioDiagnosticItem, PortfolioRadar } from "@/types";
import { hasSpecificIntelligence, isSimilarHeadline, specificConsequence, specificWatchNext } from "@/lib/filtering/intelligenceQuality";
import { getCompanyIdentity, headlinePrimaryCompany, isGenericImpactText, referencesCompany, validatePortfolioImpactAlerts } from "@/lib/briefing/portfolioImpactValidation";
import { isInstitutionalHeadline } from "@/lib/filtering/headlineQuality";
import { calculatePortfolioImpactScore, isPortfolioValuationRelevantDailyFlow, materialCatalystRejectionReason } from "@/lib/filtering/portfolioImpact";
import { cashWeight, normalizePortfolioHoldings, portfolioTickers, portfolioWeightFor } from "@/lib/briefing/portfolioWeights";
import { WatchlistRegistry } from "@/types/watchlist";
import { calculateExecutivePriority, generateWatchlistConviction, generateRiskReason, generateActionBias, resolveSourceTrust } from "@/lib/briefing/phase2Engine";
import { generateEventReasoning } from "@/lib/briefing/eventReasoning";

const priority = (item: NewsItem) => item.portfolioRelevance === "Direct" ? 0 : item.category === "Markets" ? 1 : item.region === "UK" ? 2 : item.region === "Türkiye" ? 3 : 4;
const sourceTierScore = { official: 10, major: 9, specialist: 6, unknown: 3 } as const;

function sourceQualityScore(item: NewsItem): number {
  if (Number.isFinite(item.sourceReliabilityScore)) return Math.max(0, Math.min(10, item.sourceReliabilityScore));
  return item.sourceTier ? sourceTierScore[item.sourceTier] : sourceTierScore.unknown;
}

function ageHours(item: NewsItem): number | undefined {
  const published = Date.parse(item.publishedAt);
  if (!Number.isFinite(published)) return undefined;
  return Math.max(0, (Date.now() - published) / 3_600_000);
}

function recencyPoints(item: NewsItem): number {
  const hours = ageHours(item);
  if (hours === undefined) return 2;
  if (hours <= 24) return 20;
  if (hours <= 72) return 18;
  if (hours <= 120) return 15;
  if (hours <= 168) return 12;
  return 3;
}

function catalystSpecificityPoints(title: string, strengthValue: number): number {
  if (/sec filing|form 4|regulatory approval|earnings beat|earnings miss|guidance/i.test(title)) return 20;
  if (/quarterly results|q[1-4] results|record q[1-4]|acquisition|contract win|defence order|defense order|navy deal|investment|expansion|product launch|clinical validation/i.test(title)) return 18;
  if (/upgrade|downgrade|price target|target reset|analyst target/i.test(title)) return 20;
  if (/central bank|fed|boe|tcmb|inflation|budget|tariff|sanction|defence|defense|oil supply|peace deal/i.test(title)) return 15;
  if (/stake|shares|holding|position|institutional ownership|sells|buys|purchases|lowers|raises/i.test(title)) return 15;
  return Math.round((strengthValue / 100) * 20);
}

function portfolioRelevancePoints(item: NewsItem): number {
  return item.portfolioRelevance === "Direct" ? 10 : item.portfolioRelevance === "Sector" ? 7 : item.portfolioRelevance === "Macro" ? 4 : 0;
}

export function classifySignalTier(confidence: number): SignalTier {
  if (confidence >= 80) return "CRITICAL";
  if (confidence >= 65) return "HIGH";
  if (confidence >= 50) return "WATCHLIST";
  return "REJECT";
}

function inferredStrength(title: string): number {
  if (/earnings beat|earnings miss|guidance|regulatory approval|investigation|acquisition|major contract/i.test(title)) return 100;
  if (/earnings|revenue|quarterly results|contract|order|product launch|expansion|price target|upgrade|downgrade|clinical validation/i.test(title)) return 80;
  if (/stake|shares|holding|position|budget|inflation|central bank|fed|boe|tcmb|oil|energy|market/i.test(title)) return 60;
  return 40;
}

export function calculateSignalConfidence(item: NewsItem): number {
  return Math.max(0, Math.min(100,
    Math.round((sourceQualityScore(item) / 10) * 30) +
    Math.min(20, Math.max(1, item.sourceCount ?? 1) * 5) +
    recencyPoints(item) +
    catalystSpecificityPoints(item.title, inferredStrength(item.title)) +
    portfolioRelevancePoints(item)
  ));
}

function withSignalTier(items: NewsItem[]): NewsItem[] {
  return items.map((item) => {
    const signalConfidence = calculateSignalConfidence(item);
    return { ...item, signalConfidence, signalTier: classifySignalTier(signalConfidence) };
  });
}

export function confidenceAudit(alerts: import("@/types").PortfolioImpactAlert[]): Record<number, number> {
  const distribution = alerts.reduce<Record<number, number>>((counts, alert) => {
    counts[alert.confidence] = (counts[alert.confidence] ?? 0) + 1;
    return counts;
  }, {});
  if (alerts.length && Object.values(distribution).some((count) => count / alerts.length > 0.5)) {
    console.warn("[Northstar Confidence Audit] WARNING: more than 50% of Portfolio Impact cards share a confidence value", { distribution, cardCount: alerts.length });
  }
  return distribution;
}

interface CompanyReasoning {
  whyItMatters: string;
  portfolioImpact: string;
  watchNext: string;
}

function isMaterialCompanyCatalyst(title: string): boolean {
  if (/\b(stock rises|stock falls|outperforms market|underperforms market|ex-dividend|52-week high|year-to-date decline)\b/i.test(title)) return false;
  return /earnings|revenue|guidance|contract|order|acquisition|merger|regulat|approval|investigation|lawsuit|product|launch|validation|expansion|investment|upgrade|downgrade|price target|data cent|gpu|medical cost|defence|defense|navy|partnership|capital raise|equity offering|\bban\b|bankruptcy|shutdown|fraud|delist|collapse|disruption|export|probe|intervention|supply chain|supplier|customer|sell|sells|buy|buys|insider|transaction/i.test(title);
}

function companyReasoning(ticker: string, headline: string, weightPercent = 0): CompanyReasoning {
  const company = getCompanyIdentity(ticker).displayName;
  const lower = headline.toLowerCase();
  const capitalMarkets = /upgrade|downgrade|price target|stake|shares|investment group|rating/i.test(lower);
  const profiles: Record<string, { driver: string; consequence: string; watch: string }> = {
    AMD: { driver: "GPU roadmap, accelerator demand, and hyperscaler adoption", consequence: "forward data-centre revenue and gross-margin expectations", watch: "MI-series orders, hyperscaler deployments, and management data-centre guidance" },
    NBIS: { driver: "GPU-cloud utilisation, European AI demand, and data-centre expansion", consequence: "capacity utilisation and expansion-return assumptions", watch: "contracted capacity, utilisation, and data-centre commissioning milestones" },
    DELL: { driver: "AI-server backlog, enterprise demand, and server margins", consequence: "Infrastructure Solutions revenue and margin expectations", watch: "AI-server backlog conversion, order growth, and segment margin guidance" },
    RR: { driver: "civil-aerospace flying hours, defence orders, and engine-service economics", consequence: "free-cash-flow and long-term earnings expectations", watch: "large-engine flying hours, defence order intake, and cash-flow guidance" },
    UNH: { driver: "medical-cost trends, reimbursement, and regulatory exposure", consequence: "benefit-ratio, earnings-guidance, and valuation-multiple assumptions", watch: "medical-cost ratio, Medicare policy updates, and guidance revisions" },
    ONDS: { driver: "drone-system orders, contract conversion, and deployment pace", consequence: "revenue-conversion and funding-runway assumptions", watch: "firm order conversion, customer deployments, and cash runway" },
    TEM: { driver: "clinical adoption, testing volume, and healthcare-data monetisation", consequence: "revenue-growth and operating-leverage assumptions", watch: "testing volumes, health-system contracts, and guidance" },
  };
  const profile = profiles[ticker] ?? { driver: "company-specific operating catalyst", consequence: "revenue and earnings expectations", watch: "management guidance and disclosed operating milestones" };
  const cause = capitalMarkets ? `The ${headline} capital-markets catalyst must be tested against ${profile.driver}` : `${headline} changes assumptions around ${profile.driver}`;
  return {
    whyItMatters: `${company}: ${cause}; it can reset ${profile.consequence}.`,
    portfolioImpact: `${company}: ${weightPercent > 0 ? `${weightPercent}% portfolio weight. ` : "Position weight unavailable. "}${profile.consequence} may change as the catalyst is incorporated.`,
    watchNext: `${company}: Watch ${profile.watch}.`,
  };
}

function whyItMatters(item: NewsItem): string {
  if (item.portfolioRelevance === "Direct") return "İlgili hisse için kısa vadeli fiyatlama ve haber akışı riskini artırır.";
  if (item.category === "Geopolitics" || item.category === "Politics") return "Enerji fiyatları, savunma hisseleri ve risk primi açısından önemlidir.";
  if (item.region === "UK") return "Sterlin, BOE beklentileri ve UK varlık fiyatlaması açısından izlenmeli.";
  if (item.region === "Türkiye") return "Kur, faiz beklentileri ve BIST fiyatlaması üzerinde etkili olabilir.";
  if (item.category === "Markets" || item.category === "Macro") return "Risk iştahı, enerji fiyatları ve endeks yönü üzerinde kısa vadeli etkisi olabilir.";
  return "Küresel risk görünümünü değiştirebileceği için yakından izlenmeli.";
}

function sameExecutiveStory(left: string, right: string): boolean {
  if (isSimilarHeadline(left, right)) return true;
  const sharedTopic = ["iran", "hormuz", "fed", "tcmb", "boe", "ukraine"].find((topic) =>
    left.toLowerCase().includes(topic) && right.toLowerCase().includes(topic)
  );
  const bothMarketWraps = /market|futures|stocks|bonds|oil/i.test(left) && /market|futures|stocks|bonds|oil/i.test(right);
  const sameIranEnergyStory = /iran|hormuz/i.test(left) && /iran|hormuz/i.test(right) &&
    /oil|energy|supply|disruption/i.test(left) && /oil|energy|supply|disruption/i.test(right);
  return Boolean((sharedTopic && bothMarketWraps) || sameIranEnergyStory);
}

function itemPortfolioImpact(item: NewsItem, settings: UserSettings): { impactScore: number; ticker?: string } {
  const tickers = portfolioTickers(settings);
  const ticker = item.relatedTickers?.find((candidate) => tickers.includes(candidate));
  if (!ticker) return { impactScore: 0 };
  return {
    ticker,
    impactScore: calculatePortfolioImpactScore(item, ticker, tickers, undefined, portfolioWeightFor(settings, ticker)).impactScore,
  };
}

export function generateSummary(items: NewsItem[], settings: UserSettings, max = 5, excludedTitles: string[] = []): Array<{ whatHappened: string; whyItMatters: string; portfolioImpact: string; whatToWatchNext: string; relatedTickers?: string[]; sources: Array<{ name: string; url?: string }>; executivePriority?: { score: number; tier: string; label: string } }> {
  // Phase 2: sort by executive priority tier FIRST, then portfolio impact, then source trust
  const sortedWithPriority = withSignalTier(items).map((item) => ({
    item,
    execPriority: calculateExecutivePriority(item, settings),
    impactData: itemPortfolioImpact(item, settings),
    sourceTrust: resolveSourceTrust(item.source),
  }));
  const sorted = sortedWithPriority
    .sort((a, b) => {
      // 1. Portfolio holdings
      const aPort = a.item.portfolioRelevance === "Direct" && a.impactData.impactScore > 0 ? 5 : 0;
      const bPort = b.item.portfolioRelevance === "Direct" && b.impactData.impactScore > 0 ? 5 : 0;
      if (aPort !== bPort) return bPort - aPort;

      // 2. Portfolio watchlist
      const aWatch = a.item.portfolioRelevance === "Direct" ? 4 : 0;
      const bWatch = b.item.portfolioRelevance === "Direct" ? 4 : 0;
      if (aWatch !== bWatch) return bWatch - aWatch;

      // 3. Macro events directly affecting holdings
      const aMacroAffecting = a.item.portfolioRelevance === "Sector" ? 3 : 0;
      const bMacroAffecting = b.item.portfolioRelevance === "Sector" ? 3 : 0;
      if (aMacroAffecting !== bMacroAffecting) return bMacroAffecting - aMacroAffecting;

      // 4. General macro
      const aMacro = a.item.portfolioRelevance === "Macro" ? 2 : 0;
      const bMacro = b.item.portfolioRelevance === "Macro" ? 2 : 0;
      if (aMacro !== bMacro) return bMacro - aMacro;

      // 5. Executive Priority Score & Impact Score (fallbacks)
      if (b.execPriority.score !== a.execPriority.score) return b.execPriority.score - a.execPriority.score;
      if (b.impactData.impactScore !== a.impactData.impactScore) return b.impactData.impactScore - a.impactData.impactScore;
      if (b.sourceTrust !== a.sourceTrust) return b.sourceTrust - a.sourceTrust;
      return (b.item.signalConfidence ?? 0) - (a.item.signalConfidence ?? 0);
    })
    .map((e) => e.item);
  const selected: NewsItem[] = [];
  const qualifies = (item: NewsItem, exclusions: string[]) => {
    if (exclusions.some((title) => isSimilarHeadline(title, item.title))) return false;

    // --- Direct active-holding check (before institutional gate) ---
    const directTickersWithWeight = item.relatedTickers?.filter(t => portfolioWeightFor(settings, t) > 0) ?? [];
    const isDirectActiveHolding = directTickersWithWeight.length > 0;

    if (isDirectActiveHolding) {
      // Hard reject clickbait/opinion regardless of source
      const genericCommentaryPattern = /\b(should you buy|still too expensive|stock valuation check|is it time to buy|investors search|why .* is falling|why .* is rising|is .* stock a buy|where will .* be in 5 years|is it too late to buy|here is what you need to know|everything you need to know)\b/i;
      if (genericCommentaryPattern.test(item.title)) return false;
      const lowQualityValuationPattern = /valuation check|price check|worth buying|expensive|\bopportunity\?|\bbuy\?/i;
      if (lowQualityValuationPattern.test(item.title)) return false;

      const impact = itemPortfolioImpact(item, settings).impactScore;
      const confidence = item.signalConfidence ?? calculateSignalConfidence(item);
      const isAnalystAction = /upgrade|downgrade|price target|target reset|resets?|analyst|rating/i.test(item.title);
      const isClinicalResult = /clinical|validation|fda|phase [123]|multi.?cent/i.test(item.title);
      const isEarningsOrGuidance = /earnings|guidance|revenue|guidance cut|guidance raise/i.test(item.title);
      const isMaterialAction = isAnalystAction || isClinicalResult || isEarningsOrGuidance || isMaterialCompanyCatalyst(item.title);

      // SPECIALIST BYPASS: allow specialist-tier sources for direct holdings if scores qualify
      const isSpecialistTier = item.sourceTier === "specialist" || (!item.sourceTier);
      if (isSpecialistTier && isMaterialAction) {
        if (impact >= 60 && confidence >= 60) {
          console.info("[Northstar Intelligence Summary] SUMMARY_ACCEPTED_SPECIALIST_DIRECT_HOLDING", {
            ticker: directTickersWithWeight[0],
            headline: item.title,
            impact,
            confidence,
            portfolioRelevance: item.portfolioRelevance,
            sourceTier: item.sourceTier,
          });
          return true;
        }
        return false;
      }

      // Major/official source: lower thresholds
      if (impact < 55) return false;
      if (confidence < 50) return false;
      const isHighQualitySource = item.sourceTier === "official" || item.sourceTier === "major" || sourceQualityScore(item) >= 7;
      if (!isMaterialAction && !isHighQualitySource) return false;
      return true;
    }

    // Non-direct items require institutional headline
    if (!isInstitutionalHeadline(item.title)) return false;
    return sourceQualityScore(item) >= 8 &&
      itemPortfolioImpact(item, settings).impactScore >= 55 &&
      (item.signalConfidence ?? calculateSignalConfidence(item)) >= 65 &&
      (item.portfolioRelevance !== "Direct" || (item.relatedTickers?.length === 1 && isMaterialCompanyCatalyst(item.title))) &&
      Boolean(specificConsequence(item)) &&
      Boolean(specificWatchNext(item));
  };
  const available = sorted.filter((item) => qualifies(item, excludedTitles));
  const fallbackAvailable = available.length ? available : sorted.filter((item) => qualifies(item, []));
  for (const item of available) {
    if (selected.length >= max) break;
    const repeatsTicker = item.relatedTickers?.some((ticker) => selected.some((chosen) => chosen.relatedTickers?.includes(ticker)));
    const repeatsStory = selected.some((chosen) => sameExecutiveStory(chosen.title, item.title));
    if (!selected.includes(item) && !repeatsTicker && !repeatsStory) selected.push(item);
  }
  for (const item of fallbackAvailable) {
    if (selected.length >= Math.max(1, max)) break;
    const repeatsTicker = item.relatedTickers?.some((ticker) => selected.some((chosen) => chosen.relatedTickers?.includes(ticker)));
    const repeatsStory = selected.some((chosen) => sameExecutiveStory(chosen.title, item.title));
    if (!selected.includes(item) && !repeatsTicker && !repeatsStory) selected.push(item);
  }
  return selected.slice(0, max).map((item) => {
    const ticker = item.relatedTickers?.find((t) => portfolioTickers(settings).includes(t));
    const entity = item.relatedTickers?.join(", ") || item.region;
    const execPriority = calculateExecutivePriority(item, settings);

    // Phase 2.2: Use event-specific reasoning for portfolio-direct items
    if (ticker && item.portfolioRelevance === "Direct") {
      const eventReasoning = generateEventReasoning(item, ticker, settings);
      return {
        whatHappened: item.title,
        whyItMatters: eventReasoning.whyItMatters,
        portfolioImpact: eventReasoning.portfolioImpact,
        whatToWatchNext: eventReasoning.whatToWatchNext,
        relatedTickers: item.relatedTickers,
        sources: [{ name: item.source, url: item.url || item.sourceUrl }],
        executivePriority: { score: execPriority.score, tier: execPriority.tier, label: execPriority.label },
      };
    }

    // Fallback: use generic intelligence quality functions for non-portfolio items
    const directReasoning = ticker && item.relatedTickers?.length === 1
      ? companyReasoning(ticker, item.title, portfolioWeightFor(settings, ticker))
      : undefined;
    const consequence = directReasoning?.whyItMatters ?? specificConsequence(item)!;
    const watchNext = directReasoning?.watchNext ?? specificWatchNext(item)!;
    return {
      whatHappened: item.title,
      whyItMatters: `${entity} → ${consequence}`,
      portfolioImpact: directReasoning?.portfolioImpact ?? `${entity}: ${consequence}`,
      whatToWatchNext: watchNext,
      relatedTickers: item.relatedTickers,
      sources: [{ name: item.source, url: item.url || item.sourceUrl }],
      executivePriority: { score: execPriority.score, tier: execPriority.tier, label: execPriority.label },
    };
  });
}

const companyDictionary: Record<string, { names: string[], aliases: string[] }> = {
  "AAPL": { names: ["apple", "apple inc"], aliases: ["mac", "iphone maker"] },
  "NVDA": { names: ["nvidia"], aliases: ["nvidia corp"] },
  "AMD": { names: ["advanced micro devices"], aliases: [] },
  "DELL": { names: ["dell technologies", "dell"], aliases: [] },
  "CELH": { names: ["celsius", "celsius holdings"], aliases: [] },
  "UNH": { names: ["unitedhealth group", "unitedhealth"], aliases: ["unh"] },
  "RR": { names: ["rolls-royce", "rolls royce"], aliases: ["rolls-royce holdings"] },
  "TSLA": { names: ["tesla", "tesla inc"], aliases: [] },
  "AMZN": { names: ["amazon", "amazon.com"], aliases: ["aws"] },
  "MSFT": { names: ["microsoft"], aliases: ["windows maker"] },
  "META": { names: ["meta platforms", "meta"], aliases: ["facebook", "zuckerberg"] },
  "GOOGL": { names: ["alphabet", "google"], aliases: [] },
  "NBIS": { names: ["nebius", "nebius group"], aliases: [] },
  "ONDS": { names: ["ondas", "ondas holdings"], aliases: [] },
  "TEM": { names: ["tempus ai", "tempus"], aliases: [] },
};

export function generatePortfolioSignals(items: NewsItem[], settings: UserSettings, fallback: PortfolioSignal[]): PortfolioSignal[] {
  const signals: PortfolioSignal[] = [];

  for (const ticker of (settings.watchlist || [])) {
    const companyInfo = companyDictionary[ticker] || { names: [], aliases: [] };
    const candidates = items.filter((item) => item.relatedTickers?.includes(ticker) || item.portfolioRelevance !== "Noise");

    let bestCandidate: { item: NewsItem; signal: PortfolioSignal; priority: number } | null = null;

    for (const item of candidates) {
      const t = item.title.toLowerCase();
      const s = (item.summary || "").toLowerCase();

      // PHASE 2: Catalyst Engine
      let catalystType: CatalystType = "Other";
      let catalystBonus = 0;
      let catalystStrength: import("@/types").SignalStrength = "Noise";

      if (/analyst upgrade|upgrades to|outperform|buy rating|initiates/i.test(t) && /outperform|upgrade|buy/i.test(t)) { catalystType = "Analyst Upgrade"; catalystBonus = 20; catalystStrength = "Strong"; }
      else if (/analyst downgrade|downgrades to|underperform|sell rating/i.test(t)) { catalystType = "Analyst Downgrade"; catalystBonus = 20; catalystStrength = "Strong"; }
      else if (/earnings beat|beats estimates|tops estimates/i.test(t)) { catalystType = "Earnings Beat"; catalystBonus = 20; catalystStrength = "Strong"; }
      else if (/earnings miss|misses estimates|falls short/i.test(t)) { catalystType = "Earnings Miss"; catalystBonus = 20; catalystStrength = "Strong"; }
      else if (/raises guidance|guidance raise|outlook raised/i.test(t)) { catalystType = "Guidance Raise"; catalystBonus = 20; catalystStrength = "Major"; }
      else if (/cuts guidance|lowers guidance|outlook cut/i.test(t)) { catalystType = "Guidance Cut"; catalystBonus = 20; catalystStrength = "Major"; }
      else if (/(?:sell|disposed|sold|sale|reduces|liquidates|offloaded)[\s\w\$\.\,]{0,40}(?:shares|stake|position|holding|stock|in)/i.test(t) || /(?:executive|director|ceo|cfo|insider|founder)[\s\w]{0,10}sale/i.test(t)) { catalystType = "Insider Sell"; catalystBonus = 20; catalystStrength = "Moderate"; }
      else if (/(?:buy|purchased|bought|acquires|adds)[\s\w\$\.\,]{0,40}(?:shares|stake|position|holding|stock|in)/i.test(t) || /(?:executive|director|ceo|cfo|insider|founder)[\s\w]{0,10}buy/i.test(t)) { catalystType = "Insider Buy"; catalystBonus = 20; catalystStrength = "Moderate"; }
      else if (/contract|secures|awarded|export contract|major deal/i.test(t)) { catalystType = "Contract Win"; catalystBonus = 20; catalystStrength = "Strong"; }
      else if (/contract loss|loses contract/i.test(t)) { catalystType = "Contract Loss"; catalystBonus = 20; catalystStrength = "Strong"; }
      else if (/partnership|teams up|joins forces/i.test(t)) { catalystType = "Partnership"; catalystBonus = 10; catalystStrength = "Moderate"; }
      else if (/acquisition|acquires|buyout|merger/i.test(t)) { catalystType = "Acquisition"; catalystBonus = 20; catalystStrength = "Major"; }
      else if (/divestiture|spins off|sells unit/i.test(t)) { catalystType = "Divestiture"; catalystBonus = 10; catalystStrength = "Moderate"; }
      else if (/regulatory approval|fda approval|cleared by/i.test(t)) { catalystType = "Regulatory Approval"; catalystBonus = 20; catalystStrength = "Major"; }
      else if (/regulatory risk|faces probe|doj probe/i.test(t)) { catalystType = "Regulatory Risk"; catalystBonus = 20; catalystStrength = "Strong"; }
      else if (/sec investigation|sec probe|investigated by sec/i.test(t)) { catalystType = "SEC Investigation"; catalystBonus = 20; catalystStrength = "Major"; }
      else if (/lawsuit|sued|litigation/i.test(t)) { catalystType = "Lawsuit"; catalystBonus = 10; catalystStrength = "Moderate"; }
      else if (/ai infrastructure|ai accelerator|ai server/i.test(t)) { catalystType = "AI Infrastructure"; catalystBonus = 20; catalystStrength = "Strong"; }
      else if (/product launch|unveils|announces new|clinical validation|validation of|published in|multi-center validation/i.test(t)) { catalystType = "Product Launch"; catalystBonus = 10; catalystStrength = "Moderate"; }
      else if (/management change|ceo steps down|cfo resigns/i.test(t)) { catalystType = "Management Change"; catalystBonus = 20; catalystStrength = "Strong"; }
      else if (/capital raise|equity offering|raises capital/i.test(t)) { catalystType = "Capital Raise"; catalystBonus = 20; catalystStrength = "Strong"; }
      else if (/share buyback|stock repurchase/i.test(t)) { catalystType = "Share Buyback"; catalystBonus = 20; catalystStrength = "Strong"; }
      else if (/dividend change|cuts dividend|raises dividend/i.test(t)) { catalystType = "Dividend Change"; catalystBonus = 20; catalystStrength = "Strong"; }
      else if (/debt issue|issues bonds/i.test(t)) { catalystType = "Debt Issue"; catalystBonus = 10; catalystStrength = "Moderate"; }
      else if (/bankruptcy risk|chapter 11|insolvency/i.test(t)) { catalystType = "Bankruptcy Risk"; catalystBonus = 20; catalystStrength = "Major"; }
      else if (/(?:inflation|rates|fed|macro)/i.test(t)) { catalystType = "Macro"; catalystBonus = 10; catalystStrength = "Weak"; }
      else if (/(?:earnings|revenue|q[1-4]|eps)/i.test(t)) { catalystType = "Earnings Report"; catalystBonus = 10; catalystStrength = "Moderate"; }
      else { catalystBonus = 0; catalystStrength = "Noise"; catalystType = "Other"; }

      // PHASE 1: Relevance Engine
      let relScore = 0;
      const exactTickerRegex = new RegExp(`\\b${ticker}\\b`, 'i');
      const exchangeFormatRegex = new RegExp(`\\b(?:NYSE|NASDAQ|LON):${ticker}\\b`, 'i');

      if (exchangeFormatRegex.test(t)) relScore += 45;
      else if (exactTickerRegex.test(t)) relScore += 40;

      for (const name of companyInfo.names) if (t.includes(name)) { relScore += 40; break; }
      for (const alias of companyInfo.aliases) if (t.includes(alias)) { relScore += 40; break; }

      if (exactTickerRegex.test(s)) relScore += 20;
      for (const name of companyInfo.names) if (s.includes(name)) { relScore += 20; break; }
      for (const alias of companyInfo.aliases) if (s.includes(alias)) { relScore += 20; break; }

      relScore += catalystBonus;
      if (relScore < 60) continue; // REJECT
      relScore = Math.max(0, Math.min(100, relScore));

      // PHASE 3: Noise Filter
      let noiseScore = 0;
      if (/attends conference|headed to|mentioned in|pre-market watchlist|market roundup|opinion:|price target/i.test(t)) noiseScore += 60;
      if (/moves? -?\d+(\.\d+)?%/.test(t) || /daily move/i.test(t)) noiseScore += 60;

      if (noiseScore > 70) continue; // REJECT

      // PHASE 4 & Sentiment Engine
      let sentiment: Sentiment = "Neutral";
      let sentimentScore = 5;
      const bullishCatalysts = ["Guidance Raise", "Analyst Upgrade", "Contract Win", "Insider Buy", "Earnings Beat", "Partnership", "AI Infrastructure", "Share Buyback", "Regulatory Approval", "Product Launch"];
      const bearishCatalysts = ["Guidance Cut", "Analyst Downgrade", "Contract Loss", "Insider Sell", "Earnings Miss", "Regulatory Risk", "SEC Investigation", "Lawsuit", "Bankruptcy Risk", "Dividend Change", "Capital Raise", "Management Change"];

      if (bullishCatalysts.includes(catalystType)) { sentiment = "Bullish"; sentimentScore = 9; }
      else if (bearishCatalysts.includes(catalystType)) { sentiment = "Bearish"; sentimentScore = 1; }
      
      if (catalystType === "Insider Sell") { sentiment = "Moderately Bearish"; sentimentScore = 3; }
      if (catalystType === "Analyst Upgrade") { sentiment = "Bullish"; sentimentScore = 8; }
      
      const sc = item.sourceCount ?? 1;
      const rel = sourceQualityScore(item);
      let sourceStrength = "Weak";
      if (sc >= 5 || rel >= 9) sourceStrength = "Very Strong";
      else if (sc >= 3 || rel >= 8) sourceStrength = "Strong";
      else if (sc >= 2 || rel >= 7) sourceStrength = "Moderate";

      // PHASE 5: Priority Engine Rewrite
      let priorityScore = 0;
      if (catalystStrength === "Major") priorityScore = 80;
      else if (catalystStrength === "Strong") priorityScore = 65;
      else if (catalystStrength === "Moderate") priorityScore = 45;
      else if (catalystStrength === "Weak") priorityScore = 25;
      else priorityScore = 10;

      const mag = Math.abs(sentimentScore - 5);
      priorityScore += (mag * 3);
      priorityScore = Math.max(0, Math.min(100, priorityScore));

      let confidenceScore = Math.round((rel * 5) + (sc * 3) + 20);
      confidenceScore = Math.max(0, Math.min(100, confidenceScore));
      let confidenceBadge: ConfidenceBadge = "Medium Confidence";
      if (confidenceScore >= 80) confidenceBadge = "Very High Confidence";
      else if (confidenceScore >= 60) confidenceBadge = "High Confidence";
      else if (confidenceScore <= 40) confidenceBadge = "Low Confidence";

      let legacyImpact: Impact = "Neutral";
      if (sentiment === "Bullish") legacyImpact = "High Conviction";
      else if (sentiment === "Bearish") legacyImpact = "High Risk";
      else if ((sentiment as Sentiment) === "Moderately Bullish") legacyImpact = "Bullish";
      else if (sentiment === "Moderately Bearish") legacyImpact = "Bearish";

      const signal: PortfolioSignal = {
        ticker,
        headline: item.title,
        impact: legacyImpact,
        explanation: `${item.portfolioRelevance} etki: ${item.whyShown ?? whyItMatters(item)}.`,
        source: item.source,
        url: item.url || item.sourceUrl,
        relevanceType: item.portfolioRelevance,
        sourceCount: sc,
        convictionScore: confidenceScore,
        priorityScore,
        sourceStrength,
        relevanceScore: relScore,
        noiseScore,
        signalStrength: catalystStrength,
        diagnostics: {
          relevanceScore: relScore,
          noiseScore,
          priority: priorityScore,
          confidence: confidenceScore,
          impact: 5,
          sentimentScore,
          freshness: 8,
          reliability: rel,
          catalystType,
          signalStrength: catalystStrength,
          reason: "Passed V2.2 Checks",
          sourceStrength
        },
        confidenceScore,
        confidenceBadge,
        sentiment,
        catalystType,
        impactScore: 5,
        freshnessScore: 8,
        sentimentMagnitude: mag
      };

      if (!bestCandidate || priorityScore > bestCandidate.priority) {
        bestCandidate = { item, signal, priority: priorityScore };
      }
    }

    if (bestCandidate) signals.push(bestCandidate.signal);
  }

  return signals.sort((a, b) => b.priorityScore - a.priorityScore);
}

export function generatePortfolioImpactAlertsWithDiagnostics(items: NewsItem[], settings: UserSettings): { alerts: import("@/types").PortfolioImpactAlert[]; diagnostics: PortfolioDiagnosticItem[] } {
  interface AlertCandidate {
    alert: import("@/types").PortfolioImpactAlert;
    sourceAuthority: number;
    freshness: number;
    catalyst: string;
    impactScore: number;
    catalystPriority: number;
  }
  const candidatesByTicker = new Map<string, AlertCandidate[]>();
  const diagnostics = new Map<string, { considered: number; rejected: number; reasons: Record<string, number> }>();
  const rejectedDiagnostics: PortfolioDiagnosticItem[] = [];
  
  if (!settings.watchlist || settings.watchlist.length === 0) return { alerts: [], diagnostics: [] };

  for (const ticker of settings.watchlist) {
    const tickerDiagnostics = { considered: 0, rejected: 0, reasons: {} as Record<string, number> };
    diagnostics.set(ticker, tickerDiagnostics);
    const reject = (reason: string, item?: NewsItem, impactScore = 0, confidenceScore = 0) => {
      tickerDiagnostics.rejected += 1;
      tickerDiagnostics.reasons[reason] = (tickerDiagnostics.reasons[reason] ?? 0) + 1;
      if (item && rejectedDiagnostics.length < 60) {
        rejectedDiagnostics.push({
          id: `${ticker}-${item.id}-${rejectedDiagnostics.length}`,
          ticker,
          headline: item.title,
          reasonRejected: reason,
          impactScore,
          confidenceScore,
        });
      }
    };
    const companyInfo = companyDictionary[ticker] || { names: [], aliases: [] };
    // Candidates are now all items because we enforce strict matching below
    for (const item of items) {
      const t = item.title.toLowerCase();
      if (item.relatedTickers?.includes(ticker) || referencesCompany(item.title, ticker)) tickerDiagnostics.considered += 1;

      const exactTickerRegex = new RegExp(`\\b${ticker}\\b`, 'i');
      const headlineCompany = headlinePrimaryCompany(item.title, settings.watchlist);
      const isExplicitHeadlineMatch = referencesCompany(item.title, ticker) && headlineCompany === ticker;
      const isExplicitMatch = isExplicitHeadlineMatch && (
        exactTickerRegex.test(t) ||
        companyInfo.names.some(name => t.includes(name)) ||
        companyInfo.aliases.some(alias => t.includes(alias))
      );
      
      // STRICT WATCHLIST ENFORCEMENT
      if (!isExplicitMatch) {
        if (item.relatedTickers?.includes(ticker)) {
          console.warn("[Northstar Portfolio Impact Validation] candidate rejected", {
            ticker,
            headline: item.title,
            headlinePrimaryCompany: headlineCompany ?? "none",
            reason: "ticker and headline company mismatch",
          });
        }
        if (item.relatedTickers?.includes(ticker)) reject("ticker mismatch", item);
        continue;
      }
      // Allow analyst actions and clinical results from specialist sources for direct holdings
      const isAnalystOrClinical = /upgrade|downgrade|price target|target reset|resets?|analyst|rating|clinical|validation|fda|phase [123]|multi.?cent/i.test(t);
      const isAcceptableQuality = isInstitutionalHeadline(item.title) || isAnalystOrClinical;
      if (!isAcceptableQuality || !isMaterialCompanyCatalyst(item.title)) {
        reject("non-material or headline quality", item);
        console.warn("[Northstar Portfolio Impact Validation] rejected non-material company headline", { ticker, headline: item.title });
        continue;
      }

      let relevance = 100;

      // Strength (0-100) & ImpactType (Severity Framework)
      let strengthValue = 10;
      let strengthLabel: import("@/types").ImpactStrength = "Low";
      let impactType: import("@/types").ImpactType = "Macro";
      
      if (/export ban|regulatory shutdown|accounting fraud|delisting|bankruptcy|government intervention/i.test(t) || 
          (/earnings/i.test(t) && /collapse|plunge|massive/i.test(t)) || 
          (/supply chain/i.test(t) && /revenue/i.test(t))) { 
        strengthValue = 100; strengthLabel = "Critical"; impactType = "Regulatory"; 
      }
      else if (/earnings miss|earnings beat|guidance|acquisition|customer loss|insider transaction|contract|clinical validation|validation of|multi-center validation/i.test(t) || 
               (/insider/i.test(t) && /large|massive/i.test(t))) { 
        strengthValue = 80; strengthLabel = "High"; impactType = /contract/i.test(t) ? "Competitive" : /clinical validation/i.test(t) ? "Sector" : "Earnings"; 
      }
      else if (/upgrade|downgrade|product launch|moderate/i.test(t)) { 
        strengthValue = 60; strengthLabel = "Medium"; impactType = "Capital Markets"; 
      }
      else if (/price target|target reset|analyst target|investment|expansion|clinical validation|sec filing|form 4|quarterly results|q[1-4] results|record q[1-4]|defence order|defense order|navy deal/i.test(t)) {
        strengthValue = 80; strengthLabel = "High"; impactType = /sec filing|form 4/i.test(t) ? "Regulatory" : /results|q[1-4]/i.test(t) ? "Earnings" : "Capital Markets";
      }
      else if (/stake|shares|holding|position|institutional ownership|sells|buys|purchases|lowers|raises/i.test(t)) {
        strengthValue = 60; strengthLabel = "Medium"; impactType = "Capital Markets";
      }
      else {
        strengthValue = 30; strengthLabel = "Low"; impactType = "Geopolitical";
      }
      
      const sourceQuality = sourceQualityScore(item);
      const sourceCount = Math.max(1, item.sourceCount ?? 1);
      const freshness = recencyPoints(item);
      const catalystSpecificity = catalystSpecificityPoints(t, strengthValue);
      const confidenceInputs = {
        sourceQuality,
        sourceQualityPoints: Math.round((sourceQuality / 10) * 30),
        sourceCount,
        sourceCountPoints: Math.min(20, sourceCount * 5),
        ageHours: ageHours(item) ?? null,
        recencyPoints: freshness,
        catalystSpecificityPoints: catalystSpecificity,
        portfolioRelevancePoints: portfolioRelevancePoints(item),
      };
      const confidence = Math.max(0, Math.min(100,
        confidenceInputs.sourceQualityPoints +
        confidenceInputs.sourceCountPoints +
        confidenceInputs.recencyPoints +
        confidenceInputs.catalystSpecificityPoints +
        confidenceInputs.portfolioRelevancePoints
      ));
      const signalTier = classifySignalTier(confidence);
      console.info("[Northstar Portfolio Impact Confidence]", { ticker, headline: item.title, ...confidenceInputs, confidence });
      const materiality = calculatePortfolioImpactScore(item, ticker, settings.watchlist, undefined, portfolioWeightFor(settings, ticker));
      console.info("[Northstar Portfolio Impact Score]", { ticker, headline: item.title, ...materiality.inputs, impactScore: materiality.impactScore, catalystPriority: materiality.priority });
      const materialityReject = materialCatalystRejectionReason(materiality);
      if (materialityReject) {
        reject(materialityReject, item, materiality.impactScore, confidence);
        continue;
      }

      // Score Formula
      const score = Math.round((relevance * 0.50) + (strengthValue * 0.35) + (confidence * 0.15));

      // Hard suppression rule
      if (relevance < 60) continue;

      const highConfidenceCatalyst = (signalTier === "CRITICAL" || signalTier === "HIGH") && strengthLabel !== "Low" && impactType !== "Geopolitical";
      const highImpactCatalyst = materiality.impactScore >= 60 && confidence >= 55 && strengthLabel !== "Low" && impactType !== "Geopolitical";
      if ((highConfidenceCatalyst || highImpactCatalyst) && (score >= 75 || materiality.impactScore >= 60 || (strengthLabel === "Critical" && relevance >= 80))) {
        let direction: import("@/types").ImpactDirection = "Neutral";
        if (/ban|restriction|miss|cut|downgrade|resets?.*target|target.*cut|lawsuit|probe|fraud|delist|collapse|disruption/i.test(t)) direction = "Negative";
        else if (/beat|raise|upgrade|approval|win|launch|validation/i.test(t)) direction = "Positive";

        // Phase 2.2 Fix 3: use event-specific reasoning instead of companyReasoning
        const eventReasoning = generateEventReasoning(item, ticker, settings);
        // Phase 2.2 Fix 2: compute executivePriority for tier badge
        const execPriority = calculateExecutivePriority(item, settings);
        const execPriorityField = {
          tier: execPriority.tier,
          label: execPriority.label,
          score: execPriority.score,
          eventType: eventReasoning.eventType,
        };
        const candidate: AlertCandidate = {
          alert: {
          id: `${ticker}-${item.id}`,
          ticker,
          priority: signalTier === "CRITICAL" ? "CRITICAL" : "HIGH",
          whatHappened: cleanNarrativeText(item.title),
          whyItMatters: eventReasoning.whyItMatters,
          portfolioImpact: eventReasoning.portfolioImpact,
          whatToWatchNext: eventReasoning.whatToWatchNext,
          confidence,
          impactDirection: direction,
          impactStrength: strengthLabel,
          impactType,
          timeHorizon: "Short Term",
          score,
          impactScore: materiality.impactScore,
          catalystPriority: materiality.priority,
          executivePriority: execPriorityField,
          },
          // Suppress if the event-specific reasoning is somehow still generic
          // (belt-and-suspenders; generateEventReasoning should always produce specific text)
          ...({} as Record<string, never>),
          sourceAuthority: sourceQuality,
          freshness,
          catalyst: cleanNarrativeText(item.title),
          impactScore: materiality.impactScore,
          catalystPriority: materiality.priorityRank,
        };
        const tickerCandidates = candidatesByTicker.get(ticker) ?? [];
        tickerCandidates.push(candidate);
        candidatesByTicker.set(ticker, tickerCandidates);

        if (process.env.NODE_ENV === "development") {
          console.log(`[Northstar Alert ENGINE] GENERATED ALERT for ${ticker}: ${item.title} | Score: ${score} | Strength: ${strengthLabel}`);
        }
      } else {
        reject(`tier ${signalTier.toLowerCase()}`, item, materiality.impactScore, confidence);
      }
    }
    console.info("[Northstar Portfolio Coverage]", { ticker, ...tickerDiagnostics });
  }

  const selected = Array.from(candidatesByTicker.entries()).map(([ticker, candidates]) => {
    const ranked = [...candidates].sort((a, b) =>
      b.impactScore - a.impactScore ||
      a.catalystPriority - b.catalystPriority ||
      b.alert.confidence - a.alert.confidence ||
      b.alert.score - a.alert.score ||
      b.sourceAuthority - a.sourceAuthority ||
      b.freshness - a.freshness
    );
    const primary = ranked[0].alert;
    const secondary = ranked.slice(1).map((candidate) => candidate.catalyst).filter((title) => !isSimilarHeadline(title, primary.whatHappened)).slice(0, 3);
    if (secondary.length) {
      primary.whatToWatchNext = `${primary.whatToWatchNext} Also monitor: ${secondary.join("; ")}.`;
      console.info("[Northstar Portfolio Impact Dedup] merged catalysts", { ticker, primary: primary.whatHappened, merged: secondary });
    }
    return primary;
  });
  confidenceAudit(selected);
  const alerts = validatePortfolioImpactAlerts(selected.sort((a, b) => b.impactScore - a.impactScore || b.confidence - a.confidence || b.score - a.score).slice(0, 5), "server");
  const visibleRejected = rejectedDiagnostics
    .sort((a, b) => b.impactScore - a.impactScore || b.confidenceScore - a.confidenceScore)
    .slice(0, 20);
  return { alerts, diagnostics: visibleRejected };
}

export function generatePortfolioImpactAlerts(items: NewsItem[], settings: UserSettings): import("@/types").PortfolioImpactAlert[] {
  return generatePortfolioImpactAlertsWithDiagnostics(items, settings).alerts;
}

function intelligenceItem(item: NewsItem): import("@/types").StructuredIntelligenceItem | null {
  if (!hasSpecificIntelligence(item) || !isInstitutionalHeadline(item.title) || sourceQualityScore(item) < 5) return null;
  if (item.portfolioRelevance === "Direct" && !isMaterialCompanyCatalyst(item.title)) return null;
  const whyItMatters = cleanNarrativeText(specificConsequence(item) ?? "");
  const watchNext = cleanNarrativeText(specificWatchNext(item) ?? "");
  if (!whyItMatters || !watchNext || isGenericImpactText(whyItMatters) || isGenericImpactText(watchNext)) return null;
  const confidence = calculateSignalConfidence(item);
  const tier = classifySignalTier(confidence);
  if (tier === "REJECT") return null;
  return {
    id: item.id,
    signal: cleanNarrativeText(item.title),
    whyItMatters,
    portfolioImpact: item.portfolioRelevance === "Direct" ? "Direct" : item.portfolioRelevance === "Sector" ? "Indirect" : "None",
    watchNext,
    confidence,
    tier,
    sources: [{ name: item.source, url: item.url || item.sourceUrl }],
  };
}

export function generateWatchlistSignals(items: NewsItem[], settings: UserSettings, excludedTitles: string[] = [], max = 3): WatchlistSignal[] {
  const tickers = portfolioTickers(settings);
  const selected: WatchlistSignal[] = [];
  for (const item of withSignalTier(items).sort((a, b) => (b.signalConfidence ?? 0) - (a.signalConfidence ?? 0))) {
    if (excludedTitles.some((title) => isSimilarHeadline(title, item.title))) continue;
    if (!item.relatedTickers?.some((ticker) => tickers.includes(ticker))) continue;
    const ticker = item.relatedTickers?.find((candidate) => tickers.includes(candidate)) ?? tickers[0];
    const materiality = calculatePortfolioImpactScore(item, ticker, tickers, undefined, portfolioWeightFor(settings, ticker));
    const confidence = item.signalConfidence ?? calculateSignalConfidence(item);
    if (materiality.impactScore < 40 || materiality.impactScore > 60 || confidence < 60) continue;
    const mapped = intelligenceItem(item);
    if (!mapped || selected.some((existing) => isSimilarHeadline(existing.headline, mapped.signal))) continue;
    const reasoning = ticker ? companyReasoning(ticker, item.title, portfolioWeightFor(settings, ticker)) : undefined;
    // Phase 2: compute conviction for this ticker
    const conviction = generateWatchlistConviction(ticker, items, settings);
    selected.push({
      id: mapped.id,
      headline: mapped.signal,
      whyItMatters: reasoning?.whyItMatters ?? mapped.whyItMatters,
      watchNext: reasoning?.watchNext ?? mapped.watchNext,
      confidence,
      impactScore: materiality.impactScore,
      tier: "WATCHLIST",
      sources: mapped.sources,
      ticker,
      convictionScore: conviction.score,
      convictionLabel: conviction.label,
    });
    if (selected.length >= max) break;
  }
  return selected;
}


export function generateVerdict(items: NewsItem[], _markets: MarketItem[], riskAppetite: "Positive" | "Healthy" | "Neutral" | "Elevated" | "Negative" | "Rising" = "Neutral", settings?: UserSettings, alerts: import("@/types").PortfolioImpactAlert[] = []): NorthstarVerdict {
  const highRisk = items.filter((item) => item.classification === "Must Know" && (item.portfolioRelevance === "Direct" || item.category === "Markets")).length;
  const marketMood = riskAppetite === "Positive" || riskAppetite === "Healthy"
    ? "Risk-on"
    : riskAppetite === "Negative" || riskAppetite === "Elevated" || riskAppetite === "Rising"
      ? "Risk-off"
      : "Neutral";
  const canModelRisk = Boolean(settings && normalizePortfolioHoldings(settings).some((holding) => holding.weight > 0) && cashWeight(settings) !== undefined);
  const portfolioRisk = canModelRisk ? (highRisk >= 3 ? "High" : highRisk >= 1 ? "Medium" : "Low") : undefined;
  const watch = items.find((item) => item.classification === "Must Know") ?? items[0];
  const legacyActionBias = portfolioRisk === "High" || marketMood === "Risk-off" ? "Reduce risk" : marketMood === "Risk-on" ? "Opportunity watch" : highRisk ? "Review" : "Observe";

  // Phase 2: risk reason and portfolio-aware action bias
  const riskReasonResult = settings ? generateRiskReason(portfolioRisk, settings) : undefined;
  const actionBiasResult = settings ? generateActionBias({ marketMood, portfolioRisk }, alerts, settings) : undefined;

  return {
    marketMood,
    portfolioRisk,
    watchItem: watch ? `${watch.title}: ${whyItMatters(watch)}.` : "No material signal detected.",
    actionBias: actionBiasResult?.state ?? legacyActionBias,
    riskReason: riskReasonResult?.text,
    actionBiasReason: actionBiasResult?.reason,
    actionBiasAction: actionBiasResult?.action,
  };
}

export function generatePortfolioRadar(settings: UserSettings, items: NewsItem[], alerts: import("@/types").PortfolioImpactAlert[]): PortfolioRadar | undefined {
  const holdings = normalizePortfolioHoldings(settings);
  const hasActiveHoldings = holdings.some((h) => h.weight > 0);
  const invested = holdings.filter((holding) => 
    holding.assetClass !== "cash" && 
    holding.ticker !== "CASH" && 
    (!hasActiveHoldings || holding.weight > 0)
  );
  if (!invested.length) return undefined;

  const exposures = new Map<string, { weight: number; holdings: string[] }>();
  for (const holding of invested) {
    const registry = WatchlistRegistry.find((entry) => entry.ticker === holding.ticker);
    const label = registry?.sector ?? holding.label ?? "Other";
    const current = exposures.get(label) ?? { weight: 0, holdings: [] };
    current.weight += holding.weight;
    current.holdings.push(holding.ticker);
    exposures.set(label, current);
  }

  const rankedItems = withSignalTier(items)
    .map((item) => ({ item, ...itemPortfolioImpact(item, settings), confidence: item.signalConfidence ?? calculateSignalConfidence(item) }))
    .filter((entry) => entry.impactScore > 0)
    .sort((a, b) => b.impactScore - a.impactScore || b.confidence - a.confidence);

  const negativeAlert = alerts.find((alert) => alert.impactDirection === "Negative");
  const positiveAlert = alerts.find((alert) => alert.impactDirection === "Positive");
  const fallbackRisk = !negativeAlert
    ? rankedItems.find((entry) => /cuts|probe|lawsuit|war|inflation|rate|sanction|regulatory|miss|downgrade/i.test(entry.item.title))?.item.title
    : undefined;
  const riskTitle = negativeAlert?.whatHappened ?? fallbackRisk;
  const opportunityTitle = positiveAlert && !isSimilarHeadline(positiveAlert.whatHappened, riskTitle ?? "") ? positiveAlert.whatHappened : undefined;

  return {
    exposures: [...exposures.entries()]
      .map(([label, value]) => ({ label, weight: Math.round(value.weight), holdings: value.holdings }))
      .sort((a, b) => b.weight - a.weight),
    highestRiskToday: riskTitle,
    highestOpportunityToday: opportunityTitle,
    highestPortfolioRelevance: rankedItems[0]?.ticker,
    hasRiskModel: holdings.some((holding) => holding.weight > 0) && cashWeight(settings) !== undefined,
  };
}

function cleanNarrativeText(text: string): string {
  if (!text) return "";
  const decoded = text
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'");
  return decoded.replace(/<[^>]*>?/gm, "").replace(/(https?:\/\/[^\s]+)/g, "").trim();
}

function dedupeSimilarTitles(items: NewsItem[]): NewsItem[] {
  const unique: NewsItem[] = [];
  for (const item of items) {
    if (!unique.some((u) => u.title.toLowerCase() === item.title.toLowerCase() || u.title.includes(item.title) || item.title.includes(u.title))) {
      unique.push(item);
    }
  }
  return unique;
}


export function generateStructuredIntelligence(
  items: NewsItem[],
  settings: UserSettings,
  existingAlerts: import("@/types").PortfolioImpactAlert[] = [],
  existingSummaryTitles: string[] = [],
  existingTickers: Set<string> = new Set(),
  existingWatchlistTitles: string[] = [],
): import("@/types").StructuredIntelligenceSection[] {
  const sections: import("@/types").StructuredIntelligenceSection[] = [];
  let remainingItems = 8;
  
  const bannedPhrases = [
    "yatırımcılar takip etmeli",
    "piyasa tepkisi izlenecek",
    "kısa vadeli değerleme modellemelerinde revizyon yaratabilir",
    "makro gelişmeler etkili olabilir",
    "kısa vadeli fiyatlama üzerinde etkili olabilir",
    "fiyat hareketleri ve kurum raporları"
  ];

  const promotedTitles = [...existingAlerts.map((alert) => alert.whatHappened), ...existingSummaryTitles, ...existingWatchlistTitles];
  const promotedTickers = new Set([...existingAlerts.map((alert) => alert.ticker), ...existingTickers]);

  const mapToStructuredItem = (item: NewsItem): import("@/types").StructuredIntelligenceItem | null => {
    // 1. DUPLICATE CHECK
    if (promotedTitles.some((title) => sameExecutiveStory(title, item.title))) return null;
    const repeatedTicker = item.relatedTickers?.find((ticker) => promotedTickers.has(ticker));
    if (repeatedTicker) {
      console.info("[Northstar Daily Flow] suppressed company used in prior section", { ticker: repeatedTicker, headline: item.title });
      return null;
    }
    if (!isPortfolioValuationRelevantDailyFlow(item)) {
      console.info("[Northstar Daily Flow] suppressed non-valuation item", { headline: item.title, category: item.category, region: item.region });
      return null;
    }
    const directTicker = item.relatedTickers?.find((ticker) => settings.watchlist.includes(ticker));
    if (directTicker) {
      const materiality = calculatePortfolioImpactScore(item, directTicker, settings.watchlist, undefined, portfolioWeightFor(settings, directTicker));
      const materialityReject = materialCatalystRejectionReason(materiality);
      if (materialityReject) {
        console.info("[Northstar Daily Flow] suppressed low-materiality portfolio item", { ticker: directTicker, headline: item.title, reason: materialityReject, impactScore: materiality.impactScore });
        return null;
      }
    }
    const mapped = intelligenceItem(item);
    if (!mapped) return null;
    const { signal, whyItMatters, watchNext, confidence } = mapped;

    // 2. BANNED PHRASES CHECK
    const matterLower = whyItMatters.toLowerCase();
    const watchLower = watchNext.toLowerCase();
    
    const hasBannedPhrase = bannedPhrases.some(phrase => 
      matterLower.includes(phrase) || watchLower.includes(phrase)
    );
    
    if (hasBannedPhrase) return null;
    if (isGenericImpactText(whyItMatters) || isGenericImpactText(watchNext)) return null;

    // 3. STRICT CONTENT REQUIREMENT (Must have substance)
    if (!whyItMatters || !watchNext || watchNext.length < 15 || whyItMatters.length < 15) {
       return null;
    }

    return mapped;
  };

  const addSection = (id: string, title: string, condition: (i: NewsItem) => boolean) => {
    const candidates = items.filter(condition).sort((a, b) => (b.finalScore ?? 0) - (a.finalScore ?? 0));
    
    const validItems = candidates
        .map(mapToStructuredItem)
        .filter((item): item is import("@/types").StructuredIntelligenceItem => item !== null);
    
    const uniqueItems: import("@/types").StructuredIntelligenceItem[] = [];
    for (const item of validItems) {
      if (!uniqueItems.some((existing) => sameExecutiveStory(existing.signal, item.signal))) {
        uniqueItems.push(item);
      }
    }

    const topItems = uniqueItems.slice(0, Math.min(5, remainingItems));
    console.info("[Northstar Daily Flow Diagnostics]", { section: id, candidates: candidates.length, qualified: validItems.length, unique: uniqueItems.length, selected: topItems.length });

    if (topItems.length > 0) {
      promotedTitles.push(...topItems.map((item) => item.signal));
      const topIds = new Set(topItems.map((item) => item.id));
      candidates.filter((item) => topIds.has(item.id)).flatMap((item) => item.relatedTickers ?? []).forEach((ticker) => promotedTickers.add(ticker));
      sections.push({
        id,
        title,
        items: topItems
      });
      remainingItems -= topItems.length;
    }
  };

  addSection("portfolio-markets", "Portföy & Piyasalar", (i) => i.portfolioRelevance === "Direct" || i.category === "Markets");
  addSection("global-macro", "Küresel Makro", (i) => i.category === "Macro" || i.category === "Politics" || i.category === "Geopolitics");
  addSection("ai-infrastructure", "AI Altyapısı", (i) => i.category === "Technology" && /AI|yapay zeka|çip|semiconductor/i.test(i.title));
  addSection("us-macro", "ABD Makro", (i) => i.region === "USA" && i.category === "Macro");
  addSection("uk-europe", "İngiltere & Avrupa", (i) => (i.region === "UK" || i.region === "Europe") && i.portfolioRelevance !== "Direct");
  
  if (settings.turkeyEnabled) {
    addSection("turkey-em", "Türkiye & Gelişmekte Olan Piyasalar", (i) => i.region === "Türkiye" || i.category === "Emerging Markets");
  } else {
    addSection("turkey-em", "Gelişmekte Olan Piyasalar", (i) => i.category === "Emerging Markets");
  }

  addSection("sector-signals", "Sektör Sinyalleri", (i) => i.category === "Sector" || i.category === "Earnings");
  
  return sections;
}
