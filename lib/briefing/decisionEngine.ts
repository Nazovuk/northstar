import { UserSettings, PortfolioImpactAlert, NewsItem, PortfolioDecision, Decision, PortfolioHealth, PortfolioGuidance, PortfolioHolding } from "@/types";

function extractCatalystStrength(alert: PortfolioImpactAlert): number {
  if (alert.priority === "CRITICAL") return 95;
  if (alert.executivePriority?.tier === "Tier 1") return 90;
  if (alert.executivePriority?.tier === "Tier 2") return 75;
  return 50;
}

function calculateWeightScore(weight: number): number {
  return Math.min(100, (weight / 20) * 100);
}

function calculateThesisRelevance(thesis: string, eventType: string, headline: string): number {
  if (!thesis) return 50;

  const t = thesis.toLowerCase();
  const h = headline.toLowerCase();
  const e = eventType.toLowerCase();

  if (t.includes("ai") || t.includes("mi350") || t.includes("gpu")) {
    if (e.includes("ai") || h.includes("ai") || h.includes("gpu") || h.includes("accelerator") || h.includes("datacenter") || h.includes("server")) {
      return 100;
    }
  }
  if (t.includes("clinical") || t.includes("healthcare") || t.includes("precision")) {
    if (e.includes("clinical") || h.includes("fda") || h.includes("trial") || h.includes("hospital") || h.includes("validation")) {
      return 100;
    }
  }
  if (t.includes("managed care") || t.includes("mcr") || t.includes("optum") || t.includes("margin recovery")) {
    if (h.includes("medical cost") || e.includes("guidance") || e.includes("earnings") || h.includes("mcr") || h.includes("margin") || h.includes("optum") || h.includes("medicare")) {
      return 100;
    }
  }
  if (t.includes("aerospace") || t.includes("engine") || t.includes("defence")) {
    if (h.includes("aerospace") || h.includes("engine") || h.includes("defence") || h.includes("order") || h.includes("aviation")) {
      return 100;
    }
  }
  
  return 60;
}

function getSourceAuthorityScore(alert: PortfolioImpactAlert, newsItem?: NewsItem): number {
  if (newsItem?.sourceTier === "official") return 100;
  if (newsItem?.sourceTier === "major") return 80;
  if (newsItem?.sourceTier === "specialist") return 60;
  return 40;
}

function determineDecision(score: number, alert: PortfolioImpactAlert | null, thesisScore: number, holding: PortfolioHolding): Decision {
  if (!alert) {
    if (holding.weight && holding.maxWeight && holding.weight > holding.maxWeight) {
      return "CONSIDER_TRIMMING";
    }
    return "DO_NOTHING";
  }

  const eventType = alert.executivePriority?.eventType || "other";
  
  const isPositive = ["clinical_result", "analyst_upgrade", "contract_win", "earnings_beat", "guidance_raise"].includes(eventType);
  const isNegative = ["guidance_cut", "earnings_miss", "regulatory_risk", "lawsuit", "analyst_downgrade"].includes(eventType);

  if (isPositive) {
    if (holding.weight && holding.maxWeight && holding.weight > holding.maxWeight) {
      return "CONSIDER_TRIMMING"; 
    }
    // Must be ADD_ON_WEAKNESS unless targetWeight is missing or currentWeight >= targetWeight
    if (thesisScore >= 70 && holding.targetWeight !== undefined && holding.targetWeight !== null && holding.weight < holding.targetWeight) {
      return "ADD_ON_WEAKNESS";
    }
    return "MONITOR";
  }

  if (isNegative) {
    if (score >= 70 && thesisScore >= 70 && holding.weight >= 15) {
      return "HIGH_PRIORITY_REVIEW"; 
    }
    if (thesisScore >= 70) {
      return "REVIEW_THESIS"; 
    }
    if (holding.weight && holding.maxWeight && holding.weight > holding.maxWeight) {
      return "CONSIDER_TRIMMING";
    }
    return "MONITOR";
  }

  if (eventType === "insider_sale") {
    if (holding.weight && holding.maxWeight && holding.weight > holding.maxWeight) {
      return "CONSIDER_TRIMMING";
    }
    return "MONITOR";
  }

  if (holding.weight && holding.maxWeight && holding.weight > holding.maxWeight) return "CONSIDER_TRIMMING";
  if (score >= 60) return "MONITOR";
  return "DO_NOTHING";
}

