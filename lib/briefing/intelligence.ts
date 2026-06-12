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
      return null;
    }
    const negative = /down|lower|falls|sells|risk|pressure|cuts|misses|drop/i.test(item.title);
    const positive = /wins|growth|surge|raises|beats|contract|expands|higher|up|jumps/i.test(item.title);
    const strongPositive = /analyst upgrade|outperform|raised guidance|major contract win/i.test(item.title);
    const strongNegative = /insider selling|guidance cut|downgrade|sec investigation/i.test(item.title);

    let impact: Impact = "Neutral";
    if (strongNegative) {
      impact = "High Risk";
    } else if (strongPositive) {
      impact = "High Conviction";
    } else if (negative) {
      if ((item.impactScore ?? 0) >= 8 || (item.sourceCount ?? 1) >= 3 || (item.relevanceScore ?? 0) >= 8) {
        impact = "High Risk";
      } else {
        impact = "Bearish";
      }
    } else if (positive || item.category === "AI" || item.category === "Technology") {
      if ((item.impactScore ?? 0) >= 8 || (item.sourceCount ?? 1) >= 3 || (item.relevanceScore ?? 0) >= 8) {
        impact = "High Conviction";
      } else {
        impact = "Bullish";
      }
    }

    let sourceDiversity: "Original Source" | "Multiple Sources" | "Independent Sources" | "Widespread Coverage" = "Original Source";
    const sc = item.sourceCount ?? 1;
    if (sc >= 5) sourceDiversity = "Widespread Coverage";
    else if (sc >= 3) sourceDiversity = "Independent Sources";
    else if (sc >= 2) sourceDiversity = "Multiple Sources";

    let freshness = 75;
    if (item.publishedAt && item.publishedAt.includes("T")) {
       const hours = (Date.now() - new Date(item.publishedAt).getTime()) / (1000 * 60 * 60);
       if (hours <= 1) freshness = 100;
       else if (hours <= 4) freshness = 85;
       else if (hours <= 12) freshness = 60;
       else freshness = 40;
    }

    let sentimentScore = 5;
    if (strongPositive) sentimentScore = 9;
    else if (strongNegative) sentimentScore = 1;
    else if (positive) sentimentScore = 7;
    else if (negative) sentimentScore = 3;

    let dynamicImpact = 5;
    if (strongPositive || strongNegative) dynamicImpact = 9;
    else if (positive || negative) dynamicImpact = 7;
    if (new RegExp(`\\b${ticker}\\b`, "i").test(item.title)) dynamicImpact += 1;

    const relScore = item.sourceReliabilityScore ?? 8;
    const hash = item.title.split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const variance = (hash % 15) - 7;
    
    let sdScore = 25;
    if (sourceDiversity === "Widespread Coverage") sdScore = 100;
    else if (sourceDiversity === "Independent Sources") sdScore = 75;
    else if (sourceDiversity === "Multiple Sources") sdScore = 50;

    let convictionScore = Math.round((dynamicImpact * 4) + (sentimentScore * 3) + (relScore * 1.5) + ((sdScore / 10) * 1.5) + variance);
    convictionScore = Math.max(0, Math.min(100, convictionScore));

    let impactScoreWeight = 50;
    if (impact === "High Risk" || impact === "High Conviction") impactScoreWeight = 100;
    else if (impact === "Bullish" || impact === "Bearish") impactScoreWeight = 75;

    const priorityScore = Math.round((impactScoreWeight * 0.40) + (convictionScore * 0.30) + (sdScore * 0.15) + (freshness * 0.15));

    const diagnostics = {
      impact: dynamicImpact,
      sentiment: sentimentScore,
      diversity: sdScore / 10,
      freshness: freshness / 10,
      reliability: relScore
    };

    console.log(`Ticker: ${ticker}`);
    console.log(`Conviction: ${convictionScore}`);
    console.log(`Impact: ${dynamicImpact}`);
    console.log(`Sentiment: ${sentimentScore}`);
    console.log(`Freshness: ${freshness}`);
    console.log(`Diversity: ${sdScore}`);
    console.log(`Reliability: ${relScore}`);
    console.log(`PriorityScore: ${priorityScore}`);
    console.log(`--------------------------------------------------`);

    return { 
      ticker: ticker, 
      headline: item.title, 
      impact, 
      relevanceScore: item.relevanceScore, 
      explanation: `${item.portfolioRelevance} etki: ${item.whyShown ?? whyItMatters(item)}.`, 
      source: item.source, 
      url: item.url || item.sourceUrl, 
      relevanceType: item.portfolioRelevance, 
      sourceCount: item.sourceCount,
      convictionScore,
      priorityScore,
      sourceDiversity,
      diagnostics
    } as PortfolioSignal;
  }).filter((signal): signal is PortfolioSignal => signal !== null);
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
