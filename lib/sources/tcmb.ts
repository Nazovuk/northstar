import { mockConnector, mockNews } from "./helpers";
export const tcmb = mockConnector("tcmb", "TCMB", "official", [
  mockNews({ id: "tcmb-1", title: "Türkiye’de enflasyon beklentileri geriliyor", summary: "TCMB verisinden normalize edilmiş makro sinyal.", region: "Türkiye", category: "Macro", portfolioRelevance: "Macro", impactScore: 8 }),
]);