function getCompanyTriggers(ticker: string): string[] {
  switch (ticker) {
    case "NBIS": return ["GPU cloud demand", "Data-centre capacity growth", "Hyperscaler AI capex"];
    case "DELL": return ["Enterprise AI server demand", "AI server margins", "Order backlog"];
    case "RR": return ["Engine flying hours", "Defence orders", "Free cash flow"];
    case "UNH": return ["Medical cost ratio", "Optum growth", "Medicare Advantage margins"];
    case "AMD": return ["GPU roadmap execution", "Datacenter revenue growth", "MI300/MI350 adoption"];
    case "TEM": return ["Clinical AI adoption", "Healthcare data monetisation", "Testing volumes"];
    case "ONDS": return ["Drone system orders", "Contract conversion", "Deployment pace"];
    default: return ["Company-specific operating catalyst", "Revenue and earnings expectations"];
  }
}

function generateReasonAndAction(decision: Decision, alert: PortfolioImpactAlert | null, thesis: string, ticker: string, rawMentions: number, keptMentions: number, holding: PortfolioHolding, thesisScore: number): { reason: string, action: string, triggers: string[], scanStatus: string, filteredMentions: number } {
  const triggers = thesis ? thesis.split(",").map(t => t.trim()).filter(Boolean) : getCompanyTriggers(ticker);
  
  const filteredMentions = Math.max(0, rawMentions - keptMentions);
  let scanStatus = "Checked portfolio news, regional intelligence, and macro feed.";
  if (rawMentions === 0) {
    scanStatus = "No relevant verified catalyst surfaced in today’s scan.";
  } else if (filteredMentions > 0 && decision === "DO_NOTHING") {
    scanStatus = "Low-quality / non-material mentions were filtered out.";
  }

  if (decision === "DO_NOTHING") {
    return {
      reason: "No decision-changing catalyst found in today’s verified scan. Existing thesis remains intact.",
      action: "Maintain current position. No action required today.",
      triggers,
      scanStatus,
      filteredMentions
    };
  }

  if (decision === "MONITOR") {
    // If a positive catalyst exists and thesis matches, but targetWeight is missing
    const eventType = alert?.executivePriority?.eventType || "";
    const isPositive = ["clinical_result", "analyst_upgrade", "contract_win", "earnings_beat", "guidance_raise"].includes(eventType);
    
    if (isPositive && thesisScore >= 70 && (holding.targetWeight === undefined || holding.targetWeight === null)) {
      return {
        reason: "Target weight missing — cannot recommend ADD_ON_WEAKNESS.",
        action: "Set target weight in Portfolio Settings.",
        triggers,
        scanStatus,
        filteredMentions
      };
    }

    return {
      reason: alert?.whyItMatters || "Relevant catalyst exists but thesis remains intact.",
      action: "Monitor next catalyst before acting.",
      triggers,
      scanStatus,
      filteredMentions
    };
  }

  if (decision === "ADD_ON_WEAKNESS") {
    return {
      reason: "Positive catalyst strengthens thesis and position is below target weight.",
      action: "Consider adding during pullbacks.",
      triggers,
      scanStatus,
      filteredMentions
    };
  }

  if (decision === "REVIEW_THESIS") {
    return {
      reason: alert?.whyItMatters || "Catalyst challenges thesis assumptions.",
      action: "Review thesis assumptions.",
      triggers,
      scanStatus,
      filteredMentions
    };
  }

  if (decision === "CONSIDER_TRIMMING") {
    return {
      reason: "Position size exceeds maximum target weight or concentration risk is high.",
      action: "Review position sizing.",
      triggers,
      scanStatus,
      filteredMentions
    };
  }

  if (decision === "HIGH_PRIORITY_REVIEW") {
    return {
      reason: alert?.whyItMatters || "Severe negative catalyst impacts core thesis on a high conviction position.",
      action: "Immediate thesis review required.",
      triggers,
      scanStatus,
      filteredMentions
    };
  }

  return {
    reason: "Unknown.",
    action: "Review manually.",
    triggers: [],
    scanStatus,
    filteredMentions
  };
}

