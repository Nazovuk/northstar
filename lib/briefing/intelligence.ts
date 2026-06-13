import type { Impact, MarketItem, NewsItem, NorthstarVerdict, PortfolioSignal, UserSettings, CatalystType, Sentiment, ConfidenceBadge } from "@/types";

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
      else if (/contract win|secures contract|awarded/i.test(t)) { catalystType = "Contract Win"; catalystBonus = 20; catalystStrength = "Strong"; }
      else if (/contract loss|loses contract/i.test(t)) { catalystType = "Contract Loss"; catalystBonus = 20; catalystStrength = "Strong"; }
      else if (/partnership|teams up|joins forces/i.test(t)) { catalystType = "Partnership"; catalystBonus = 10; catalystStrength = "Moderate"; }
      else if (/acquisition|acquires|buyout|merger/i.test(t)) { catalystType = "Acquisition"; catalystBonus = 20; catalystStrength = "Major"; }
      else if (/divestiture|spins off|sells unit/i.test(t)) { catalystType = "Divestiture"; catalystBonus = 10; catalystStrength = "Moderate"; }
      else if (/regulatory approval|fda approval|cleared by/i.test(t)) { catalystType = "Regulatory Approval"; catalystBonus = 20; catalystStrength = "Major"; }
      else if (/regulatory risk|faces probe|doj probe/i.test(t)) { catalystType = "Regulatory Risk"; catalystBonus = 20; catalystStrength = "Strong"; }
      else if (/sec investigation|sec probe|investigated by sec/i.test(t)) { catalystType = "SEC Investigation"; catalystBonus = 20; catalystStrength = "Major"; }
      else if (/lawsuit|sued|litigation/i.test(t)) { catalystType = "Lawsuit"; catalystBonus = 10; catalystStrength = "Moderate"; }
      else if (/ai infrastructure|ai accelerator|ai server/i.test(t)) { catalystType = "AI Infrastructure"; catalystBonus = 20; catalystStrength = "Strong"; }
      else if (/product launch|unveils|announces new/i.test(t)) { catalystType = "Product Launch"; catalystBonus = 10; catalystStrength = "Moderate"; }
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
      const rel = item.sourceReliabilityScore ?? 8;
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

export function generatePortfolioImpactAlerts(items: NewsItem[], settings: UserSettings): import("@/types").PortfolioImpactAlert[] {
  const alerts: import("@/types").PortfolioImpactAlert[] = [];
  
  if (!settings.watchlist || settings.watchlist.length === 0) return alerts;

  for (const ticker of settings.watchlist) {
    const companyInfo = companyDictionary[ticker] || { names: [], aliases: [] };
    
    // Candidates are now all items because we enforce strict matching below
    for (const item of items) {
      const t = item.title.toLowerCase();
      const s = (item.summary || "").toLowerCase();

      const exactTickerRegex = new RegExp(`\\b${ticker}\\b`, 'i');
      const isExplicitMatch = exactTickerRegex.test(t) || exactTickerRegex.test(s) || 
                              item.relatedTickers?.includes(ticker) || 
                              companyInfo.names.some(name => t.includes(name) || s.includes(name));
      
      // STRICT WATCHLIST ENFORCEMENT
      if (!isExplicitMatch) continue;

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
      else if (/earnings miss|earnings beat|guidance|acquisition|customer loss|insider transaction/i.test(t) || 
               (/insider/i.test(t) && /large|massive/i.test(t))) { 
        strengthValue = 80; strengthLabel = "High"; impactType = "Earnings"; 
      }
      else if (/upgrade|downgrade|product launch|moderate/i.test(t)) { 
        strengthValue = 60; strengthLabel = "Medium"; impactType = "Capital Markets"; 
      }
      else {
        strengthValue = 30; strengthLabel = "Low"; impactType = "Geopolitical";
      }
      
      // Confidence (0-100)
      const confidence = Math.min(100, (item.sourceReliabilityScore ?? 8) * 10 + (item.sourceCount ?? 1) * 5);

      // Score Formula
      const score = Math.round((relevance * 0.50) + (strengthValue * 0.35) + (confidence * 0.15));

      // Hard suppression rule
      if (relevance < 60) continue;

      if (score >= 75 || (strengthLabel === "Critical" && relevance >= 80)) {
        let direction: import("@/types").ImpactDirection = "Neutral";
        if (/ban|restriction|miss|cut|downgrade|lawsuit|probe|fraud|delist|collapse|disruption/i.test(t)) direction = "Negative";
        else if (/beat|raise|upgrade|approval|win|launch/i.test(t)) direction = "Positive";

        alerts.push({
          id: `${ticker}-${item.id}`,
          ticker,
          priority: score >= 90 || strengthLabel === "Critical" ? "CRITICAL" : "HIGH",
          whatHappened: cleanNarrativeText(item.title),
          whyItMatters: direction === "Negative" ? "Risk of material downside to near-term consensus estimates." : "Potential upside catalyst altering short-term valuation models.",
          portfolioImpact: direction === "Positive" ? "Positive Impact" : direction === "Negative" ? "Negative Impact" : "Neutral Impact",
          whatToWatchNext: "Monitor management commentary and sector peer reactions.",
          confidence,
          impactDirection: direction,
          impactStrength: strengthLabel,
          impactType,
          timeHorizon: "Short Term",
          score
        });

        if (process.env.NODE_ENV === "development") {
          console.log(`[Northstar Alert ENGINE] GENERATED ALERT for ${ticker}: ${item.title} | Score: ${score} | Strength: ${strengthLabel}`);
        }
      }
    }
  }

  const uniqueAlerts = new Map<string, import("@/types").PortfolioImpactAlert>();
  for (const alert of alerts) {
    const existing = uniqueAlerts.get(alert.ticker);
    if (!existing || alert.score > existing.score) {
      uniqueAlerts.set(alert.ticker, alert);
    }
  }

  return Array.from(uniqueAlerts.values()).sort((a, b) => b.score - a.score);
}


