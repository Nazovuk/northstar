import type { NewsItem } from "@/types";

export interface SourceAuthority {
  registryTier: 1 | 2 | 3 | "reject" | "unknown";
  tier: NonNullable<NewsItem["sourceTier"]>;
  score: number;
  reason: string;
}

const official = /sec\b|fed\b|federal reserve|bank of england|boe\b|ecb\b|tcmb|bist|kap\b|gov\.uk|investor relations/i;
const tier1 = /reuters|bloomberg|(^|[/·]\s*)financial times($|\s*[/·])|ft\.com|wall street journal|wsj|associated press|ap news|the economist|anadolu ajansı|anadolu agency|dünya|ekonomim/i;
const tier2 = /marketwatch|investing\.com|cnbc|barron'?s|bbc|the guardian|the independent|the times|cnn\b|sky news|nikkei|business standard|the economic times|politico|business wire|globenewswire|pr newswire|cnn türk|foreks/i;
const tier3 = /seeking alpha|yahoo finance|motley fool|marketbeat|zacks|proactive/i;
const rejected = /tradingview|stocktwits|community posts?|community analysis|forum|user analysis|user-generated|social commentary|trade idea/i;

export function sourceAuthority(source: string): SourceAuthority {
  if (rejected.test(source)) return { registryTier: "reject", tier: "unknown", score: 0, reason: "community, forum, or user-generated source" };
  if (official.test(source)) return { registryTier: 1, tier: "official", score: 10, reason: "Tier 1 official or primary source" };
  if (tier1.test(source)) return { registryTier: 1, tier: "major", score: 9, reason: "Tier 1 institutional editorial source" };
  if (tier2.test(source)) return { registryTier: 2, tier: "major", score: 8, reason: "Tier 2 established financial or news source" };
  if (tier3.test(source)) return { registryTier: 3, tier: "specialist", score: 5, reason: "Tier 3 specialist, syndicated, or opinion-prone source" };
  return { registryTier: "unknown", tier: "unknown", score: 3, reason: "publisher is not present in the source registry" };
}

export function isRejectedSource(source: string): boolean {
  return sourceAuthority(source).registryTier === "reject";
}
