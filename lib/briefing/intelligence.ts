import type { Impact, MarketTicker, NewsItem, NorthstarVerdict, PortfolioSignal, UserSettings } from "@/types";

const priority = (item: NewsItem) => item.portfolioRelevance === "Direct" ? 0 : item.category === "Markets" ? 1 : item.region === "UK" ? 2 : item.region === "Türkiye" ? 3 : 4;

function whyItMatters(item: NewsItem): string {
  if (item.portfolioRelevance === "Direct") return "İlgili hisse için kısa vadeli fiyatlama ve haber akışı riskini artırır.";
  if (item.category === "Geopolitics" || item.category === "Politics") return "Enerji fiyatları, savunma hisseleri ve risk primi açısından önemlidir.";
  if (item.region === "UK") return "Sterlin, BOE beklentileri ve UK varlık fiyatlaması açısından izlenmeli.";
  if (item.region === "Türkiye") return "Kur, faiz beklentileri ve BIST fiyatlaması üzerinde etkili olabilir.";
  if (item.category === "Markets" || item.category === "Macro") return "Risk iştahı, enerji fiyatları ve endeks yönü üzerinde kısa vadeli etkisi olabilir.";
  return "Küresel risk görünümünü değiştirebileceği için yakından izlenmeli.";
}

export function generateSummary(items: NewsItem[], max = 7): Array<{ whatHappened: string; whyItMatters: string; portfolioImpact: string }> {
  const sorted = [...items].sort((a, b) => priority(a) - priority(b) || (b.finalScore ?? 0) - (a.finalScore ?? 0));
  const selected: NewsItem[] = [];
  const buckets = [
    (item: NewsItem) => item.portfolioRelevance === "Direct",
    (item: NewsItem) => item.category === "Markets" && item.portfolioRelevance !== "Direct",
    (item: NewsItem) => item.region === "UK",
    (item: NewsItem) => item.region === "Türkiye",
    (item: NewsItem) => item.region === "Dünya",
  ];
  for (const matches of buckets) {
    const candidate = sorted.find((item) => matches(item) && !selected.includes(item));
    if (candidate) selected.push(candidate);
  }
  for (const item of sorted) {
    if (selected.length >= max) break;
    const repeatsTicker = item.relatedTickers?.some((ticker) => selected.some((chosen) => chosen.relatedTickers?.includes(ticker)));
    if (!selected.includes(item) && !repeatsTicker) selected.push(item);
  }
  return selected.slice(0, max).map((item) => ({
    whatHappened: item.title,
    whyItMatters: whyItMatters(item),
    portfolioImpact: item.portfolioRelevance === "Direct" ? `Direct risk pressure via ${item.relatedTickers?.join(", ")}` : "Indirect risk pressure",
    sources: [{ name: item.source, url: item.url || item.sourceUrl }]
  }));
}

export function generatePortfolioSignals(items: NewsItem[], settings: UserSettings, fallback: PortfolioSignal[]): PortfolioSignal[] {
  return settings.portfolio.map((p) => {
    const candidates = items.filter((item) => item.relatedTickers?.includes(p.ticker) && item.portfolioRelevance !== "Noise")
      .sort((a, b) => {
        const aLive = a.origin === "live" ? 1 : 0;
        const bLive = b.origin === "live" ? 1 : 0;
        if (aLive !== bLive) return bLive - aLive;

        const aRel = a.portfolioRelevance === "Direct" ? 3 : a.portfolioRelevance === "Sector" ? 2 : 1;
        const bRel = b.portfolioRelevance === "Direct" ? 3 : b.portfolioRelevance === "Sector" ? 2 : 1;
        if (aRel !== bRel) return bRel - aRel;

        return (b.finalScore ?? 0) - (a.finalScore ?? 0);
      });
    const item = candidates[0];
    if (!item) {
      const mockFallback = fallback.find((signal) => signal.ticker === p.ticker);
      if (mockFallback) return mockFallback;
      return {
        ticker: p.ticker,
        headline: "No recent live source found",
        impact: "Neutral",
        relevanceScore: 0,
        explanation: "Canlı haber taramasında son 7 güne ait doğrudan ilişkili bir haber veya sinyal bulunamadı.",
        source: "System",
        relevanceType: "Noise",
        sourceCount: 0
      };
    }
    const negative = /down|lower|falls|sells|risk|pressure|cuts|misses|drop/i.test(item.title);
    const positive = /wins|growth|surge|raises|beats|contract|expands|higher/i.test(item.title);
    const impact: Impact = negative ? "Negative" : positive || item.category === "AI" || item.category === "Technology" ? "Positive" : "Neutral";
    return { ticker: p.ticker, headline: item.title, impact, relevanceScore: item.relevanceScore, explanation: `${item.portfolioRelevance} etki: ${item.whyShown ?? whyItMatters(item)}.`, source: item.source, url: item.url || item.sourceUrl, relevanceType: item.portfolioRelevance, sourceCount: item.sourceCount };
  }).filter((signal): signal is PortfolioSignal => Boolean(signal));
}

