import type { Impact, MarketTicker, NewsItem, NorthstarVerdict, PortfolioSignal, UserSettings, CatalystType, Sentiment, ConfidenceBadge } from "@/types";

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
    if (!item) return null;

    const t = item.title.toLowerCase();

    // 1. Determine Catalyst Type (first match wins)
    let catalystType: CatalystType = "Other";
    let matchingReason = "None";
    if (/earnings|q[1-4]|revenue|eps/i.test(t)) { catalystType = "Earnings"; matchingReason = "Earnings keyword"; }
    else if (/raises guidance|guidance raise|outlook raised/i.test(t)) { catalystType = "Guidance Raise"; matchingReason = "Guidance raised"; }
    else if (/cuts guidance|lowers guidance|outlook cut/i.test(t)) { catalystType = "Guidance Cut"; matchingReason = "Guidance cut"; }
    else if (/analyst upgrade|upgrades to|outperform/i.test(t)) { catalystType = "Analyst Upgrade"; matchingReason = "Analyst upgrade"; }
    else if (/analyst downgrade|downgrades to|underperform/i.test(t)) { catalystType = "Analyst Downgrade"; matchingReason = "Analyst downgrade"; }
    else if (/insider buying|insider purchase/i.test(t)) { catalystType = "Insider Buy"; matchingReason = "Insider buy"; }
    else if (/insider selling|insider sale/i.test(t)) { catalystType = "Insider Sell"; matchingReason = "Insider sell"; }
    else if (/contract win|secures contract|awarded/i.test(t)) { catalystType = "Contract Win"; matchingReason = "Contract win"; }
    else if (/contract loss|loses contract/i.test(t)) { catalystType = "Contract Loss"; matchingReason = "Contract loss"; }
    else if (/acquisition|acquires|merger/i.test(t)) { catalystType = "Acquisition"; matchingReason = "Acquisition"; }
    else if (/sec investigation|lawsuit|sued/i.test(t)) { catalystType = "Legal"; matchingReason = "Legal issue"; }
    else if (/ai infrastructure|ai accelerator|ai server/i.test(t)) { catalystType = "AI Infrastructure"; matchingReason = "AI thematic"; }

    // 2. Determine Sentiment (Direction)
    let sentiment: Sentiment = "Neutral";
    let sentimentScore = 5; // 0-10 scale mapped internally
    if (catalystType === "Guidance Raise" || catalystType === "Analyst Upgrade" || catalystType === "Contract Win" || catalystType === "Insider Buy") {
      sentiment = "Bullish";
      sentimentScore = 9;
    } else if (catalystType === "Guidance Cut" || catalystType === "Analyst Downgrade" || catalystType === "Contract Loss" || catalystType === "Insider Sell" || catalystType === "Legal") {
      sentiment = "Bearish";
      sentimentScore = 1;
    } else if (/wins|growth|surge|beats|higher|up|jumps|ai/i.test(t)) {
      sentiment = "Moderately Bullish";
      sentimentScore = 7;
      matchingReason = "Positive keywords";
    } else if (/down|lower|falls|sells|risk|pressure|misses|drop/i.test(t)) {
      sentiment = "Moderately Bearish";
      sentimentScore = 3;
      matchingReason = "Negative keywords";
    } else if (catalystType === "Other") {
      matchingReason = "Direct Ticker Match";
    }

    // 3. Evaluate Source Factors (Diversity, Freshness, Reliability)
    const sc = item.sourceCount ?? 1;
    let sourceDiversity: "Original Source" | "Multiple Sources" | "Independent Sources" | "Widespread Coverage" = "Original Source";
    let diversityScore = 2.5; // Out of 10
    if (sc >= 5) { sourceDiversity = "Widespread Coverage"; diversityScore = 10; }
    else if (sc >= 3) { sourceDiversity = "Independent Sources"; diversityScore = 7.5; }
    else if (sc >= 2) { sourceDiversity = "Multiple Sources"; diversityScore = 5; }

    let freshness = 7.5; // Out of 10
    if (item.publishedAt && item.publishedAt.includes("T")) {
       const hours = (Date.now() - new Date(item.publishedAt).getTime()) / (1000 * 60 * 60);
       if (hours <= 1) freshness = 10;
       else if (hours <= 4) freshness = 8.5;
       else if (hours <= 12) freshness = 6.0;
       else freshness = 4.0;
    }

    const reliabilityScore = (item.sourceReliabilityScore ?? 8) / 10 * 10; // ensure 0-10 scale

    // 4. Calculate Confidence (Trust Level)
    const confidenceScore = Math.round((reliabilityScore * 5) + (diversityScore * 3) + (freshness * 2));
    let confidenceBadge: ConfidenceBadge = "Medium Confidence";
    if (confidenceScore >= 85) confidenceBadge = "Very High Confidence";
    else if (confidenceScore >= 70) confidenceBadge = "High Confidence";
    else if (confidenceScore <= 40) confidenceBadge = "Low Confidence";

    // 5. Calculate Impact (Scale of change)
    let dynamicImpact = 5;
    if (sentiment === "Bullish" || sentiment === "Bearish") dynamicImpact = 9;
    else if (sentiment === "Moderately Bullish" || sentiment === "Moderately Bearish") dynamicImpact = 7;
    if (new RegExp(`\\b${ticker}\\b`, "i").test(t)) dynamicImpact += 1;
    dynamicImpact = Math.min(10, dynamicImpact);

    // Legacy Support Variables
    let legacyImpact: Impact = "Neutral";
    if (sentiment === "Bullish") legacyImpact = "High Conviction";
    else if (sentiment === "Bearish") legacyImpact = "High Risk";
    else if (sentiment === "Moderately Bullish") legacyImpact = "Bullish";
    else if (sentiment === "Moderately Bearish") legacyImpact = "Bearish";
    const legacyImpactScore = dynamicImpact;

    // 6. Calculate Priority Score (How critical is this?)
    // Priority depends on Impact, Confidence, and absolute Magnitude of Sentiment
    const sentimentMagnitude = Math.abs(sentimentScore - 5) * 2; // scale of 0 to 8
    const priorityScore = Math.round((dynamicImpact * 4) + (confidenceScore * 0.3) + (sentimentMagnitude * 1.5) + (diversityScore * 1.5) + (freshness * 1.5));

    console.log(`Ticker: ${ticker}`);
    console.log(`PriorityScore: ${priorityScore}`);
    console.log(`Confidence: ${confidenceScore} (${confidenceBadge})`);
    console.log(`Impact: ${dynamicImpact}`);
    console.log(`Sentiment: ${sentimentScore} (${sentiment})`);
    console.log(`Freshness: ${freshness}`);
    console.log(`Diversity: ${diversityScore}`);
    console.log(`Reliability: ${reliabilityScore}`);
    console.log(`Catalyst: ${catalystType}`);
    console.log(`--------------------------------------------------`);

    const diagnostics = {
      impact: dynamicImpact,
      sentimentScore: sentimentScore, // using sentimentScore instead of sentiment
      diversity: diversityScore,
      freshness: freshness,
      reliability: reliabilityScore,
      priority: priorityScore,
      confidence: confidenceScore,
      catalystType,
      matchingReason
    };

    return { 
      ticker: ticker, 
      headline: item.title, 
      impact: legacyImpact, // legacy 
      relevanceScore: item.relevanceScore, 
      explanation: `${item.portfolioRelevance} etki: ${item.whyShown ?? whyItMatters(item)}.`, 
      source: item.source, 
      url: item.url || item.sourceUrl, 
      relevanceType: item.portfolioRelevance, 
      sourceCount: item.sourceCount,
      convictionScore: confidenceScore, // legacy backward compat
      priorityScore,
      sourceDiversity,
      diagnostics,
      confidenceScore,
      confidenceBadge,
      sentiment,
      catalystType,
      impactScore: legacyImpactScore,
      freshnessScore: freshness,
      sentimentMagnitude
    } as PortfolioSignal;
  }).filter((signal): signal is PortfolioSignal => signal !== null)
  .sort((a, b) => {
    if (a.priorityScore !== b.priorityScore) return b.priorityScore - a.priorityScore;
    if ((a.impactScore ?? 0) !== (b.impactScore ?? 0)) return (b.impactScore ?? 0) - (a.impactScore ?? 0);
    if ((a.freshnessScore ?? 0) !== (b.freshnessScore ?? 0)) return (b.freshnessScore ?? 0) - (a.freshnessScore ?? 0);
    const aDiv = a.diagnostics?.diversity ?? 0;
    const bDiv = b.diagnostics?.diversity ?? 0;
    if (aDiv !== bDiv) return bDiv - aDiv;
    return (b.confidenceScore ?? 0) - (a.confidenceScore ?? 0);
  });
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
