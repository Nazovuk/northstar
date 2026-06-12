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

    // SECTION 2, 4, 5, 6, 7 - Catalyst & Sentiment Score Pipeline
    let catalystType: CatalystType = "Other";
    let baseScore = 0;
    let reasons: string[] = [];

    // Base Catalysts
    if (/bankruptcy/i.test(t)) { catalystType = "Other"; baseScore = -10; reasons.push("Bankruptcy risk"); }
    else if (/sec investigation|probe/i.test(t)) { catalystType = "Regulatory"; baseScore = -9; reasons.push("SEC investigation"); }
    else if (/raises guidance|guidance raise|outlook raised/i.test(t)) { catalystType = "Guidance Raise"; baseScore = 8; reasons.push("Guidance raise"); }
    else if (/cuts guidance|lowers guidance|outlook cut|guidance cut/i.test(t)) { catalystType = "Guidance Cut"; baseScore = -8; reasons.push("Guidance cut"); }
    else if (/earnings beat|beats estimates/i.test(t)) { catalystType = "Earnings"; baseScore = 8; reasons.push("Earnings beat"); }
    else if (/earnings miss|misses estimates/i.test(t)) { catalystType = "Earnings"; baseScore = -8; reasons.push("Earnings miss"); }
    else if (/record revenue/i.test(t)) { catalystType = "Earnings"; baseScore = 7; reasons.push("Record revenue"); }
    else if (/analyst upgrade|upgrades to|outperform|buy rating|initiates.*outperform/i.test(t)) { catalystType = "Analyst Upgrade"; baseScore = 7; reasons.push("Analyst upgrade/outperform"); }
    else if (/analyst downgrade|downgrades to|underperform|price target cut/i.test(t)) { catalystType = "Analyst Downgrade"; baseScore = -7; reasons.push("Analyst downgrade/price target cut"); }
    else if (/maintains buy/i.test(t)) { catalystType = "Analyst Upgrade"; baseScore = 4; reasons.push("Maintains buy"); }
    else if (/contract win|secures contract|awarded/i.test(t)) { catalystType = "Contract Win"; baseScore = 8; reasons.push("Contract win"); }
    else if (/contract loss|loses contract/i.test(t)) { catalystType = "Contract Loss"; baseScore = -8; reasons.push("Contract loss"); }
    else if (/regulatory approval|fda approval/i.test(t)) { catalystType = "Regulatory"; baseScore = 8; reasons.push("Regulatory approval"); }
    else if (/regulatory risk|blocked/i.test(t)) { catalystType = "Regulatory"; baseScore = -8; reasons.push("Regulatory risk"); }
    else if (/lawsuit|sued/i.test(t)) { catalystType = "Legal"; baseScore = -7; reasons.push("Lawsuit"); }
    else if (/insider buy|director buys/i.test(t)) { catalystType = "Insider Buy"; baseScore = 6; reasons.push("Insider buy"); }
    else if (/insider sell|sell.*shares|dump.*shares|sales by/i.test(t) && /ceo|cfo|director|founder|executive|silver lake|egon durban|insider/i.test(t)) { 
        catalystType = "Insider Sell"; baseScore = -5; reasons.push("Insider sell"); 
        if (/large|million|billion|\$4\.\d+m/i.test(t)) { baseScore -= 2; reasons.push("Large insider sell"); }
        if (/ceo|cfo/i.test(t)) { baseScore -= 2; reasons.push("CEO/CFO sell"); }
    }
    else if (/major partnership/i.test(t)) { catalystType = "Partnership"; baseScore = 6; reasons.push("Major partnership"); }
    else if (/major investment/i.test(t)) { catalystType = "Other"; baseScore = 6; reasons.push("Major investment"); }
    else if (/product launch|launches/i.test(t)) { catalystType = "Product Launch"; baseScore = 5; reasons.push("Product launch"); }
    else if (/acquisition|acquires|merger/i.test(t)) { catalystType = "Acquisition"; baseScore = 4; reasons.push("Acquisition"); }
    else if (/divestiture|spins off/i.test(t)) { catalystType = "Divestiture"; baseScore = 0; reasons.push("Divestiture"); }
    else if (/restructuring|layoffs/i.test(t)) { catalystType = "Other"; baseScore = -3; reasons.push("Restructuring"); }
    else if (/(inflation|interest rates|cpi) (drops|cools|falls)/i.test(t)) { catalystType = "Macro"; baseScore = 4; reasons.push("Macro positive"); }
    else if (/(inflation|interest rates|cpi) (rises|hotter|jumps)/i.test(t)) { catalystType = "Macro"; baseScore = -4; reasons.push("Macro negative"); }
    
    // Earnings edge cases
    if (catalystType === "Earnings" || /earnings/i.test(t)) {
      if (!reasons.some(r => r.includes("beat") || r.includes("miss"))) {
        if (/revenue up|growth/i.test(t)) {
          if (/guidance cut/i.test(t)) { catalystType = "Guidance Cut"; baseScore = -2; reasons.push("Revenue up but guidance cut"); }
          else { baseScore = 3; reasons.push("Earnings revenue growth"); }
        } else if (/revenue down|miss/i.test(t)) {
          if (/guidance raise/i.test(t)) { catalystType = "Guidance Raise"; baseScore = 2; reasons.push("Revenue down but guidance raised"); }
          else { baseScore = -3; reasons.push("Earnings revenue decline"); }
        }
      }
    }

    // Contextual Modifiers
    let modifierScore = 0;
    if (/record/i.test(t)) { modifierScore += 2; reasons.push("record"); }
    if (/accelerating/i.test(t)) { modifierScore += 2; reasons.push("accelerating"); }
    if (/expansion/i.test(t)) { modifierScore += 1; reasons.push("expansion"); }
    if (/raised target/i.test(t)) { modifierScore += 2; reasons.push("raised target"); }
    if (/outperform/i.test(t) && !reasons.includes("Analyst upgrade/outperform")) { modifierScore += 2; reasons.push("outperform"); }
    if (/buy rating/i.test(t) && !reasons.includes("Analyst upgrade/outperform")) { modifierScore += 2; reasons.push("buy rating"); }
    if (/strategic investment/i.test(t)) { modifierScore += 2; reasons.push("strategic investment"); }
    if (/major contract/i.test(t) && !reasons.includes("Contract win")) { modifierScore += 2; reasons.push("major contract"); }
    if (/demand surge/i.test(t)) { modifierScore += 3; reasons.push("demand surge"); }
    if (/beats estimates/i.test(t) && !reasons.includes("Earnings beat")) { modifierScore += 3; reasons.push("beats estimates"); }

    if (/warning/i.test(t)) { modifierScore -= 2; reasons.push("warning"); }
    if (/weak demand/i.test(t)) { modifierScore -= 3; reasons.push("weak demand"); }
    if (/margin pressure/i.test(t)) { modifierScore -= 2; reasons.push("margin pressure"); }
    if (/investigation/i.test(t) && !reasons.includes("SEC investigation")) { modifierScore -= 2; reasons.push("investigation"); }
    if (/downgrade/i.test(t) && !reasons.includes("Analyst downgrade/price target cut")) { modifierScore -= 2; reasons.push("downgrade"); }
    if (/price target cut/i.test(t) && !reasons.includes("Analyst downgrade/price target cut")) { modifierScore -= 2; reasons.push("price target cut"); }
    if (/insider selling/i.test(t) && !reasons.includes("Insider sell")) { modifierScore -= 2; reasons.push("insider selling"); }
    if (/guidance cut/i.test(t) && !reasons.includes("Guidance cut")) { modifierScore -= 3; reasons.push("guidance cut"); }
    if (/misses estimates/i.test(t) && !reasons.includes("Earnings miss")) { modifierScore -= 3; reasons.push("misses estimates"); }
    if (/demand slowdown/i.test(t)) { modifierScore -= 3; reasons.push("demand slowdown"); }

    // AI Infrastructure
    const aiTickers = ["AMD", "NVDA", "DELL", "NBIS", "VRT", "SMCI", "TEM", "ONDS"];
    if (aiTickers.includes(ticker)) {
      if (/ai investment|ai infrastructure|ai contract|gpu demand|hyperscaler expansion|data center expansion/i.test(t)) {
        catalystType = "AI Infrastructure";
        modifierScore += 4;
        reasons.push("AI thematic positive");
      } else if (/ai demand slowdown|gpu inventory build|hyperscaler capex reduction|ai project cancellation/i.test(t)) {
        catalystType = "AI Infrastructure";
        modifierScore -= 4;
        reasons.push("AI thematic negative");
      }
    }

    // Price movement rule check
    const priceMoveMatch = t.match(/(stock|shares)\s+(moves|jumps|drops|gains|falls|plunges|surges)?\s*([+-]?\d+(\.\d+)?)%/i);
    if (priceMoveMatch && baseScore === 0) {
       catalystType = "Other";
       baseScore = 0;
       modifierScore = 0;
       reasons.push("Price movement only");
    } else if (/below moving averages/i.test(t)) {
       if (baseScore === 0) catalystType = "Other";
       modifierScore -= 3;
       reasons.push("below moving averages");
    }

    let finalSentimentScore = baseScore + modifierScore;
    finalSentimentScore = Math.max(-10, Math.min(10, finalSentimentScore));
    
    if (reasons.length === 0) reasons.push("General context");

    // Map Sentiment Score to Category
    let sentiment: Sentiment = "Neutral";
    if (finalSentimentScore >= 7) sentiment = "Bullish";
    else if (finalSentimentScore >= 3) sentiment = "Moderately Bullish";
    else if (finalSentimentScore <= -7) sentiment = "Bearish";
    else if (finalSentimentScore <= -3) sentiment = "Moderately Bearish";

    // Impact
    const impactVal = item.relevanceScore ?? 70;

    // Freshness (0-100)
    let freshnessVal = 60;
    if (item.publishedAt && item.publishedAt.includes("T")) {
       const hours = (Date.now() - new Date(item.publishedAt).getTime()) / (1000 * 60 * 60);
       if (hours <= 1) freshnessVal = 100;
       else if (hours <= 4) freshnessVal = 85;
       else if (hours <= 12) freshnessVal = 60;
       else freshnessVal = 40;
    }

    // Source Strength (0-100)
    const sourceCount = item.sourceCount ?? 1;
    const sourceCountScore = sourceCount >= 5 ? 100 : sourceCount >= 3 ? 75 : sourceCount >= 2 ? 50 : 25;
    const relScore = (item.sourceReliabilityScore ?? 8) * 10;
    const verifScore = item.origin === "live" ? 100 : 50;
    const sourceStrengthValue = Math.round((sourceCountScore * 0.5) + (relScore * 0.3) + (verifScore * 0.2));
    
    let sourceStrengthLabel: any = "Weak";
    if (sourceStrengthValue >= 80) sourceStrengthLabel = "Very Strong";
    else if (sourceStrengthValue >= 60) sourceStrengthLabel = "Strong";
    else if (sourceStrengthValue >= 40) sourceStrengthLabel = "Moderate";

    // Confidence
    const confidenceScore = Math.round((relScore * 0.4) + (sourceCountScore * 0.3) + (freshnessVal * 0.3));
    let confidenceBadge: ConfidenceBadge = "Medium Confidence";
    if (confidenceScore >= 80) confidenceBadge = "Very High Confidence";
    else if (confidenceScore >= 60) confidenceBadge = "High Confidence";
    else if (confidenceScore <= 40) confidenceBadge = "Low Confidence";

    // Priority
    const sentimentMagnitude = Math.abs(finalSentimentScore) * 10; // 0-100
    const priorityScore = Math.round((impactVal * 0.35) + (freshnessVal * 0.25) + (sentimentMagnitude * 0.20) + (sourceStrengthValue * 0.10) + (confidenceScore * 0.10));

    // Legacy Support Variables
    let legacyImpact: Impact = "Neutral";
    if (sentiment === "Bullish") legacyImpact = "High Conviction";
    else if (sentiment === "Bearish") legacyImpact = "High Risk";
    else if (sentiment === "Moderately Bullish") legacyImpact = "Bullish";
    else if (sentiment === "Moderately Bearish") legacyImpact = "Bearish";

    console.log(`Ticker: ${ticker}`);
    console.log(`PriorityScore: ${priorityScore}`);
    console.log(`Confidence: ${confidenceScore} (${confidenceBadge})`);
    console.log(`Impact: ${impactVal}`);
    console.log(`Sentiment: ${finalSentimentScore} (${sentiment})`);
    console.log(`Freshness: ${freshnessVal}`);
    console.log(`SourceStrength: ${sourceStrengthValue} (${sourceStrengthLabel})`);
    console.log(`Reliability: ${relScore}`);
    console.log(`Catalyst: ${catalystType}`);
    console.log(`--------------------------------------------------`);

    const diagnostics = {
      impact: impactVal,
      sentimentScore: finalSentimentScore,
      freshness: freshnessVal,
      reliability: relScore,
      priority: priorityScore,
      confidence: confidenceScore,
      catalystType,
      reason: reasons.join(", "),
      sourceStrength: sourceStrengthValue
    };

    return { 
      ticker: ticker, 
      headline: item.title, 
      impact: legacyImpact, 
      relevanceScore: item.relevanceScore, 
      explanation: `${item.portfolioRelevance} etki: ${item.whyShown ?? whyItMatters(item)}.`, 
      source: item.source, 
      url: item.url || item.sourceUrl, 
      relevanceType: item.portfolioRelevance, 
      sourceCount: item.sourceCount,
      convictionScore: confidenceScore,
      priorityScore,
      sourceStrength: sourceStrengthLabel,
      sourceStrengthValue,
      diagnostics,
      confidenceScore,
      confidenceBadge,
      sentiment,
      catalystType,
      impactScore: impactVal,
      freshnessScore: freshnessVal,
      sentimentMagnitude
    } as PortfolioSignal;
  }).filter((signal): signal is PortfolioSignal => signal !== null)
  .sort((a, b) => {
    if (a.priorityScore !== b.priorityScore) return b.priorityScore - a.priorityScore;
    if ((a.impactScore ?? 0) !== (b.impactScore ?? 0)) return (b.impactScore ?? 0) - (a.impactScore ?? 0);
    if ((a.freshnessScore ?? 0) !== (b.freshnessScore ?? 0)) return (b.freshnessScore ?? 0) - (a.freshnessScore ?? 0);
    const aSS = a.sourceStrengthValue ?? 0;
    const bSS = b.sourceStrengthValue ?? 0;
    if (aSS !== bSS) return bSS - aSS;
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
