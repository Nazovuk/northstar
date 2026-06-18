export type Impact = "High Conviction" | "Bullish" | "Neutral" | "Bearish" | "High Risk";
export type Classification = "Must Know" | "Watch" | "Background" | "Ignore";
export type Language = "tr" | "en";
export type SourceTier = "official" | "major" | "specialist" | "unknown";
export type PortfolioRelevance = "Direct" | "Sector" | "Macro" | "Noise";
export type DataMode = "mock" | "live" | "hybrid";
export type SignalTier = "CRITICAL" | "HIGH" | "WATCHLIST" | "REJECT";
export type SourceFetchStatus = "success" | "unavailable" | "disabled" | "fallback";
export type SourceKind = "RSS" | "API" | "official" | "mock";

export interface NewsItem {
  id: string;
  title: string;
  summary: string;
  region: "UK" | "Türkiye" | "Dünya" | "USA" | "Europe" | "China";
  category: string;
  source: string;
  sourceTier?: SourceTier;
  sourceAuthorityReason?: string;
  sourceUrl?: string;
  url?: string;
  origin?: "live" | "mock" | "fallback";
  publishedAt: string;
  originalLanguage: Language;
  displayLanguage: Language;
  relevanceScore: number;
  impactScore: number;
  urgencyScore: number;
  sourceReliabilityScore: number;
  noiseScore: number;
  matchedInterests?: string[];
  whyShown?: string;
  portfolioRelevance?: PortfolioRelevance;
  relatedTickers?: string[];
  candidateTicker?: string;
  sourceCount?: number;
  duplicateOf?: string;
  finalScore?: number;
  classification?: Classification;
  signalConfidence?: number;
  signalTier?: SignalTier;
}

export interface MarketItem {
  symbol: string;
  name: string;
  value: string;
  change: number | null;
  source: string;
  updatedAt: string;
  status: "live" | "stale" | "unavailable";
}

export type ConfidenceBadge = "Very High Confidence" | "High Confidence" | "Medium Confidence" | "Low Confidence";
export type Sentiment = "Bullish" | "Moderately Bullish" | "Neutral" | "Moderately Bearish" | "Bearish";
export type CatalystType = "Analyst Upgrade" | "Analyst Downgrade" | "Earnings Beat" | "Earnings Miss" | "Earnings Report" | "Guidance Raise" | "Guidance Cut" | "Contract Win" | "Contract Loss" | "Partnership" | "Acquisition" | "Divestiture" | "Insider Buy" | "Insider Sell" | "Regulatory Approval" | "Regulatory Risk" | "SEC Investigation" | "Lawsuit" | "AI Infrastructure" | "Product Launch" | "Macro" | "Management Change" | "Capital Raise" | "Share Buyback" | "Dividend Change" | "Debt Issue" | "Bankruptcy Risk" | "Other";
export type SignalStrength = "Noise" | "Weak" | "Moderate" | "Strong" | "Major";

export interface PortfolioSignal {
  ticker: string;
  headline: string;
  impact: Impact;
  explanation: string;
  source: string;
  url?: string;
  relevanceType?: PortfolioRelevance;
  sourceCount?: number;
  convictionScore: number;
  priorityScore: number;
  sourceStrength?: string;
  relevanceScore: number;
  noiseScore: number;
  signalStrength: SignalStrength;
  diagnostics: {
    relevanceScore: number;
    noiseScore: number;
    priority: number;
    confidence: number;
    impact: number;
    sentimentScore: number;
    freshness: number;
    reliability: number;
    catalystType?: CatalystType;
    signalStrength: SignalStrength;
    reason?: string;
    sourceStrength?: string;
  };
  confidenceScore?: number;
  confidenceBadge?: ConfidenceBadge;
  sentiment?: Sentiment;
  catalystType?: CatalystType;
  impactScore?: number;
  freshnessScore?: number;
  sentimentMagnitude?: number;
}

export interface NorthstarVerdict {
  marketMood: "Risk-on" | "Neutral" | "Risk-off";
  portfolioRisk?: "Low" | "Medium" | "High";
  watchItem: string;
  actionBias: "Observe" | "Review" | "Reduce risk" | "Opportunity watch" | "Risk-on" | "Neutral" | "Risk-off" | "Very Risk-off";
  /** Phase 2: human-readable explanation of the portfolio risk level */
  riskReason?: string;
  /** Phase 2: human-readable reason for the action bias recommendation */
  actionBiasReason?: string;
  /** Phase 2: portfolio-specific action text referencing actual holdings */
  actionBiasAction?: string;
}

