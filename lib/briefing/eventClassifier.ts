/**
 * Northstar — Event Classifier
 *
 * Deterministic event-type classification based on headline, summary, source metadata.
 * Used by the intelligence engine to generate event-specific reasoning.
 */

import type { NewsItem } from "@/types";

export type EventType =
  | "analyst_upgrade"
  | "analyst_downgrade"
  | "earnings_beat"
  | "earnings_miss"
  | "earnings"
  | "guidance_raise"
  | "guidance_cut"
  | "insider_buy"
  | "insider_sale"
  | "clinical_result"
  | "product_launch"
  | "contract_win"
  | "acquisition"
  | "partnership"
  | "regulatory"
  | "macro"
  | "earnings_preview"
  | "ownership_change"
  | "other";

export interface EventClassification {
  eventType: EventType;
  confidence: "high" | "medium" | "low";
  label: string;
}

// ──────────────────────────────────────────────
// Pattern sets — ordered from most-specific to least-specific
// ──────────────────────────────────────────────

const ANALYST_UPGRADE = /\b(upgrades?|upgraded|raises? to|boosted? to|initiates? with (buy|outperform|overweight|strong buy)|reiterate[ds]? (buy|outperform)|price target (raised|increased|hiked)|resets? (price )?target.*higher|target (raised|increased|lifted)|upgraded to (buy|overweight|outperform))\b/i;

const ANALYST_DOWNGRADE = /\b(downgrades?|downgraded|cuts? to|reduced? to|lowered? to|initiates? with (sell|underperform|underweight)|reiterates? (sell|underperform|underweight)|price target (cut|reduced|lowered|slashed)|resets? (price )?target.*lower|target (cut|reduced|lowered)|downgraded to (sell|underweight|underperform))\b/i;

const EARNINGS_BEAT = /\b(earnings beat|beats? estimate|beats? expectation|tops? estimate|tops? expectation|surpass(es)? estimate|quarterly beat|q[1-4] beat|record (revenue|earnings|profit))\b/i;

const EARNINGS_MISS = /\b(earnings miss|misses? estimate|misses? expectation|falls? short|below estimate|below expectation|quarterly miss|q[1-4] miss|disappoints? on earnings)\b/i;

const EARNINGS_GENERAL = /\b(quarterly result|q[1-4] result|fiscal q[1-4]|earnings report|earnings release|reports earnings|posts? (revenue|earnings|loss|profit)|annual result|full.year result|bilanço|financial result)\b/i;

const GUIDANCE_RAISE = /\b(raises? guidance|raised guidance|increases? guidance|boosts? guidance|upgrades? guidance|raises? (full.year|annual|quarterly) (revenue|earnings|profit|outlook)|above consensus|above (street|analyst) estimate|guidance beat)\b/i;

const GUIDANCE_CUT = /\b(cuts? guidance|cut guidance|reduces? guidance|lowers? guidance|warns? on (revenue|earnings|profit)|warns? on guidance|below consensus|profit warning|revenue warning|guidance cut|guidance miss)\b/i;

const INSIDER_BUY = /\b(insider (buy|bought|purchase|acquired)|director (buy|bought|purchase)|executive (buy|bought|purchase)|ceo (buy|bought|purchase)|cfo (buy|bought|purchase)|management (buy|bought|purchase)|form 4.*(buy|purchase)|purchases? shares|acquires? shares)\b/i;

const INSIDER_SALE = /\b(insider (sell|sold|sale)|director (sell|sold|sale)|executive (sell|sold|sale)|ceo (sell|sold|sale)|cfo (sell|sold|sale)|management (sell|sold|sale)|form 4.*(sell|sold)|sells? shares|disposes? shares)\b/i;

const CLINICAL_RESULT = /\b(clinical (trial|result|validation|study|data|outcome)|fda (approval|clearance|decision|action|approv|reject)|phase [123] (result|data|trial)|pivotal (study|trial|result)|efficacy data|safety data|clinical validation|medical trial|health data|diagnostic (result|validation))\b/i;

const PRODUCT_LAUNCH = /\b(launch(es|ed)?|unveil(s|ed)?|introduce[sd]?|new product|new service|new platform|new chip|new model|new line|releases?|new generation|next gen|debut[s]?|introduces? new)\b/i;

const CONTRACT_WIN = /\b(contract win|wins? contract|awarded? contract|secures? contract|secures? deal|wins? deal|wins? order|awarded? order|major order|government contract|defense contract|navy contract|military contract|$\d+[mb]? contract|signed? (a )?deal|contract awarded)\b/i;

const ACQUISITION = /\b(acquires?|acquired|acquisition|merger|takeover|buyout|to buy|agreed? to buy|purchase[sd]? (for|at)|deal to (buy|acquire)|all.cash deal|all.stock deal)\b/i;

