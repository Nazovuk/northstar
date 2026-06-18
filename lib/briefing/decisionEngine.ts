import { UserSettings, PortfolioImpactAlert, NewsItem, PortfolioDecision, Decision } from "@/types";

function extractCatalystStrength(alert: PortfolioImpactAlert): number {
  if (alert.priority === "CRITICAL") return 95;
  if (alert.executivePriority?.tier === "Tier 1") return 90;
  if (alert.executivePriority?.tier === "Tier 2") return 75;
  return 50;
}

function calculateWeightScore(weight: number): number {
  // weight is 0-100. Let's say 20% weight is 100 score for this component.
  return Math.min(100, (weight / 20) * 100);
}

function calculateThesisRelevance(thesis: string, eventType: string, headline: string): number {
  if (!thesis) return 50; // Neutral if no thesis provided

  const t = thesis.toLowerCase();
  const h = headline.toLowerCase();
  const e = eventType.toLowerCase();

  // Very basic matching for demonstration/rules engine
  if (t.includes("ai") && (e.includes("ai") || h.includes("ai") || h.includes("gpu") || h.includes("accelerator"))) {
    return 100;
  }
  if (t.includes("clinical") && (e.includes("clinical") || h.includes("fda") || h.includes("trial"))) {
    return 100;
  }
  if (t.includes("managed care") && (h.includes("medical cost") || e.includes("guidance") || e.includes("earnings"))) {
    return 90;
  }
  
  return 60; // Default relevance if user bothered to write a thesis
}

function getSourceAuthorityScore(alert: PortfolioImpactAlert, newsItem?: NewsItem): number {
  if (newsItem?.sourceTier === "official") return 100;
  if (newsItem?.sourceTier === "major") return 80;
  if (newsItem?.sourceTier === "specialist") return 60;
  return 40;
}

function determineDecision(score: number, alert: PortfolioImpactAlert, thesisScore: number, weightScore: number): Decision {
  const eventType = alert.executivePriority?.eventType || "other";
  
  if (eventType === "insider_sale" || eventType === "other") {
    if (weightScore < 25 || alert.impactScore < 50) return "IGNORE";
    return "MONITOR";
  }

  if (eventType === "analyst_downgrade") {
    return "MONITOR";
  }

  if (eventType === "clinical_result" || eventType === "analyst_upgrade" || eventType === "contract_win" || eventType === "earnings_beat" || eventType === "guidance_raise") {
    return "OPPORTUNITY";
  }

  if (eventType === "guidance_cut" || eventType === "earnings_miss" || eventType === "regulatory_risk" || eventType === "lawsuit") {
    return "THESIS_RISK";
  }

  // Fallbacks
  if (score >= 80) return "THESIS_RISK"; // High score unknown = risk or monitor
  if (score >= 60) return "MONITOR";
  
  return "IGNORE";
}

function generateReasonAndAction(decision: Decision, alert: PortfolioImpactAlert, thesis: string): { reason: string, action: string } {
  const eventType = alert.executivePriority?.eventType || "other";

  if (decision === "IGNORE") {
    return {
      reason: "Event is determined to be short-term noise with low materiality to the core investment thesis.",
      action: "No action required."
    };
  }

  if (decision === "MONITOR") {
    if (eventType === "analyst_downgrade") {
      return {
        reason: "Analyst action affects sentiment but does not currently invalidate the core thesis.",
        action: "Monitor upcoming earnings and management commentary."
      };
    }
    return {
      reason: "This development is relevant but not immediately thesis-changing.",
      action: "Monitor closely."
    };
  }

  if (decision === "OPPORTUNITY") {
    if (eventType === "clinical_result") {
      return {
        reason: "Clinical validation strengthens product adoption potential and supports revenue conversion assumptions.",
        action: "Consider adding on weakness."
      };
    }
    return {
      reason: "Positive catalyst that strengthens the investment thesis.",
      action: "Consider adding."
    };
  }

  if (decision === "THESIS_RISK") {
    if (eventType === "guidance_cut") {
      return {
        reason: "Guidance reduction directly impacts earnings expectations and increases uncertainty around thesis assumptions.",
        action: "Review thesis immediately."
      };
    }
    return {
      reason: "Negative catalyst that challenges the core thesis.",
      action: "Review thesis immediately."
    };
  }

  return {
    reason: alert.whyItMatters,
    action: alert.whatToWatchNext
  };
}

export function generatePortfolioDecisionEngine(
  settings: UserSettings, 
  alerts: PortfolioImpactAlert[], 
  news: NewsItem[]
): PortfolioDecision[] {
  if (!settings.portfolioHoldings || settings.portfolioHoldings.length === 0) return [];

  const decisions: PortfolioDecision[] = [];

  for (const holding of settings.portfolioHoldings) {
    if (!holding.ticker || holding.assetClass === "cash") continue;

    // Find highest impact alert for this holding
    const holdingAlerts = alerts.filter(a => a.ticker === holding.ticker);
    if (holdingAlerts.length === 0) continue; // "Strict No-Data Rule: do not fabricate a decision"

    const topAlert = holdingAlerts.reduce((prev, curr) => (curr.score > prev.score ? curr : prev));
    const relatedNews = news.find(n => n.title === topAlert.whatHappened); // approximation to get source

    const catalystStrength = extractCatalystStrength(topAlert);
    const weightScore = calculateWeightScore(holding.weight || 0);
    const confidenceScore = topAlert.confidence || 50;
    const thesisScore = calculateThesisRelevance(holding.thesis || "", topAlert.executivePriority?.eventType || "", topAlert.whatHappened);
    const sourceScore = getSourceAuthorityScore(topAlert, relatedNews);

    // DecisionScore = 30% Catalyst Strength + 25% Portfolio Weight + 20% Confidence + 15% Thesis Relevance + 10% Source Authority
    const rawScore = 
      (catalystStrength * 0.30) +
      (weightScore * 0.25) +
      (confidenceScore * 0.20) +
      (thesisScore * 0.15) +
      (sourceScore * 0.10);
      
    const decisionScore = Math.min(100, Math.max(0, Math.round(rawScore)));

    let decisionType = determineDecision(decisionScore, topAlert, thesisScore, weightScore);

    // Apply portfolio weight scaling logic
    // "Example: 5% position: Guidance cut -> MONITOR. 20% position: Same guidance cut -> THESIS_RISK"
    if (holding.weight < 10 && decisionType === "THESIS_RISK") {
      decisionType = "MONITOR";
    }

    const { reason, action } = generateReasonAndAction(decisionType, topAlert, holding.thesis || "");

    let humanReadableCatalyst = topAlert.executivePriority?.label?.split(" — ")[1] || "Event";
    
    // Fallbacks
    if (!humanReadableCatalyst || humanReadableCatalyst === "Other") {
      humanReadableCatalyst = "Market Catalyst";
    }

    decisions.push({
      id: `decision-${holding.ticker}-${Date.now()}`,
      ticker: holding.ticker,
      companyName: holding.companyName,
      decision: decisionType,
      decisionScore,
      confidence: confidenceScore,
      reason,
      action,
      sourceHeadline: topAlert.whatHappened,
      catalystType: humanReadableCatalyst as any,
      affectedThesis: holding.thesis
    });
  }

  // Sort descending by decision score
  decisions.sort((a, b) => b.decisionScore - a.decisionScore);

  // Return max 5 cards
  return decisions.slice(0, 5);
}