export interface NoiseSummary {
  rawItemsScanned: number;
  duplicatesCollapsed: number;
  lowValueIgnored: number;
  clickbaitIgnored: number;
  finalItemsShown: number;
  qualitySuppressed?: number;
  genericImpactIgnored?: number;
  lowAuthorityIgnored?: number;
  tickerMismatchIgnored?: number;
}

export interface EconomicEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  country: string;
  event: string;
  importance: "HIGH" | "MEDIUM" | "LOW";
  period: "Today" | "This week" | "Upcoming";
  source: string;
  sourceUrl?: string;
  updatedAt: string;
  status: "live" | "stale" | "unavailable";
  eventDate: string;
  timezone: "Europe/London";
  category: EconomicEventCategory;
}

export type EconomicEventCategory = "rates" | "inflation" | "growth" | "jobs" | "earnings" | "central-bank" | "energy" | "other";

export interface EconomicCalendarDiagnostics {
  providersAttempted?: number;
  rawEventsFound: number;
  rejectedStale: number;
  rejectedGuessed: number;
  rejectedMissingTimestamp: number;
  rejectedMock: number;
  rejectedDuplicates?: number;
  unavailableSources: number;
  finalShown: number;
}

export interface UserSettings {
  watchlist: string[];
  portfolioHoldings?: PortfolioHolding[];
  portfolio?: any; // Legacy field for migration
  regions: string[];
  countries: string[];
  sectors: string[];
  themes: string[];
  sourceStates?: Record<string, { enabled: boolean; priority: "High" | "Medium" | "Low" }>;
  language: "Turkish" | "English";
  density: "Minimal" | "Standard" | "Detailed";
  maxNewsPerSection: number;
  sportsEnabled: boolean;
  cryptoEnabled: boolean;
  turkeyEnabled: boolean;
  portfolioEnabled: boolean;
}

export interface PortfolioHolding {
  ticker: string;
  companyName?: string;
  weight: number;
  label?: string;
  assetClass?: "equity" | "cash" | "fund" | "crypto" | "other";
  costBasis?: number;
  thesis?: string;
  horizon?: "short" | "medium" | "long";
  conviction?: number;
  targetWeight?: number;
  maxWeight?: number;
}

export interface IntelligenceState {
  id: string;
  label: string;
  value: "Positive" | "Healthy" | "Neutral" | "Elevated" | "Negative" | "Rising";
}

export type ImpactDirection = "Positive" | "Negative" | "Neutral";
export type ImpactStrength = "Low" | "Medium" | "High" | "Critical";
export type TimeHorizon = "Immediate" | "Short Term" | "Medium Term" | "Long Term";
export type ImpactType = "Earnings" | "Macro" | "Regulatory" | "Geopolitical" | "Sector" | "Supply Chain" | "Competitive" | "Capital Markets";

export interface PortfolioImpactAlert {
  id: string;
  ticker: string;
  priority: "HIGH" | "CRITICAL";
  whatHappened: string;
  whyItMatters: string;
  portfolioImpact: string;
  whatToWatchNext: string;
  confidence: number;
  impactDirection: ImpactDirection;
  impactStrength: ImpactStrength;
  impactType: ImpactType;
  timeHorizon: TimeHorizon;
  score: number;
  impactScore: number;
  catalystPriority?: string;
  /** Phase 2.2: event classification and tier badge */
  executivePriority?: {
    tier: string;
    label: string;
    score: number;
    eventType: string;
  };
}

export interface WatchlistSignal {
  id: string;
  headline: string;
  whyItMatters: string;
  watchNext: string;
  confidence: number;
  impactScore: number;
  tier: "WATCHLIST";
  sources?: Array<{ name: string; url?: string }>;
  /** Phase 2: ticker this signal primarily relates to */
  ticker?: string;
  /** Phase 2: conviction score 0–100 */
  convictionScore?: number;
  /** Phase 2: Bullish / Neutral / Bearish */
  convictionLabel?: "Bullish" | "Neutral" | "Bearish";
}

export interface PortfolioDiagnosticItem {
  id: string;
  ticker: string;
  headline: string;
  reasonRejected: string;
  impactScore: number;
  confidenceScore: number;
}