export function generatePortfolioDecisionEngine(
  settings: UserSettings, 
  alerts: PortfolioImpactAlert[], 
  news: NewsItem[],
  rawNews: NewsItem[] = []
): PortfolioDecision[] {
  if (!settings.portfolioHoldings || settings.portfolioHoldings.length === 0) return [];

  const decisions: PortfolioDecision[] = [];

  for (const holding of settings.portfolioHoldings) {
    if (!holding.ticker || holding.assetClass === "cash" || !holding.weight || holding.weight <= 0) continue;

    const holdingAlerts = alerts.filter(a => a.ticker === holding.ticker);
    let topAlert = holdingAlerts.length > 0 ? holdingAlerts.reduce((prev, curr) => (curr.score > prev.score ? curr : prev)) : null;
    const relatedNews = topAlert ? news.find(n => n.title === topAlert?.whatHappened) : undefined;

    const catalystStrength = topAlert ? extractCatalystStrength(topAlert) : 0;
    const weightScore = calculateWeightScore(holding.weight || 0);
    const confidenceScore = topAlert ? (topAlert.confidence || 50) : 0;
    const thesisScore = calculateThesisRelevance(holding.thesis || "", topAlert?.executivePriority?.eventType || "", topAlert?.whatHappened || "");
    const sourceScore = topAlert ? getSourceAuthorityScore(topAlert, relatedNews) : 0;

    let rawScore = 0;
    if (topAlert) {
      rawScore = (catalystStrength * 0.35) + (weightScore * 0.25) + (thesisScore * 0.15) + (confidenceScore * 0.15) + (sourceScore * 0.10);
    }

    const decisionScore = Math.min(100, Math.max(0, Math.round(rawScore)));

    const decisionType = determineDecision(decisionScore, topAlert, thesisScore, holding);

    if (holding.ticker === "TEM") {
      console.log("=== TEM DEBUG PROOF ===", {
        ticker: holding.ticker,
        weight: holding.weight,
        targetWeight: holding.targetWeight,
        maxWeight: holding.maxWeight,
        thesis: holding.thesis,
        catalystType: topAlert?.executivePriority?.eventType,
        impactDirection: topAlert?.impactDirection,
        thesisScore,
        decision: decisionType
      });
    }

    const rawMentionsCount = rawNews.filter(n => n.relatedTickers?.includes(holding.ticker) || n.title.includes(holding.ticker) || n.candidateTicker === holding.ticker).length;
    const keptMentionsCount = news.filter(n => n.relatedTickers?.includes(holding.ticker)).length;

    const { reason, action, triggers, scanStatus, filteredMentions } = generateReasonAndAction(decisionType, topAlert, holding.thesis || "", holding.ticker, rawMentionsCount, keptMentionsCount, holding, thesisScore);

    let humanReadableCatalyst = topAlert?.executivePriority?.label?.split(" — ")[1];
    
    decisions.push({
      id: `decision-${holding.ticker}-${Date.now()}`,
      ticker: holding.ticker,
      companyName: holding.companyName,
      decision: decisionType,
      decisionScore,
      confidence: confidenceScore,
      reason,
      action,
      sourceHeadline: topAlert?.whatHappened,
      catalystType: humanReadableCatalyst,
      affectedThesis: holding.thesis,
      triggers,
      scanStatus,
      filteredMentions
    });
  }

  const decisionOrder: Record<Decision, number> = {
    "HIGH_PRIORITY_REVIEW": 1,
    "REVIEW_THESIS": 2,
    "CONSIDER_TRIMMING": 3,
    "ADD_ON_WEAKNESS": 4,
    "MONITOR": 5,
    "DO_NOTHING": 6
  };

  decisions.sort((a, b) => {
    if (decisionOrder[a.decision] !== decisionOrder[b.decision]) {
      return decisionOrder[a.decision] - decisionOrder[b.decision];
    }
    return b.decisionScore - a.decisionScore;
  });

  return decisions;
}

import { generateSettingsHash } from "../hash";

