import { mockConnector, mockNews } from "./helpers";
export const secFilings = mockConnector("sec-filings", "SEC Filings", "official", [
  mockNews({ id: "sec-1", title: "UNH yeni resmi bildirim yayımladı", summary: "Şirket bildiriminden normalize edilmiş doğrudan portföy sinyali.", region: "USA", category: "Markets", portfolioRelevance: "Direct", relatedTickers: ["UNH"], urgencyScore: 8 }),
]);
