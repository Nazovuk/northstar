import { mockConnector, mockNews } from "./helpers";
export const companyInvestorRelations = mockConnector("company-ir", "Company Investor Relations", "official", [
  mockNews({ id: "ir-1", title: "AMD veri merkezi görünümünü teyit etti", summary: "Şirket IR sayfasından normalize edilmiş doğrudan sinyal.", region: "USA", category: "AI", portfolioRelevance: "Direct", relatedTickers: ["AMD"], impactScore: 8 }),
]);
