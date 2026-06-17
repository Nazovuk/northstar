/**
 * Northstar — Event-Specific Intelligence Reasoning Engine
 *
 * Generates Why It Matters, Portfolio Impact, and What To Watch Next
 * based on the classified event type. Each event type produces distinct,
 * analyst-style reasoning — not generic templates.
 */

import type { NewsItem } from "@/types";
import { type EventType, classifyEventType } from "@/lib/briefing/eventClassifier";
import { getCompanyIdentity } from "@/lib/briefing/portfolioImpactValidation";
import { portfolioWeightFor } from "@/lib/briefing/portfolioWeights";
import type { UserSettings } from "@/types";

export interface EventReasoning {
  whyItMatters: string;
  portfolioImpact: string;
  whatToWatchNext: string;
  eventType: EventType;
  eventLabel: string;
}

// ──────────────────────────────────────────────
// Company profiles — sector-specific context for each holding
// ──────────────────────────────────────────────

const COMPANY_CONTEXT: Record<string, {
  sector: string;
  thesis: string;
  risk: string;
  metrics: string[];
}> = {
  AMD: {
    sector: "Semiconductors / AI Infrastructure",
    thesis: "AI accelerator demand and hyperscaler GPU adoption",
    risk: "competition from NVIDIA, hyperscaler CapEx cycles",
    metrics: ["MI-series GPU orders", "data centre revenue mix", "gross margin trajectory", "hyperscaler pipeline disclosure"],
  },
  NBIS: {
    sector: "AI Infrastructure / GPU Cloud",
    thesis: "European AI cloud capacity and GPU-as-a-service demand",
    risk: "utilisation ramp pace and expansion capital intensity",
    metrics: ["GPU utilisation rate", "contracted capacity", "data-centre commissioning milestones", "European customer pipeline"],
  },
  DELL: {
    sector: "Technology / Enterprise Hardware",
    thesis: "AI server backlog conversion and enterprise infrastructure refresh",
    risk: "order-to-revenue lag, enterprise IT budget pressure",
    metrics: ["AI server backlog value", "Infrastructure Solutions Group margin", "order growth rate", "enterprise demand commentary"],
  },
  RR: {
    sector: "Aerospace & Defence",
    thesis: "Civil aerospace engine-hour recovery and defence order intake",
    risk: "aviation cycle, defence budget dependency, engine certification",
    metrics: ["large-engine flying hours", "defence order intake", "free cash flow guidance", "civil aerospace margin recovery"],
  },
  UNH: {
    sector: "Healthcare / Managed Care",
    thesis: "Optum integration and managed-care premium growth",
    risk: "medical cost ratio deterioration, Medicare policy changes",
    metrics: ["medical cost ratio (MCR)", "Medicare Advantage membership", "Optum earnings contribution", "guidance revisions"],
  },
  ONDS: {
    sector: "Technology / Drone Systems",
    thesis: "Commercial drone deployment and government contract conversion",
    risk: "contract timeline slippage, funding runway",
    metrics: ["firm order conversion", "government deployment milestones", "cash runway", "revenue per contract"],
  },
  TEM: {
    sector: "Healthcare AI / Precision Medicine",
    thesis: "Clinical AI adoption and healthcare-data monetisation",
    risk: "hospital adoption pace, reimbursement timelines",
    metrics: ["testing volumes", "health-system contract count", "revenue guidance", "reimbursement developments"],
  },
};

function getContext(ticker: string) {
  return COMPANY_CONTEXT[ticker.toUpperCase()] ?? {
    sector: "Diversified",
    thesis: "operational and financial execution",
    risk: "company-specific execution risk",
    metrics: ["revenue growth", "margin trajectory", "management guidance"],
  };
}

// ──────────────────────────────────────────────
// Why It Matters — event-type specific
// ──────────────────────────────────────────────

