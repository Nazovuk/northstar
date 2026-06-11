import { mockConnector, mockNews } from "./helpers";
export const govUk = mockConnector("gov-uk", "GOV.UK", "official", [
  mockNews({ id: "gov-1", title: "İngiltere savunma bütçesi görüşmeleri gündemde", summary: "Resmi açıklamadan normalize edilmiş politika sinyali.", region: "UK", category: "Defence", portfolioRelevance: "Sector", relatedTickers: ["RR"] }),
]);
