export interface WatchlistEntry {
  ticker: string;
  companyName: string;
  aliases: string[];
  sector: string;
  industry: string;
  country: string;
  exchange: string;
  keywords: string[];
}

export const WatchlistRegistry: WatchlistEntry[] = [
  {
    ticker: "TEM",
    companyName: "Tempus AI",
    aliases: ["Tempus", "Tempus AI", "Tempus AI Inc"],
    sector: "Healthcare AI",
    industry: "Precision Medicine",
    country: "USA",
    exchange: "NASDAQ",
    keywords: ["genomics", "precision medicine", "clinical ai", "diagnostics"]
  },
  {
    ticker: "AMD",
    companyName: "Advanced Micro Devices",
    aliases: ["AMD", "Advanced Micro Devices", "Advanced Micro"],
    sector: "Semiconductors",
    industry: "Technology",
    country: "USA",
    exchange: "NASDAQ",
    keywords: ["ai chips", "gpu", "accelerators", "data center", "epyc", "ryzen", "mi300"]
  },
  {
    ticker: "NBIS",
    companyName: "Nebius",
    aliases: ["NBIS", "Nebius", "Nebius Group"],
    sector: "Technology",
    industry: "AI Infrastructure",
    country: "Netherlands",
    exchange: "NASDAQ",
    keywords: ["gpu cloud", "ai infrastructure", "data center", "nvidia h100"]
  },
  {
    ticker: "DELL",
    companyName: "Dell Technologies",
    aliases: ["Dell", "Dell Tech"],
    sector: "Technology",
    industry: "Computer Hardware",
    country: "USA",
    exchange: "NYSE",
    keywords: ["ai servers", "enterprise it", "infrastructure", "pcs"]
  },
  {
    ticker: "RR",
    companyName: "Rolls-Royce",
    aliases: ["Rolls Royce", "Rolls-Royce Holdings"],
    sector: "Defence",
    industry: "Aerospace",
    country: "UK",
    exchange: "LSE",
    keywords: ["civil aerospace", "defense", "power systems", "smr"]
  },
  {
    ticker: "UNH",
    companyName: "UnitedHealth Group",
    aliases: ["UnitedHealth", "UNH"],
    sector: "Healthcare",
    industry: "Managed Healthcare",
    country: "USA",
    exchange: "NYSE",
    keywords: ["optum", "health insurance", "medicare"]
  },
  {
    ticker: "ONDS",
    companyName: "Ondas Holdings",
    aliases: ["Ondas"],
    sector: "Technology",
    industry: "Wireless Networks",
    country: "USA",
    exchange: "NASDAQ",
    keywords: ["drones", "wireless", "industrial automation"]
  },
  {
    ticker: "CELH",
    companyName: "Celsius Holdings",
    aliases: ["Celsius", "Celsius Holdings Inc"],
    sector: "Consumer Goods",
    industry: "Beverages",
    country: "USA",
    exchange: "NASDAQ",
    keywords: ["energy drinks", "beverages", "fitness", "consumer"]
  }
];
