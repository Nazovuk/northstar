import type { PortfolioImpactAlert } from "@/types";

export interface CompanyIdentity {
  ticker: string;
  displayName: string;
  terms: string[];
}

const companyIdentities: Record<string, Omit<CompanyIdentity, "ticker">> = {
  AAPL: { displayName: "Apple", terms: ["apple", "apple inc", "iphone maker"] },
  NVDA: { displayName: "NVIDIA", terms: ["nvidia", "nvidia corp"] },
  AMD: { displayName: "AMD", terms: ["amd", "advanced micro devices"] },
  NBIS: { displayName: "Nebius", terms: ["nbis", "nebius", "nebius group"] },
  DELL: { displayName: "Dell", terms: ["dell", "dell technologies"] },
  CELH: { displayName: "Celsius Holdings", terms: ["celh", "celsius", "celsius holdings"] },
  UNH: { displayName: "UnitedHealth", terms: ["unh", "unitedhealth", "unitedhealth group"] },
  RR: { displayName: "Rolls-Royce", terms: ["rr", "rolls-royce", "rolls royce", "rolls-royce holdings"] },
  ONDS: { displayName: "Ondas", terms: ["onds", "ondas", "ondas holdings"] },
  TEM: { displayName: "Tempus AI", terms: ["tem", "tempus ai", "tempus"] },
  TSLA: { displayName: "Tesla", terms: ["tsla", "tesla", "tesla inc"] },
  AMZN: { displayName: "Amazon", terms: ["amzn", "amazon", "amazon.com", "aws"] },
  MSFT: { displayName: "Microsoft", terms: ["msft", "microsoft", "windows maker"] },
  META: { displayName: "Meta", terms: ["meta", "meta platforms", "facebook", "zuckerberg"] },
  GOOGL: { displayName: "Alphabet", terms: ["googl", "alphabet", "google"] },
};
const knownCompanyTickers = Object.keys(companyIdentities);
const genericImpactPatterns = [
  /\b(positive|negative|neutral|direct|indirect) impact\b/i,
  /\brisk pressure\b/i,
  /\bmay affect markets\b|\bcould influence sentiment\b/i,
  /\banalyst rating and target revisions may (support|pressure) valuation/i,
  /\bthe catalyst may change (revenue|operating assumptions)/i,
  /\bmanagement commentary, target revisions, and sector peer reactions\b/i,
];

function normalize(value: string): string {
  return value.toLocaleLowerCase("en").replace(/[–—]/g, "-");
}

function termIndex(text: string, term: string): number {
  return normalize(text).search(new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i"));
}

export function getCompanyIdentity(ticker: string): CompanyIdentity {
  const normalizedTicker = ticker.toUpperCase();
  const known = companyIdentities[normalizedTicker];
  return {
    ticker: normalizedTicker,
    displayName: known?.displayName ?? normalizedTicker,
    terms: Array.from(new Set([normalizedTicker.toLowerCase(), ...(known?.terms ?? [])])),
  };
}

export function referencesCompany(text: string, ticker: string): boolean {
  return getCompanyIdentity(ticker).terms.some((term) => termIndex(text, term) >= 0);
}

export function headlinePrimaryCompany(text: string, watchedTickers: string[]): string | undefined {
  const matches = watchedTickers
    .map((ticker) => {
      const identity = getCompanyIdentity(ticker);
      const indexes = identity.terms.map((term) => termIndex(text, term)).filter((index) => index >= 0);
      return { ticker: identity.ticker, index: indexes.length ? Math.min(...indexes) : -1 };
    })
    .filter((match) => match.index >= 0)
    .sort((a, b) => a.index - b.index);

  return matches[0]?.ticker;
}

export function isGenericImpactText(text: string): boolean {
  return genericImpactPatterns.some((pattern) => pattern.test(text));
}

export function validatePortfolioImpactAlert(alert: PortfolioImpactAlert): { valid: boolean; reason?: string } {
  const requiredFields: Array<[string, string]> = [
    ["whatHappened", alert.whatHappened],
    ["whyItMatters", alert.whyItMatters],
    ["portfolioImpact", alert.portfolioImpact],
    ["whatToWatchNext", alert.whatToWatchNext],
  ];

  for (const [field, value] of requiredFields) {
    if (!referencesCompany(value, alert.ticker)) {
      return { valid: false, reason: `${field} does not reference ${alert.ticker}` };
    }
    const primaryCompany = headlinePrimaryCompany(value, knownCompanyTickers);
    if (primaryCompany && primaryCompany !== alert.ticker) {
      return { valid: false, reason: `${field} primarily references ${primaryCompany}, not ${alert.ticker}` };
    }
    if (field === "portfolioImpact" && /^(direct|indirect|neutral|positive|negative) impact|risk pressure$/i.test(value.trim())) {
      return { valid: false, reason: "portfolioImpact is generic and lacks a concrete consequence" };
    }
    if (field !== "whatHappened" && isGenericImpactText(value)) {
      return { valid: false, reason: `${field} contains generic impact language` };
    }
  }

  return { valid: true };
}

export function validatePortfolioImpactAlerts(
  alerts: PortfolioImpactAlert[] | undefined,
  logContext: "server" | "render",
): PortfolioImpactAlert[] {
  return (alerts ?? []).filter((alert) => {
    const result = validatePortfolioImpactAlert(alert);
    if (!result.valid) {
      console.warn("[Northstar Portfolio Impact Validation] discarded", {
        context: logContext,
        ticker: alert.ticker,
        alertId: alert.id,
        reason: result.reason,
        headline: alert.whatHappened,
      });
    }
    return result.valid;
  });
}