function whyItMattersByType(eventType: EventType, company: string, ticker: string, headline: string): string {
  const ctx = getContext(ticker);
  switch (eventType) {
    case "analyst_upgrade":
      return `The analyst action signals improving confidence in ${company}'s near-term earnings trajectory. Upgrades typically trigger upward estimate revisions, multiple expansion, and improved institutional positioning. The key question is whether the upgrade reflects a genuine change in fundamental outlook or simply valuation re-rating after a period of underperformance.`;

    case "analyst_downgrade":
      return `The analyst action may trigger estimate revisions and short-term sentiment weakness for ${company}. Downgrades shift the burden of proof onto management to demonstrate that the investment thesis — centred on ${ctx.thesis} — remains intact. The key question is whether fundamentals have deteriorated or whether this reflects valuation concerns following a period of outperformance.`;

    case "earnings_beat":
      return `${company}'s earnings beat strengthens confidence in the investment thesis. Results above consensus reduce near-term uncertainty and often re-rate the stock positively as analysts revise forward estimates. The persistence of this outperformance depends on whether the beat was driven by recurring revenue and margin expansion, or one-time factors.`;

    case "earnings_miss":
      return `${company}'s earnings miss increases uncertainty around the core thesis. Below-consensus results force analysts to reassess forward estimates and can trigger valuation compression. The critical factor is whether the miss reflects a structural deterioration in ${ctx.thesis} or a timing issue that management can address in upcoming guidance.`;

    case "guidance_raise":
      return `${company}'s guidance upgrade raises the forward earnings bar and typically justifies multiple expansion. Higher guidance signals management confidence in the demand environment for ${ctx.sector}, directly improving revenue and earnings model assumptions. This is a material catalyst for price re-rating.`;

    case "guidance_cut":
      return `${company}'s guidance reduction directly compresses forward earnings estimates and places pressure on the valuation multiple. Management guidance cuts in ${ctx.sector} typically signal that ${ctx.risk} has become more acute. The magnitude of the revision and the reasons provided will determine whether this is a one-period adjustment or the start of a negative earnings trend.`;

    case "insider_buy":
      return `Management purchases at ${company} carry genuine signalling value. Insiders buy with after-tax capital and with full knowledge of near-term operating conditions. Concentrated insider buying typically indicates that management believes the share price does not adequately reflect the company's fundamental prospects centred on ${ctx.thesis}.`;

    case "insider_sale":
      return `Insider sales at ${company} rarely alter fundamentals directly, but large disposals by senior management can weaken investor confidence if they occur near valuation highs or ahead of key catalysts. The interpretation depends on whether the sale is part of a pre-established trading plan, estate planning, or appears discretionary and out-of-pattern.`;

    case "clinical_result":
      return `Clinical validation at ${company} improves credibility for the core healthcare thesis. Positive clinical data accelerates adoption discussions with hospitals, insurers, and health systems. For ${ctx.sector} companies, clinical results directly influence the size and pace of the addressable market, as reimbursement and procurement decisions depend on validated outcomes data.`;

    case "contract_win":
      return `The contract provides ${company} with near-term revenue visibility and backlog growth. Secured contracts reduce execution risk by converting pipeline into committed revenue. For ${ctx.sector}, contract wins validate the product thesis and reduce the commercialisation risk embedded in consensus estimates.`;

    case "acquisition":
      return `${company}'s acquisition changes the fundamental investment case by altering the revenue base, cost structure, and strategic positioning. The key questions are synergy timing, integration risk, and whether the deal dilutes or enhances the core investment thesis around ${ctx.thesis}.`;

    case "partnership":
      return `The strategic partnership expands ${company}'s market access and reduces execution risk by sharing distribution, technology, or capital with an established partner. For ${ctx.sector}, partnerships can accelerate the thesis materially if they open new customer channels or de-risk technology adoption.`;

    case "regulatory":
      return `Regulatory developments directly affect ${company}'s addressable market, cost structure, and compliance risk. Regulatory changes in ${ctx.sector} can alter product pricing, market access, and operational requirements — all of which flow directly into revenue and margin models.`;

    case "macro":
      return `The macro development influences the broader operating environment for portfolio holdings. Changes in interest rates, economic growth expectations, or geopolitical conditions affect capital allocation, credit availability, and demand for ${ctx.sector} products and services.`;

    case "earnings_preview":
      return `Consensus expectations ahead of ${company}'s upcoming earnings set the bar for the market reaction. Pre-earnings estimate revisions by analysts signal whether sentiment is becoming more or less constructive on ${ctx.thesis} ahead of the reporting date.`;

    case "earnings":
      return `${company}'s quarterly results directly update revenue growth, margin trajectory, and forward guidance assumptions. For the investment thesis centred on ${ctx.thesis}, the quality of earnings — driven by organic volume versus one-time items — is as important as the headline number.`;

    case "ownership_change":
      return `Significant changes in ${company}'s institutional ownership alter the supply-demand balance for the stock. Increased institutional accumulation typically provides a near-term price support floor, while systematic reduction signals declining conviction among professional investors in the ${ctx.thesis}.`;

    default:
      return `The development may influence ${company}'s operating assumptions or market perception. Monitor management commentary, sector peer reaction, and analyst estimate revisions for further direction on the investment thesis centred on ${ctx.thesis}.`;
  }
}

