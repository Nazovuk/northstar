import type { Classification, NewsItem, PortfolioRelevance, SourceTier } from "@/types";
import { headlineQualityRejectionReason } from "@/lib/filtering/headlineQuality";
import { resolveSourceTrust } from "@/lib/briefing/phase2Engine";

const sourceReliability: Record<SourceTier, number> = { official: 10, major: 8, specialist: 5, unknown: 3 };
const portfolioBoost: Record<PortfolioRelevance, number> = { Direct: 6, Sector: 3, Macro: 1, Noise: -5 };
const stopWords = new Set(["with", "from", "after", "amid", "over", "says", "will", "more", "what", "that", "this", "into", "için", "sonra", "gündemde", "haberleri", "latest", "news"]);
export function isClickbait(item: NewsItem): boolean {
  return Boolean(headlineQualityRejectionReason(item.title));
}

export function getSourceReliability(item: NewsItem, sourceStates?: Record<string, { enabled: boolean; priority: "High" | "Medium" | "Low" }>): number {
  let base = item.sourceTier ? sourceReliability[item.sourceTier] : item.sourceReliabilityScore;
  if (sourceStates && sourceStates[item.source]) {
    if (sourceStates[item.source].priority === "High") base += 2;
    if (sourceStates[item.source].priority === "Low") base -= 2;
  }
  return base;
}

export function calculateFinalScore(item: NewsItem, sourceStates?: Record<string, { enabled: boolean; priority: "High" | "Medium" | "Low" }>): number {
  return item.relevanceScore + item.impactScore + item.urgencyScore + getSourceReliability(item, sourceStates) +
    (item.portfolioRelevance ? portfolioBoost[item.portfolioRelevance] : 0) - item.noiseScore - (isClickbait(item) ? 7 : 0);
}

export function classifyScore(score: number): Classification {
  if (score >= 30) return "Must Know";
  if (score >= 23) return "Watch";
  if (score >= 16) return "Background";
  return "Ignore";
}

function tokens(item: NewsItem): Set<string> {
  const text = `${item.title} ${item.relatedTickers?.join(" ") ?? ""}`.toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}\s]/gu, "");
  return new Set(text.split(/\s+/).filter((word) => word.length > 3 && !stopWords.has(word)));
}

function similarity(a: NewsItem, b: NewsItem): number {
  const left = tokens(a);
  const right = tokens(b);
  const overlap = [...left].filter((token) => right.has(token)).length;
  const union = new Set([...left, ...right]).size;
  const entityMatch = ["iran", "fed", "trump", "ukraine", "israel", "tcmb", "boe", "amd", "dell", "unh"].some((entity) => left.has(entity) && right.has(entity));
  return union ? overlap / union + (entityMatch ? 0.18 : 0) : 0;
}

function cleanHeadlineScore(item: NewsItem, sourceStates?: Record<string, { enabled: boolean; priority: "High" | "Medium" | "Low" }>): number {
  // Phase 2: use resolveSourceTrust as primary quality signal for dedup winner selection
  const trustScore = resolveSourceTrust(item.source);
  return getSourceReliability(item, sourceStates) * 3 + (trustScore / 10) - item.noiseScore * 2 - Math.abs(item.title.length - 75) / 20 - (isClickbait(item) ? 10 : 0);
}

export function deduplicateNews(items: NewsItem[], sourceStates?: Record<string, { enabled: boolean; priority: "High" | "Medium" | "Low" }>): NewsItem[] {
  const clusters: NewsItem[][] = [];
  for (const item of items) {
    const cluster = clusters.find((candidate) => similarity(candidate[0], item) >= 0.34);
    if (cluster) cluster.push(item);
    else clusters.push([item]);
  }
  return clusters.map((cluster) => {
    const preferred = [...cluster].sort((a, b) => cleanHeadlineScore(b, sourceStates) - cleanHeadlineScore(a, sourceStates))[0];
    return {
      ...preferred,
      sourceReliabilityScore: Math.max(...cluster.map((item) => getSourceReliability(item, sourceStates))),
      sourceTier: cluster.some((item) => item.sourceTier === "official") ? "official"
        : cluster.some((item) => item.sourceTier === "major") ? "major"
          : cluster.some((item) => item.sourceTier === "specialist") ? "specialist" : "unknown",
      sourceCount: cluster.reduce((sum, item) => sum + (item.sourceCount ?? 1), 0),
      source: Array.from(new Set(cluster.flatMap((item) => item.source.split(" / ")))).slice(0, 4).join(" / "),
    };
  });
}

function explain(item: NewsItem, score: number): Pick<NewsItem, "matchedInterests" | "whyShown"> {
  const interests = Array.from(new Set([item.category, item.region, ...(item.relatedTickers ?? [])]));
  const reasons = [
    item.portfolioRelevance === "Direct" ? "Portföyü doğrudan etkiliyor" : null,
    item.portfolioRelevance === "Sector" ? "Portföy sektörünü etkiliyor" : null,
    item.sourceTier === "official" ? "Birincil resmi kaynak" : null,
    item.urgencyScore >= 7 ? "Zaman hassasiyeti yüksek" : null,
    item.impactScore >= 7 ? "Potansiyel etkisi yüksek" : null,
    (item.sourceCount ?? 1) > 1 ? `${item.sourceCount} kaynakta doğrulandı` : null,
  ].filter(Boolean);
  return { matchedInterests: interests, whyShown: reasons.join(" · ") || `İlgi alanlarıyla eşleşti · skor ${score}` };
}

export function filterAndScore(items: NewsItem[], sourceStates?: Record<string, { enabled: boolean; priority: "High" | "Medium" | "Low" }>): NewsItem[] {
  const enabledItems = items.filter(item => {
    if (sourceStates && sourceStates[item.source] && !sourceStates[item.source].enabled) return false;
    if (isClickbait(item)) return false;
    return true;
  });
  return deduplicateNews(enabledItems, sourceStates).map((item) => {
    const finalScore = calculateFinalScore(item, sourceStates);
    return { ...item, ...explain(item, finalScore), sourceReliabilityScore: getSourceReliability(item, sourceStates), finalScore, classification: classifyScore(finalScore) };
  }).sort((a, b) => (b.finalScore ?? 0) - (a.finalScore ?? 0));
}