export function generateVerdict(items: NewsItem[], markets: MarketTicker[]): NorthstarVerdict {
  const marketAverage = markets.reduce((sum, market) => sum + market.change, 0) / markets.length;
  const highRisk = items.filter((item) => item.classification === "Must Know" && (item.portfolioRelevance === "Direct" || item.category === "Markets")).length;
  const marketMood = marketAverage > 0.35 ? "Risk-on" : marketAverage < -0.35 ? "Risk-off" : "Neutral";
  const portfolioRisk = highRisk >= 3 ? "High" : highRisk >= 1 ? "Medium" : "Low";
  const watch = items.find((item) => item.classification === "Must Know") ?? items[0];
  const actionBias = portfolioRisk === "High" || marketMood === "Risk-off" ? "Reduce risk" : marketMood === "Risk-on" ? "Opportunity watch" : highRisk ? "Review" : "Observe";
  return { marketMood, portfolioRisk, watchItem: watch ? `${watch.title}: ${whyItMatters(watch)}.` : "No material signal detected.", actionBias };
}

export function generateNarrativeBrief(items: NewsItem[], settings: UserSettings): { portfolioMarkets: { text: string; sources: Array<{ name: string; url?: string }> }; turkey: { text: string; sources: Array<{ name: string; url?: string }> }; uk: { text: string; sources: Array<{ name: string; url?: string }> }; world: { text: string; sources: Array<{ name: string; url?: string }> }; sport?: { text: string; sources: Array<{ name: string; url?: string }> }; crypto?: { text: string; sources: Array<{ name: string; url?: string }> } } {
  const fallback = "Bugün bu başlık altında güçlü ve karar etkisi yüksek bir sinyal görünmüyor.";
  
  const generateParagraph = (condition: (item: NewsItem) => boolean, template: string) => {
    const candidates = items.filter(condition).sort((a, b) => (b.finalScore ?? 0) - (a.finalScore ?? 0));
    if (!candidates.length) return { text: fallback, sources: [] };
    const top = candidates[0];
    const second = candidates[1];
    let paragraph = `${template} ${top.title}. ${top.summary}`;
    const sources = [{ name: top.source, url: top.url || top.sourceUrl }];
    if (second && second.title !== top.title) {
      paragraph += ` Ayrıca ${second.title.toLowerCase()} konusu da yakından izleniyor.`;
      sources.push({ name: second.source, url: second.url || second.sourceUrl });
    }
    return { text: paragraph, sources };
  };

  const portfolioMarkets = generateParagraph(
    (i) => i.portfolioRelevance === "Direct" || i.category === "Markets", 
    "Portföy tarafında izlenmesi gereken nokta,"
  );
  
  const turkey = generateParagraph(
    (i) => i.region === "Türkiye" && i.portfolioRelevance !== "Direct", 
    "Türkiye gündeminde fiyatlama etkisi yaratabilecek başlık,"
  );

  const uk = generateParagraph(
    (i) => i.region === "UK" && i.portfolioRelevance !== "Direct", 
    "UK tarafında makro görünümü etkileyen unsur,"
  );

  const world = generateParagraph(
    (i) => i.region === "Dünya" && i.portfolioRelevance !== "Direct", 
    "Piyasa açısından ana sinyal,"
  );

  const result: any = { portfolioMarkets, turkey, uk, world };

  if (settings.sportsEnabled) {
    result.sport = generateParagraph((i) => i.category === "Sports" || i.category === "Football" || i.category === "Formula 1", "Spor dünyasında öne çıkan gelişme,");
  }
  
  if (settings.cryptoEnabled) {
    result.crypto = generateParagraph((i) => i.category === "Crypto", "Kripto varlıklar tarafında ana odak,");
  }

  return result;
}