// ──────────────────────────────────────────────
// Portfolio Impact — event-type specific
// ──────────────────────────────────────────────

function portfolioImpactByType(
  eventType: EventType,
  company: string,
  ticker: string,
  weightPercent: number,
): string {
  const ctx = getContext(ticker);
  const weightStr = weightPercent > 0 ? `${company} represents ${weightPercent.toFixed(1)}% of portfolio value.` : `${company} position weight unavailable.`;

  switch (eventType) {
    case "analyst_upgrade":
      return `${weightStr} The upgrade introduces near-term multiple expansion potential and improves institutional sentiment. At this portfolio weight, a re-rating on the ${ctx.thesis} thesis would be material to overall performance.`;

    case "analyst_downgrade":
      return `${weightStr} The downgrade increases short-term multiple compression risk but does not automatically invalidate the ${ctx.thesis} thesis. Monitor whether other analysts follow with similar actions — a single downgrade is less significant than a coordinated shift in consensus.`;

    case "earnings_beat":
      return `${weightStr} The earnings beat directly supports the forward earnings model. Upward estimate revisions typically follow, which expands the intrinsic value estimate. Portfolio impact is positive and scale-dependent on the size of the beat relative to consensus.`;

    case "earnings_miss":
      return `${weightStr} The earnings miss creates downward pressure on forward estimates and may compress the valuation multiple. Portfolio impact is proportional to the miss severity and whether management lowers forward guidance alongside the results.`;

    case "guidance_raise":
      return `${weightStr} Guidance upgrades are among the highest-quality catalysts for portfolio re-rating. Higher forward revenue and earnings assumptions directly improve intrinsic value calculations for ${company} and can attract new institutional buyers to the ${ctx.sector} thesis.`;

    case "guidance_cut":
      return `${weightStr} The guidance cut compresses forward earnings assumptions and may trigger stop-loss selling. At the current portfolio weight, a sustained downward revision cycle would have a meaningful negative impact on overall portfolio returns.`;

    case "insider_buy":
      return `${weightStr} Management conviction reinforces the long thesis. Insider purchases are most impactful when they occur at scale, are conducted openly on-market, and coincide with periods of weaker institutional sentiment — potentially offering a favourable entry point.`;

    case "insider_sale":
      return `${weightStr} The event affects sentiment more than fundamentals. Unless accompanied by weaker guidance or a slowdown in ${ctx.thesis}-driven revenue, the portfolio impact remains moderate. Large, unscheduled insider sales are higher-risk signals than routine plan-based disposals.`;

    case "clinical_result":
      return `${weightStr} The clinical validation strengthens the investment thesis by demonstrating the product's efficacy in real-world settings. Commercial adoption and monetisation timelines now become more important than additional technical validation. Successful commercialisation could significantly expand the addressable revenue base.`;

    case "contract_win":
      return `${weightStr} The contract converts pipeline into backlog and reduces near-term revenue uncertainty. At the current weight, contract wins that represent meaningful revenue acceleration relative to the existing base can positively re-rate the thesis and attract momentum-driven institutional flows.`;

    case "acquisition":
      return `${weightStr} The transaction changes the fundamental composition of the ${company} investment case. Integration execution and synergy realisation timelines will determine whether the acquisition enhances or dilutes the original thesis over the next 12–24 months.`;

    case "partnership":
      return `${weightStr} If the partnership accelerates customer adoption or market access in ${ctx.sector}, it could compress the timeline to key revenue milestones. The portfolio impact depends on the partnership's strategic specificity — broad framework agreements carry less weight than exclusive commercial arrangements.`;

    case "regulatory":
      return `${weightStr} Regulatory changes in ${ctx.sector} carry direct business model risk. The impact depends on scope, timeline, and whether ${company} has competitive advantages in achieving compliance faster than peers.`;

    case "macro":
      return `The macro development influences portfolio-wide conditions. Holdings in ${ctx.sector} are exposed to changes in capital market conditions, demand expectations, and sector pricing assumptions that flow from the macro environment.`;

    case "earnings":
      return `${weightStr} Earnings directly influence revenue assumptions, margin expectations, and valuation models. Portfolio impact is therefore elevated — both in terms of near-term price reaction and the multi-quarter effect on forward estimates.`;

    case "ownership_change":
      return `${weightStr} Institutional ownership changes signal changes in professional investor conviction. Rising ownership by quality long-only institutions is a constructive signal; systematic reduction by the same cohort is a risk indicator.`;

    default:
      return `${weightStr} Monitor management commentary and analyst reactions for signals on whether this development alters the ${ctx.thesis} investment thesis.`;
  }
}

