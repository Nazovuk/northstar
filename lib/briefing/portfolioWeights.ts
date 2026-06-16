export interface PortfolioWeight {
  ticker: string;
  weight: number;
}

export const portfolioWeights: PortfolioWeight[] = [
  { ticker: "AMD", weight: 0.18 },
  { ticker: "NBIS", weight: 0.14 },
  { ticker: "DELL", weight: 0.13 },
  { ticker: "RR", weight: 0.16 },
  { ticker: "UNH", weight: 0.17 },
  { ticker: "ONDS", weight: 0.08 },
  { ticker: "TEM", weight: 0.14 },
];

export function portfolioWeightFor(ticker: string): number {
  return portfolioWeights.find((item) => item.ticker === ticker.toUpperCase())?.weight ?? 0;
}

export function portfolioWeightPoints(ticker: string): number {
  return Math.round(portfolioWeightFor(ticker) * 35);
}
