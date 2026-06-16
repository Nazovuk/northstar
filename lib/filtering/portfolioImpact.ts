import { portfolioWeightPoints } from "@/lib/briefing/portfolioWeights";
import type { CatalystType, NewsItem } from "@/types";

export type PortfolioEventPriority =
  | "Earnings"
  | "Guidance"
  | "Major contract"
  | "Product launch"
  | "M&A"
  | "Regulation"
  | "Capital raise"
  | "Analyst action"
  | "Ownership filing"
  | "Generic commentary";

export interface PortfolioImpactScore {
  impactScore: number;
  priority: PortfolioEventPriority;
  priorityRank: number;
  inputs: {
    portfolioHolding: number;
    watchlistHolding: number;
    earnings: number;
    guidance: number;
    productLaunch: number;
    majorContract: number;
    ma: number;
    regulation: number;
    analystAction: number;
    ownershipFiling: number;
    chainImpact: number;
    genericCommentary: number;
    weight: number;
  };
}

const priorityRank: Record<PortfolioEventPriority, number> = {
  Earnings: 1,
  Guidance: 2,
  "Major contract": 3,
  "Product launch": 4,
  "M&A": 5,
  Regulation: 6,
  "Capital raise": 7,
  "Analyst action": 8,
  "Ownership filing": 9,
  "Generic commentary": 10,
};

export function detectPortfolioEventPriority(text: string, catalystType?: CatalystType): PortfolioEventPriority {
  const haystack = `${text} ${catalystType ?? ""}`;
  if (/earnings|revenue|eps|q[1-4]|quarterly results|results|bilanço|Earnings Beat|Earnings Miss|Earnings Report/i.test(haystack)) return "Earnings";
  if (/guidance|outlook|forecast|raises guidance|cuts guidance|Guidance Raise|Guidance Cut/i.test(haystack)) return "Guidance";
  if (/contract|major deal|secures|awarded|order intake|defence order|defense order|navy deal|export contract|supplier|customer|supply chain|vendor|partner|deal|Contract Win|Contract Loss/i.test(haystack)) return "Major contract";
  if (/product launch|launches|unveils|new platform|mi400|clinical validation|validation of|published in|Product Launch/i.test(haystack)) return "Product launch";
  if (/acquisition|acquires|merger|buyout|takeover|divestiture|M&A|Acquisition|Divestiture/i.test(haystack)) return "M&A";
  if (/regulat|fda|approval|probe|investigation|lawsuit|doj|sec|bankruptcy|chapter 11|insolvency|ban|restriction|shutdown|fraud|delist|intervention|court|litigation|Regulatory/i.test(haystack)) return "Regulation";
  if (/capital raise|equity offering|secondary offering|debt issue|convertible|Capital Raise|Debt Issue/i.test(haystack)) return "Capital raise";
  if (/upgrade|downgrade|price target|target reset|initiates|rating|Analyst/i.test(haystack)) return "Analyst action";
  if (/fund|institutional|stake|shares|holding|position|13f|form 4|insider buy|insider sell|sells|buys|purchases|lowers|raises/i.test(haystack)) return "Ownership filing";
  return "Generic commentary";
}

export function calculatePortfolioImpactScore(item: NewsItem, ticker: string, watchlist: string[], catalystType?: CatalystType, weightPercent = 0): PortfolioImpactScore {
  const text = `${item.title} ${item.summary}`;
  const priority = detectPortfolioEventPriority(text, catalystType);
  const isPortfolioHolding = (item.portfolioRelevance === "Direct" || !item.portfolioRelevance) && Boolean(item.relatedTickers?.includes(ticker)) && watchlist.includes(ticker);
  const isWatchlistHolding = !isPortfolioHolding && Boolean(item.relatedTickers?.includes(ticker)) && watchlist.includes(ticker) && (item.portfolioRelevance === "Sector" || !item.portfolioRelevance);
  const isChainImpact = /supplier|customer|vendor|partner|supply chain|supply-chain|dependency|regulatory chain|sanction|export ban/i.test(text);
  const inputs = {
    portfolioHolding: isPortfolioHolding ? 40 : 0,
    watchlistHolding: isWatchlistHolding ? 20 : 0,
    earnings: priority === "Earnings" ? 20 : 0,
    guidance: priority === "Guidance" ? 20 : 0,
    productLaunch: priority === "Product launch" ? 15 : 0,
    majorContract: priority === "Major contract" ? 15 : 0,
    ma: priority === "M&A" ? 15 : 0,
    regulation: priority === "Regulation" ? 15 : 0,
    analystAction: priority === "Analyst action" ? 5 : 0,
    ownershipFiling: priority === "Ownership filing" ? 2 : 0,
    chainImpact: isChainImpact ? 15 : 0,
    genericCommentary: priority === "Generic commentary" ? 0 : 0,
    weight: isPortfolioHolding ? portfolioWeightPoints(weightPercent) : 0,
  };
  const impactScore = Math.max(0, Math.min(100, Object.values(inputs).reduce((sum, value) => sum + value, 0)));
  return { impactScore, priority, priorityRank: priorityRank[priority], inputs };
}

export function materialCatalystRejectionReason(score: PortfolioImpactScore): string | undefined {
  if (score.impactScore >= 60) return undefined;
  if (score.priority === "Ownership filing") return "minor ownership filing below materiality threshold";
  if (score.priority === "Analyst action") return "passive analyst commentary below materiality threshold";
  if (score.priority === "Generic commentary") return "generic commentary with no portfolio materiality";
  if (score.impactScore < 50) return "impact score below materiality threshold";
  return undefined;
}

export function isPortfolioValuationRelevantDailyFlow(item: NewsItem): boolean {
  const text = `${item.title} ${item.summary}`;
  if (/micro-cap|penny stock|small-cap earnings date|earnings date|conference presentation|webcast|shareholder alert|class action reminder|generic pr|choice awards|best new product|award winner|world cup|sickies/i.test(text)) return false;
  if (item.portfolioRelevance === "Direct" || item.portfolioRelevance === "Sector") return true;
  return /macro|rates|inflation|central bank|fed|boe|tcmb|energy|oil|gas|geopolitic|war|sanction|tariff|ai infrastructure|semiconductor|gpu|data cent|defence|defense/i.test(text);
}