// ──────────────────────────────────────────────
// What To Watch Next — event-type specific
// ──────────────────────────────────────────────

function watchNextByType(eventType: EventType, company: string, ticker: string): string {
  const ctx = getContext(ticker);
  const metricsStr = ctx.metrics.slice(0, 3).join(", ");

  switch (eventType) {
    case "analyst_upgrade":
      return `${company}: Watch for follow-on upgrades from other institutions, upward estimate revisions, and management commentary at the next investor event. Track whether the upgrade triggers a broader sector re-rating.`;

    case "analyst_downgrade":
      return `${company}: Watch for management response, any pre-earnings guidance commentary, and whether additional analysts lower their price targets. Institutional positioning changes in the next 13-F cycle will confirm whether professional investors are reducing exposure.`;

    case "earnings_beat":
      return `${company}: Watch the magnitude of analyst estimate revisions following the beat. Key metrics to track: ${metricsStr}. Confirm whether the beat was driven by recurring volume or one-time items.`;

    case "earnings_miss":
      return `${company}: Watch for analyst downgrades, guidance revisions, and management explanation for the shortfall. Key items: whether the miss reflects structural demand deterioration or timing factors, and what the new forward guidance implies for the investment thesis.`;

    case "guidance_raise":
      return `${company}: Watch for analyst estimate upgrades following the guidance revision. Track ${metricsStr} at the next reporting event to confirm whether the improved guidance reflects genuine demand acceleration.`;

    case "guidance_cut":
      return `${company}: Watch for follow-on analyst estimate cuts, any further guidance warnings, and how institutional investors respond to the revised outlook. Monitor ${metricsStr} for signs of further deterioration.`;

    case "insider_buy":
      return `${company}: Watch for additional insider purchases and whether management provides any public commentary on operational outlook. Track institutional ownership in the next 13-F cycle to see if the insider signal is followed by broader accumulation.`;

    case "insider_sale":
      return `${company}: Watch for additional insider selling activity, any changes in institutional ownership, and whether management provides commentary on the transaction rationale. Also monitor ${metricsStr} at the next reporting event for any operational change that might have motivated the sale.`;

    case "clinical_result":
      return `${company}: Watch for hospital adoption agreements, commercial contract announcements, and reimbursement decisions from major payers. Track ${metricsStr} at the next earnings event to quantify the commercial impact of the clinical validation.`;

    case "contract_win":
      return `${company}: Watch for contract execution milestones, revenue recognition timing, and whether this contract creates a reference account for future wins. Monitor backlog-to-revenue conversion rate and whether the margin profile of the new contract aligns with historical norms.`;

    case "acquisition":
      return `${company}: Watch for integration timeline disclosures, synergy quantification, and whether the transaction closes on schedule. Track the impact on margins and debt levels, and monitor whether the acquired business's performance matches pre-deal projections.`;

    case "partnership":
      return `${company}: Watch for commercial milestones within the partnership framework, revenue contribution disclosures, and whether the agreement expands to include new products or geographies. Track customer adoption metrics that the partnership was intended to accelerate.`;

    case "regulatory":
      return `${company}: Watch for the implementation timeline, scope of compliance requirements, and competitor exposure to the same regulatory change. Also monitor management guidance on the cost and business-model impact of compliance.`;

    case "macro":
      return `Portfolio-wide: Watch for central bank commentary, incoming economic data (GDP, CPI, employment), and any policy adjustments that could alter the operating environment for ${ctx.sector} holdings.`;

    case "earnings_preview":
      return `${company}: Watch for the actual results relative to pre-earnings estimates, and whether management commentary confirms or revises the thesis around ${ctx.thesis}. Track: ${metricsStr}.`;

    case "earnings":
      return `${company}: Watch for guidance changes, margin trends, and ${metricsStr}. Compare results against the core thesis assumptions around ${ctx.thesis}.`;

    case "ownership_change":
      return `${company}: Watch for further ownership disclosures, analyst commentary on the ownership shift, and whether the changing investor base alters the stock's trading characteristics. Monitor ${metricsStr} at the next reporting event.`;

    default:
      return `${company}: Watch for management commentary, analyst estimate revisions, and sector peer reactions. Track: ${metricsStr}.`;
  }
}

