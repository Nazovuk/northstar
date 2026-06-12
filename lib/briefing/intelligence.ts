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
  return (settings.watchlist || []).map((ticker) => {
    const candidates = items.filter((item) => item.relatedTickers?.includes(ticker) && item.portfolioRelevance !== "Noise")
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
      const mockFallback = fallback.find((signal) => signal.ticker === ticker);
      if (mockFallback) return mockFallback;
      return {
        ticker: ticker,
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
    return { ticker: ticker, headline: item.title, impact, relevanceScore: item.relevanceScore, explanation: `${item.portfolioRelevance} etki: ${item.whyShown ?? whyItMatters(item)}.`, source: item.source, url: item.url || item.sourceUrl, relevanceType: item.portfolioRelevance, sourceCount: item.sourceCount };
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

function buildTurkishNarrative(section: "Portfolio" | "Türkiye" | "UK" | "Dünya" | "Kripto" | "Spor", items: NewsItem[]): string {
  const categories = Array.from(new Set(items.map((i) => i.category)));
  const tickers = Array.from(new Set(items.flatMap((i) => i.relatedTickers || []))).join(" ve ");

  if (section === "Portfolio") {
    if (tickers) {
      return `Portföy tarafında ${tickers} haber akışı piyasa gündeminde öne çıkıyor. Kısa vadede oynaklık sürse de ana izleme konusu bu gelişmelerin hisse fiyatlamalarına olası etkileridir.`;
    }
    if (categories.includes("Geopolitics")) {
      return "Portföy tarafında jeopolitik gelişmeler ve enerji piyasalarındaki haber akışı izleniyor. Bu durum risk iştahı ve güvenli liman varlıkları üzerinde etkili olabilir.";
    }
    return "Portföy ve piyasalar tarafında öne çıkan haber akışı, risk iştahının mevcut durumunu yansıtıyor. Kısa vadede oynaklık sürse de ana izleme konusu sektör dinamiklerindeki değişimlerdir.";
  }

  if (section === "Türkiye") {
    if (categories.includes("Politics")) {
      return "Türkiye tarafında iç siyaset akışı ve politika yapıcıların açıklamaları öne çıkıyor. Kur, faiz beklentileri ve BIST açısından piyasa yönü bu gelişmelere bağlı olarak şekillenebilir.";
    }
    return "Türkiye tarafında makroekonomik veriler ve finansal gelişmeler izleniyor. Kur, faiz beklentileri ve bankacılık hisseleri açısından piyasa yönü hâlâ hassas.";
  }

  if (section === "UK") {
    if (categories.includes("Politics")) {
      return "UK tarafında siyasi gelişmeler ve seçim dinamikleri dikkat çekiyor. Hükümet harcamaları ve politik baskılar piyasa güvenini etkileyebilir.";
    }
    return "UK tarafında büyüme verilerindeki zayıflama ve makro görünüm öne çıkıyor. BOE beklentileri ve sterlin fiyatlaması açısından bu gelişmeler yakından izlenmeli.";
  }

  if (section === "Dünya") {
    if (categories.includes("Geopolitics")) {
      return "Küresel tarafta jeopolitik başlıklar ve bölge içi dinamikler öne çıkıyor. Risk iştahı, enerji fiyatları ve küresel varlık fiyatlamaları üzerinde kısa vadeli etkiler beklenebilir.";
    }
    return "Küresel piyasalarda makro dinamikler ve büyüme verileri takip ediliyor. Merkez bankası beklentileri ve küresel risk iştahı açısından önemli sinyaller barındırıyor.";
  }

  if (section === "Kripto") {
    return "Kripto ekosisteminde regülasyon ve teknoloji odaklı gelişmeler fiyatlama üzerinde belirleyici olabilir.";
  }

  if (section === "Spor") {
    return "Spor dünyasında lig dinamikleri ve kulüplerin idari gelişmeleri gündemde öne çıkıyor.";
  }

  return "Bugün bu başlık altında güçlü ve karar etkisi yüksek bir sinyal görünmüyor.";
}

export function generateNarrativeBrief(items: NewsItem[], settings: UserSettings): { portfolioMarkets: { text: string; sources: Array<{ name: string; url?: string }> }; turkey: { text: string; sources: Array<{ name: string; url?: string }> }; uk: { text: string; sources: Array<{ name: string; url?: string }> }; world: { text: string; sources: Array<{ name: string; url?: string }> }; sport?: { text: string; sources: Array<{ name: string; url?: string }> }; crypto?: { text: string; sources: Array<{ name: string; url?: string }> } } {
  const fallback = "Bugün bu başlık altında güçlü ve karar etkisi yüksek bir sinyal görünmüyor.";

  const generateParagraph = (section: "Portfolio" | "Türkiye" | "UK" | "Dünya" | "Kripto" | "Spor", condition: (item: NewsItem) => boolean) => {
    const candidates = items.filter(condition).sort((a, b) => (b.finalScore ?? 0) - (a.finalScore ?? 0));
    const topItems = dedupeSimilarTitles(candidates).slice(0, 2);
    
    if (topItems.length === 0) return { text: fallback, sources: [] };
    
    const text = buildTurkishNarrative(section, topItems);
    const sources = topItems.map((i) => ({ name: cleanNarrativeText(i.source), url: i.url || i.sourceUrl }));
    
    return { text, sources };
  };

  const portfolioMarkets = generateParagraph("Portfolio", (i) => i.portfolioRelevance === "Direct" || i.category === "Markets");
  const turkey = generateParagraph("Türkiye", (i) => i.region === "Türkiye" && i.portfolioRelevance !== "Direct");
  const uk = generateParagraph("UK", (i) => i.region === "UK" && i.portfolioRelevance !== "Direct");
  const world = generateParagraph("Dünya", (i) => i.region === "Dünya" && i.portfolioRelevance !== "Direct");

  const result: any = { portfolioMarkets, turkey, uk, world };

  if (settings.sportsEnabled) {
    const sport = generateParagraph("Spor", (i) => i.category === "Sports" || i.category === "Football" || i.category === "Formula 1");
    if (sport.sources.length > 0) result.sport = sport;
  }
  
  if (settings.cryptoEnabled) {
    const crypto = generateParagraph("Kripto", (i) => i.category === "Crypto");
    if (crypto.sources.length > 0) result.crypto = crypto;
  }

  return result;
}