const PARTNERSHIP = /\b(partnership|partners? with|joint venture|collaboration|strategic (alliance|agreement|partnership)|memorandum of understanding|mou|cooperation agreement|invests? in|co.develop)\b/i;

const REGULATORY = /\b(regulat(or|ion|ory|ed)|sanction|ban|banned|antitrust|investigation|probe|lawsuit|legal action|compliance|enforcement|government action|export (restriction|ban|control)|policy change|fined?|penalt)\b/i;

const MACRO = /\b(central bank|federal reserve|bank of england|boe|tcmb|ecb|fed (rate|decision|meeting|statement)|interest rate|rate (cut|rise|hike|decision)|inflation|gdp|economic growth|unemployment|job(s)? (report|data)|cpi|pce|treasury|yield curve|tariff|trade war|geopolit|oil (supply|price)|energy price)\b/i;

const EARNINGS_PREVIEW = /\b(earnings? preview|ahead of earnings|before (quarterly|q[1-4]) (result|report)|expect(s|ed)? to (report|post)|q[1-4] (preview|outlook)|consensus estimate|analyst expect|estimate revision)\b/i;

const OWNERSHIP_CHANGE = /\b(stake|shareholding|increases? (position|stake|shareholding)|reduces? (position|stake|shareholding)|13[fg] filing|ownership change|institutional ownership|takes? (a )?stake|raises? stake|builds? (a )?position)\b/i;

/**
 * Classifies a news item into a specific event type.
 * Patterns are evaluated from most-specific to least-specific.
 */
export function classifyEventType(item: NewsItem): EventClassification {
  const text = `${item.title} ${item.summary ?? ""}`;

  if (EARNINGS_BEAT.test(text)) return { eventType: "earnings_beat", confidence: "high", label: "Earnings Beat" };
  if (EARNINGS_MISS.test(text)) return { eventType: "earnings_miss", confidence: "high", label: "Earnings Miss" };
  if (GUIDANCE_RAISE.test(text)) return { eventType: "guidance_raise", confidence: "high", label: "Guidance Raise" };
  if (GUIDANCE_CUT.test(text)) return { eventType: "guidance_cut", confidence: "high", label: "Guidance Cut" };
  if (EARNINGS_GENERAL.test(text)) return { eventType: "earnings", confidence: "high", label: "Earnings" };
  if (INSIDER_BUY.test(text)) return { eventType: "insider_buy", confidence: "high", label: "Insider Buy" };
  if (INSIDER_SALE.test(text)) return { eventType: "insider_sale", confidence: "high", label: "Insider Sale" };
  if (CLINICAL_RESULT.test(text)) return { eventType: "clinical_result", confidence: "high", label: "Clinical Result" };
  if (ANALYST_UPGRADE.test(text)) return { eventType: "analyst_upgrade", confidence: "high", label: "Analyst Upgrade" };
  if (ANALYST_DOWNGRADE.test(text)) return { eventType: "analyst_downgrade", confidence: "high", label: "Analyst Downgrade" };
  if (CONTRACT_WIN.test(text)) return { eventType: "contract_win", confidence: "high", label: "Contract Win" };
  if (ACQUISITION.test(text)) return { eventType: "acquisition", confidence: "high", label: "Acquisition" };
  if (PARTNERSHIP.test(text)) return { eventType: "partnership", confidence: "medium", label: "Partnership" };
  if (REGULATORY.test(text)) return { eventType: "regulatory", confidence: "medium", label: "Regulatory" };
  if (MACRO.test(text)) return { eventType: "macro", confidence: "medium", label: "Macro" };
  if (EARNINGS_PREVIEW.test(text)) return { eventType: "earnings_preview", confidence: "medium", label: "Earnings Preview" };
  if (OWNERSHIP_CHANGE.test(text)) return { eventType: "ownership_change", confidence: "medium", label: "Ownership Change" };
  if (PRODUCT_LAUNCH.test(text)) return { eventType: "product_launch", confidence: "low", label: "Product Launch" };

  return { eventType: "other", confidence: "low", label: "Other" };
}

// ──────────────────────────────────────────────
// Event-type tier mapping for executive priority
// ──────────────────────────────────────────────
export const EVENT_TIER: Record<EventType, 1 | 2 | 3> = {
  earnings_beat: 1,
  earnings_miss: 1,
  guidance_raise: 1,
  guidance_cut: 1,
  earnings: 1,
  analyst_upgrade: 1,
  analyst_downgrade: 1,
  clinical_result: 1,
  regulatory: 1,
  contract_win: 2,
  acquisition: 2,
  insider_buy: 2,
  product_launch: 2,
  partnership: 2,
  earnings_preview: 2,
  macro: 2,
  insider_sale: 3,
  ownership_change: 3,
  other: 3,
};