// ──────────────────────────────────────────────
// Uniqueness check — anti-template protection
// ──────────────────────────────────────────────

function extractKeyPhrases(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 4);
  // Return 5-word n-grams as uniqueness markers
  const phrases = new Set<string>();
  for (let i = 0; i <= words.length - 5; i++) {
    phrases.add(words.slice(i, i + 5).join(" "));
  }
  return phrases;
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  const intersection = [...a].filter((x) => b.has(x)).length;
  const union = new Set([...a, ...b]).size;
  return union === 0 ? 0 : intersection / union;
}

export function calculateAnalysisUniqueness(entries: EventReasoning[]): number {
  if (entries.length <= 1) return 100;
  let totalSimilarity = 0;
  let pairs = 0;
  for (let i = 0; i < entries.length; i++) {
    for (let j = i + 1; j < entries.length; j++) {
      const textA = `${entries[i].whyItMatters} ${entries[i].portfolioImpact} ${entries[i].whatToWatchNext}`;
      const textB = `${entries[j].whyItMatters} ${entries[j].portfolioImpact} ${entries[j].whatToWatchNext}`;
      totalSimilarity += jaccardSimilarity(extractKeyPhrases(textA), extractKeyPhrases(textB));
      pairs++;
    }
  }
  const avgSimilarity = pairs > 0 ? totalSimilarity / pairs : 0;
  return Math.round((1 - avgSimilarity) * 100);
}

// ──────────────────────────────────────────────
// Main exported function
// ──────────────────────────────────────────────

/**
 * Generates event-specific, non-templated intelligence reasoning for a news item and its primary ticker.
 * Returns distinct Why It Matters, Portfolio Impact, and What To Watch Next per event type.
 */
export function generateEventReasoning(
  item: NewsItem,
  ticker: string,
  settings: UserSettings,
): EventReasoning {
  const classification = classifyEventType(item);
  const company = getCompanyIdentity(ticker).displayName;
  const weight = portfolioWeightFor(settings, ticker);

  return {
    whyItMatters: whyItMattersByType(classification.eventType, company, ticker, item.title),
    portfolioImpact: portfolioImpactByType(classification.eventType, company, ticker, weight),
    whatToWatchNext: watchNextByType(classification.eventType, company, ticker),
    eventType: classification.eventType,
    eventLabel: classification.label,
  };
}