export interface DailyBrief {
  id: string;
  date: string;
  title: string;
  summary: Array<{ whatHappened: string; whyItMatters: string; portfolioImpact: string; whatToWatchNext?: string; relatedTickers?: string[]; sources?: Array<{ name: string; url?: string }> }>;
  markets: MarketItem[];
  portfolioSignals: PortfolioSignal[];
  portfolioImpactAlerts?: PortfolioImpactAlert[];
  watchlistSignals?: WatchlistSignal[];
  portfolioDiagnostics?: PortfolioDiagnosticItem[];
  portfolioRadar?: PortfolioRadar;
  portfolioDecisions?: PortfolioDecision[];
  portfolioHealth?: PortfolioHealth;
  portfolioGuidance?: PortfolioGuidance;
  news: NewsItem[];
  events: EconomicEvent[];
  calendarDiagnostics?: EconomicCalendarDiagnostics;
  stats: { scanned: number; kept: number; ignored: number; mustKnow: number };
  /** Phase 2: overall briefing quality score 0–100 */
  briefingQuality?: number;
  generatedAt?: string;
  regionalNews?: Partial<Record<NewsItem["region"], NewsItem[]>>;
  verdict?: NorthstarVerdict;
  intelligenceStates?: IntelligenceState[];
  noiseSummary?: NoiseSummary;
  // Deprecated: replaced by structuredIntelligence
  narrativeBrief?: {
    portfolioMarkets: { text: string; sources: Array<{ name: string; url?: string }> };
    turkey: { text: string; sources: Array<{ name: string; url?: string }> };
    uk: { text: string; sources: Array<{ name: string; url?: string }> };
    world: { text: string; sources: Array<{ name: string; url?: string }> };
    sport?: { text: string; sources: Array<{ name: string; url?: string }> };
    crypto?: { text: string; sources: Array<{ name: string; url?: string }> };
  };
  structuredIntelligence?: StructuredIntelligenceSection[];
}

export type Decision = "DO_NOTHING" | "MONITOR" | "ADD_ON_WEAKNESS" | "REVIEW_THESIS" | "CONSIDER_TRIMMING" | "HIGH_PRIORITY_REVIEW";

export interface PortfolioDecision {
  id: string;
  ticker: string;
  companyName?: string;
  decision: Decision;
  decisionScore: number;
  confidence: number;
  reason: string;
  action: string;
  sourceHeadline?: string;
  catalystType?: CatalystType | string;
  affectedThesis?: string;
  triggers: string[];
  scanStatus?: string;
  filteredMentions?: number;
}

export interface PortfolioHealth {
  score: number;
  status: "Excellent" | "Good" | "Neutral" | "Weak" | "At Risk";
  concentrationWarnings: string[];
  explanation: string;
  portfolioHealthDebug?: {
    rawScore: number;
    concentrationScore: number;
    catalystScore: number;
    decisionScore: number;
    macroScore: number;
    capsApplied: string[];
    finalScore: number;
    settingsHash?: string;
    top1?: number;
    top3?: number;
  };
}

export interface PortfolioGuidance {
  primaryAction: string;
  secondaryOpportunity: string;
  primaryRisk: string;
  reviewRequired: string;
}

export interface PortfolioRadar {
  exposures: Array<{ label: string; weight: number; holdings: string[] }>;
  highestRiskToday?: string;
  highestOpportunityToday?: string;
  highestPortfolioRelevance?: string;
  hasRiskModel: boolean;
}

export interface SourceConfig {
  id: string;
  name: string;
  description: string;
  categories: string[];
  status: "Ready" | "Planned";
  type: "RSS" | "Public page" | "Official API" | "Filing";
  reliability: number;
}

export interface RawFeedItem {
  id: string;
  title: string;
  link: string;
  description: string;
  publishedAt: string;
  source?: string;
}

export interface SourceConnector {
  id: string;
  name: string;
  tier: SourceTier;
  fetchNews(): Promise<NewsItem[]>;
}

export interface SourceStatus {
  id: string;
  name: string;
  enabled: boolean;
  type: SourceKind;
  status: SourceFetchStatus;
  lastFetchTime: string;
  itemCount: number;
  error?: string;
}

export interface BriefGenerationResult {
  brief: DailyBrief;
  sourceStatuses: SourceStatus[];
  rawCount: number;
  filteredCount: number;
  mode: DataMode;
}

export interface StructuredIntelligenceItem {
  id: string;
  signal: string;
  whyItMatters: string;
  portfolioImpact: "Direct" | "Indirect" | "None";
  watchNext: string;
  confidence: number;
  tier?: Exclude<SignalTier, "REJECT">;
  sources?: Array<{ name: string; url?: string }>;
}

export interface StructuredIntelligenceSection {
  id: string;
  title: string;
  items: StructuredIntelligenceItem[];
}