export function generateVerdict(items: NewsItem[], markets: MarketItem[]): NorthstarVerdict {
  const marketAverage = markets.reduce((sum, market) => sum + (market.change || 0), 0) / markets.length;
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


export function generateStructuredIntelligence(
  items: NewsItem[],
  settings: UserSettings,
  existingAlerts: import("@/types").PortfolioImpactAlert[] = []
): import("@/types").StructuredIntelligenceSection[] {
  const sections: import("@/types").StructuredIntelligenceSection[] = [];
  
  const bannedPhrases = [
    "yatırımcılar takip etmeli",
    "piyasa tepkisi izlenecek",
    "kısa vadeli değerleme modellemelerinde revizyon yaratabilir",
    "makro gelişmeler etkili olabilir",
    "kısa vadeli fiyatlama üzerinde etkili olabilir",
    "fiyat hareketleri ve kurum raporları"
  ];

  const promotedTitles = new Set(existingAlerts.map(a => a.whatHappened.toLowerCase()));

  const mapToStructuredItem = (item: NewsItem): import("@/types").StructuredIntelligenceItem | null => {
    // 1. DUPLICATE CHECK
    if (promotedTitles.has(item.title.toLowerCase())) return null;

    let portfolioImpact: "Direct" | "Indirect" | "None" = "None";
    const isPortfolioMatched = item.portfolioRelevance === "Direct" || settings.watchlist.some(t => item.relatedTickers?.includes(t) || item.title.includes(t));
    const isSectorMatched = item.portfolioRelevance === "Indirect" || item.category === "Sector" || item.category === "AI" || item.category === "Technology";
    const isMacroMatched = item.category === "Macro" || item.category === "Geopolitics";
    
    if (isPortfolioMatched) {
      portfolioImpact = "Direct";
    } else if (isSectorMatched) {
      portfolioImpact = "Indirect";
    }

    // Confidence Scoring Rules
    let confidenceBase = 50;
    if (isPortfolioMatched) {
      confidenceBase = 80; // Source-specific, direct portfolio impact: 75–95
    } else if (isSectorMatched) {
      confidenceBase = 65; // Sector-level impact: 60–80
    } else if (isMacroMatched) {
      confidenceBase = 55; // Broad macro impact: 45–70
    } else {
      // Weak generic signal -> suppress
      return null;
    }

    const reliabilityBoost = (item.sourceReliabilityScore ?? 7) * 1.5;
    const confidence = Math.min(95, Math.max(45, Math.round(confidenceBase + reliabilityBoost)));

    // Require decent confidence
    if (confidence < 45) return null;

    // Heuristics for succinct properties
    const signal = cleanNarrativeText(item.title);
    let whyItMatters = item.summary && item.summary.length < 80 ? item.summary : "";
    
    // Clean up generic filler words from summary
    whyItMatters = cleanNarrativeText(whyItMatters
      .replace(/It is important to note( that)?/gi, "")
      .replace(/Investors should be aware( that)?/gi, "")
      .replace(/The market continues to/gi, "")
      .replace(/This highlights/gi, "")
      .replace(/In today.?s market/gi, "")
      .replace(/Piyasa tepkisi/gi, "")
      .replace(/Makro gelişmeler/gi, ""));

    if (!whyItMatters) {
       // Only assign specific reasoning if we couldn't parse summary
       if (isPortfolioMatched) whyItMatters = "Kısa vadeli değerleme modellemelerinde revizyon yaratabilir.";
       else if (isSectorMatched) whyItMatters = "Sektörel tedarik zinciri ve marj beklentilerine etki edebilir.";
       else if (isMacroMatched) whyItMatters = "Faiz ve likidite fiyatlamalarında değişime yol açabilir.";
       else return null; 
    }
    
    let watchNext = "";
    if (item.category === "Earnings") watchNext = "Bilanço sonrası forward guidance ve analist revizyonları.";
    else if (item.category === "Macro" && /Fed|BOE|TCMB/i.test(item.title)) watchNext = "Merkez bankası şahin/güvercin tonlaması ve nokta grafik güncellemeleri.";
    else if (item.category === "Regulatory") watchNext = "Düzenleyici kurum nihai kararları ve şirket itirazları.";
    else if (isPortfolioMatched) watchNext = "Hisse fiyatlamasındaki momentum ve hacim değişimleri.";
    else if (isSectorMatched) watchNext = "Sektördeki diğer oyuncuların benzer adımlar atıp atmayacağı.";
    else if (isMacroMatched) watchNext = "Tahvil getirilerindeki değişim ve kur volatilitesi.";
    
    watchNext = cleanNarrativeText(watchNext);

    // 2. BANNED PHRASES CHECK
    const matterLower = whyItMatters.toLowerCase();
    const watchLower = watchNext.toLowerCase();
    
    const hasBannedPhrase = bannedPhrases.some(phrase => 
      matterLower.includes(phrase) || watchLower.includes(phrase)
    );
    
    if (hasBannedPhrase) return null;

    // 3. STRICT CONTENT REQUIREMENT (Must have substance)
    if (!whyItMatters || !watchNext || watchNext.length < 15 || whyItMatters.length < 15) {
       return null;
    }

    return {
      id: item.id,
      signal,
      whyItMatters,
      portfolioImpact,
      watchNext,
      confidence,
      sources: [{ name: item.source, url: item.url || item.sourceUrl }]
    };
  };

  const addSection = (id: string, title: string, condition: (i: NewsItem) => boolean) => {
    const candidates = items.filter(condition).sort((a, b) => (b.finalScore ?? 0) - (a.finalScore ?? 0));
    
    const validItems = candidates
        .map(mapToStructuredItem)
        .filter((item): item is import("@/types").StructuredIntelligenceItem => item !== null);
    
    const uniqueItems: import("@/types").StructuredIntelligenceItem[] = [];
    const seen = new Set<string>();
    for (const item of validItems) {
      if (!seen.has(item.signal.toLowerCase())) {
        seen.add(item.signal.toLowerCase());
        uniqueItems.push(item);
      }
    }

    const topItems = uniqueItems.slice(0, 3); // Max 3 bullets

    if (topItems.length > 0) {
      sections.push({
        id,
        title,
        items: topItems
      });
    }
  };

  addSection("portfolio-markets", "Portföy & Piyasalar", (i) => i.portfolioRelevance === "Direct" || i.category === "Markets");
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

