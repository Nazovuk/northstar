import { mockConnector, mockNews } from "./helpers";
export const yahooFinance = mockConnector("yahoo-finance", "Yahoo Finance", "major", [
  mockNews({ id: "yf-1", title: "Nasdaq vadeli işlemleri yatay seyrediyor", summary: "Piyasa fiyatlarından normalize edilmiş örnek sinyal.", region: "USA", category: "Markets", portfolioRelevance: "Macro" }),
]);