export function generatePortfolioHealth(decisions: PortfolioDecision[], settings: UserSettings): PortfolioHealth {
  let warnings: string[] = [];
  let capsApplied: string[] = [];

  const weights = settings.portfolioHoldings?.filter(h => h.assetClass !== "cash" && h.ticker !== "CASH").map(h => h.weight).sort((a,b)=>b-a) || [];
  
  const top1 = weights[0] || 0;
  if (top1 > 25) {
    warnings.push(`Single position >25% concentration risk (${top1.toFixed(1)}%)`);
  } else if (top1 >= 20) {
    warnings.push(`Single position 20-25% concentration watch (${top1.toFixed(1)}%)`);
  }
  
  let top3 = weights.slice(0, 3).reduce((a,b)=>a+b, 0);
  if (top3 > 75) {
    warnings.push(`High Risk: Top 3 positions exceed 75% (${top3.toFixed(1)}%)`);
  } else if (top3 > 65) {
    warnings.push(`Warning: Top 3 positions >65% concentration risk (${top3.toFixed(1)}%)`);
  } else if (top3 > 60) {
    warnings.push(`Top 3 positions >60% concentration watch (${top3.toFixed(1)}%)`);
  }

  let decisionPenalty = 0;
  let hasHighPriority = false;
  let hasReviewThesis = false;
  for (const d of decisions) {
    if (d.decision === "HIGH_PRIORITY_REVIEW") {
      decisionPenalty += 20;
      hasHighPriority = true;
    }
    if (d.decision === "REVIEW_THESIS") {
      decisionPenalty += 10;
      hasReviewThesis = true;
    }
    if (d.decision === "CONSIDER_TRIMMING") decisionPenalty += 5;
  }

  const decisionScore = Math.max(0, 100 - decisionPenalty);
  const catalystScore = 100;
  const macroScore = 100;

  let score = decisionScore;
  const rawScore = score;
  let concentrationCap = 100;

  if (top3 > 75) {
    concentrationCap = 69;
    capsApplied.push("Top 3 > 75% (Cap: 69)");
  } else if (top1 > 25) {
    concentrationCap = 79;
    capsApplied.push("Single > 25% (Cap: 79)");
  } else if (top3 > 60) {
    concentrationCap = 84;
    capsApplied.push("Top 3 > 60% (Cap: 84)");
  } else if (warnings.length > 0) {
    concentrationCap = 89;
    capsApplied.push("Concentration Warning Exists (Cap: 89)");
  }

  const concentrationScore = concentrationCap;
  if (score > concentrationCap) {
    score = concentrationCap;
  }

  if (warnings.length > 0 && score === 100) {
    score = 89;
    if (capsApplied.length === 0) capsApplied.push("Fallback Warning Cap (Cap: 89)");
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  let status: PortfolioHealth["status"] = "Excellent";
  if (score >= 85) status = "Excellent";
  else if (score >= 70) status = "Good";
  else if (score >= 55) status = "Neutral";
  else if (score >= 40) status = "Weak";
  else status = "At Risk";

  let explanation = "Portfolio is well balanced with no immediate structural risks.";
  if (status === "At Risk" || hasHighPriority) {
    explanation = "Critical risks detected in core holdings. Immediate review required.";
  } else if (warnings.length > 0 || hasReviewThesis) {
    explanation = "Concentration or emerging catalyst risks warrant attention.";
  }

  return {
    score,
    status,
    concentrationWarnings: warnings,
    explanation,
    portfolioHealthDebug: {
      rawScore,
      concentrationScore,
      catalystScore,
      decisionScore,
      macroScore,
      capsApplied,
      finalScore: score,
      settingsHash: generateSettingsHash(settings),
      top1,
      top3
    }
  };
}

export function generateActionBiasV2(decisions: PortfolioDecision[]): PortfolioGuidance {
  let primaryAction = "Do nothing. No thesis-changing catalyst detected.";
  let secondaryOpportunity = "-";
  let primaryRisk = "-";
  let reviewRequired = "-";

  const highPriority = decisions.filter(d => d.decision === "HIGH_PRIORITY_REVIEW" || d.decision === "REVIEW_THESIS" || d.decision === "CONSIDER_TRIMMING");
  if (highPriority.length > 0) {
    primaryAction = "Risk management required.";
    reviewRequired = highPriority.map(d => d.ticker).join(", ");
    primaryRisk = decisions.find(d => d.decision === "HIGH_PRIORITY_REVIEW")?.ticker || highPriority[0].ticker;
  }

  const opps = decisions.filter(d => d.decision === "ADD_ON_WEAKNESS");
  if (opps.length > 0) {
    secondaryOpportunity = opps.map(d => d.ticker).join(", ");
    if (primaryAction === "Do nothing. No thesis-changing catalyst detected.") {
      primaryAction = `Consider tactical additions to ${secondaryOpportunity}.`;
    }
  }

  return {
    primaryAction,
    secondaryOpportunity,
    primaryRisk,
    reviewRequired
  };
}
