const clickbaitPatterns: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\b(fantastic|amazing|incredible)\b/i, reason: "sensational adjective" },
  { pattern: /\b(best|top|hot)\s+(ai\s+)?stock\b/i, reason: "promotional stock ranking" },
  { pattern: /\bmillionaire[- ]maker\b/i, reason: "promotional wealth claim" },
  { pattern: /\b(skyrocket(?:s|ed|ing)?|surg(?:e|es|ed|ing)|soar(?:s|ed|ing)?|crash(?:es|ed|ing)?|tumbl(?:e|es|ed|ing)|explode(?:s|d|ing)?|plung(?:e|es|ed|ing)|rall(?:y|ies|ied|ing)|pops?)\b/i, reason: "sensational price-move language" },
  { pattern: /\b(buy|sell)\s+now\b/i, reason: "direct trading call" },
  { pattern: /\bwhy (investors|you) should (buy|sell)\b/i, reason: "promotional trading advice" },
  { pattern: /\bupgrad(?:e|ed|ing) to buy\b|\bdowngrad(?:e|ed|ing) to sell\b/i, reason: "promotional analyst-call framing" },
  { pattern: /\b(bullish|bearish) case\b|\bmoat vs\.?\b/i, reason: "opinion-style investment thesis" },
  { pattern: /\b(my|our) (view|take|thesis)\b|\b(bull|bear) thesis\b|\bplease don'?t\b/i, reason: "opinion-only investment thesis" },
  { pattern: /\bperfect storm\b|\banalyst warns\b|\bnamed .{0,50} of the year\b|\bawards? 20\d{2}\b/i, reason: "generic opinion or award filler" },
  { pattern: /\bquestions? .{0,80} must answer\b/i, reason: "opinion-style commentary" },
  { pattern: /\bopinion\b|\brankings?\b|\bis disrupting investment\b/i, reason: "opinion or editorial filler" },
  { pattern: /^why\b/i, reason: "editorial explainer headline" },
  { pattern: /\bis it too late to buy\b|\bopportunity emerging\b|\bstock to buy\b/i, reason: "promotional question headline" },
  { pattern: /\bwhy is .{0,60} stock\b|\bstock hits? (?:a )?(?:52-week|record) high\b/i, reason: "price-move teaser headline" },
  { pattern: /\byou won't believe\b|\bshocking\b|\bşok\b|\binanılmaz\b|\bkaçırmayın\b/i, reason: "sensational clickbait language" },
  { pattern: /son dak[iİ]ka|sert y[üÜ]kseli[şŞ]|rekor y[üÜ]kseli[şŞ]|u[çÇ]u[şŞ]a ge[çÇ]ti|co[şŞ]tu/i, reason: "sensational Turkish market language" },
  { pattern: /yatırımcılara uyarı|asıl belirleyici unsuru a[çÇ]ıkladı/i, reason: "editorial teaser headline" },
];

export function headlineQualityRejectionReason(title: string): string | undefined {
  return clickbaitPatterns.find(({ pattern }) => pattern.test(title))?.reason;
}

export function isInstitutionalHeadline(title: string): boolean {
  return !headlineQualityRejectionReason(title);
}
