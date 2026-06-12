import type { DailyBrief, NewsItem, SourceConfig, UserSettings } from "@/types";
import { filterAndScore } from "@/lib/filtering/score";

const news: NewsItem[] = [
  { id: "n1", title: "İngiltere büyüme görünümü dirençli kalıyor", summary: "Hizmet sektörü verileri beklentinin üzerinde; BOE faiz patikası için temkinli iyimserlik.", region: "UK", category: "Macro", source: "ONS / BBC", sourceTier: "official", publishedAt: "08:12", originalLanguage: "en", displayLanguage: "tr", relevanceScore: 8, impactScore: 7, urgencyScore: 6, sourceReliabilityScore: 9, noiseScore: 1, portfolioRelevance: "Macro" },
  { id: "n2", title: "Sterlin, ücret verisi sonrası güçlendi", summary: "GBP/USD 1,28 üzerinde; piyasa ilk faiz indirimi beklentisini öteledi.", region: "UK", category: "Markets", source: "BOE / Yahoo Finance", publishedAt: "09:40", originalLanguage: "en", displayLanguage: "tr", relevanceScore: 8, impactScore: 7, urgencyScore: 7, sourceReliabilityScore: 8, noiseScore: 2 },
  { id: "n3", title: "Türkiye’de enflasyon beklentileri geriliyor", summary: "Piyasa katılımcıları anketi yıl sonu tahmininde sınırlı iyileşmeye işaret ediyor.", region: "Türkiye", category: "Macro", source: "TCMB", sourceTier: "official", publishedAt: "10:05", originalLanguage: "tr", displayLanguage: "tr", relevanceScore: 9, impactScore: 8, urgencyScore: 7, sourceReliabilityScore: 10, noiseScore: 1, portfolioRelevance: "Macro" },
  { id: "n3b", title: "Türkiye’de enflasyon beklentileri geriliyor", summary: "Aynı hikâyenin ikinci kaynak örneği.", region: "Türkiye", category: "Macro", source: "Yahoo Finance", sourceTier: "major", publishedAt: "10:08", originalLanguage: "tr", displayLanguage: "tr", relevanceScore: 7, impactScore: 7, urgencyScore: 6, sourceReliabilityScore: 8, noiseScore: 1, portfolioRelevance: "Macro" },
  { id: "n4", title: "BIST bankacılık hisseleri pozitif ayrışıyor", summary: "Yabancı giriş sinyali ve marj beklentileri sektör endeksini destekledi.", region: "Türkiye", category: "Markets", source: "KAP / Yahoo Finance", publishedAt: "11:20", originalLanguage: "tr", displayLanguage: "tr", relevanceScore: 7, impactScore: 6, urgencyScore: 6, sourceReliabilityScore: 8, noiseScore: 2 },
  { id: "n5", title: "Fed yetkilileri sabır mesajını koruyor", summary: "Enflasyonda kalıcı düşüş görülmeden faiz indirimi için acele edilmeyecek.", region: "Dünya", category: "Macro", source: "Federal Reserve", sourceTier: "official", publishedAt: "07:45", originalLanguage: "en", displayLanguage: "tr", relevanceScore: 9, impactScore: 9, urgencyScore: 8, sourceReliabilityScore: 10, noiseScore: 1, portfolioRelevance: "Macro" },
  { id: "n6", title: "Yapay zekâ altyapı harcamaları hız kesmiyor", summary: "Büyük bulut sağlayıcıların yatırım planları çip ve sunucu tedarik zincirini destekliyor.", region: "Dünya", category: "AI", source: "Company IR", sourceTier: "official", publishedAt: "06:55", originalLanguage: "en", displayLanguage: "tr", relevanceScore: 9, impactScore: 8, urgencyScore: 6, sourceReliabilityScore: 8, noiseScore: 1, portfolioRelevance: "Sector", relatedTickers: ["AMD", "DELL", "NBIS"] },
  { id: "n7", title: "Petrol, arz görünümüyle dar bantta", summary: "Brent, OPEC+ sinyalleri öncesinde 82 dolar çevresinde dengeleniyor.", region: "Dünya", category: "Energy", source: "EIA / Reuters", publishedAt: "08:30", originalLanguage: "en", displayLanguage: "tr", relevanceScore: 6, impactScore: 6, urgencyScore: 5, sourceReliabilityScore: 8, noiseScore: 2 },
  { id: "n8", title: "Savunma bütçesi görüşmeleri gündemde", summary: "İngiltere hükümeti uzun vadeli harcama planını parlamentoya sunmaya hazırlanıyor.", region: "UK", category: "Defence", source: "GOV.UK", publishedAt: "12:10", originalLanguage: "en", displayLanguage: "tr", relevanceScore: 6, impactScore: 5, urgencyScore: 4, sourceReliabilityScore: 9, noiseScore: 2 },
  { id: "n9", title: "Yeni teknoloji konferansı duyuruldu", summary: "Sektör oyuncuları gelecek ay Londra'da buluşacak.", region: "UK", category: "Technology", source: "Google News RSS", publishedAt: "12:40", originalLanguage: "en", displayLanguage: "tr", relevanceScore: 2, impactScore: 2, urgencyScore: 2, sourceReliabilityScore: 4, noiseScore: 5 },
  { id: "n10", title: "Tempus AI expands clinical AI platform adoption", summary: "Healthcare providers adopt new genomics diagnostics tools.", region: "USA", category: "Healthcare", source: "Company IR", publishedAt: "14:00", originalLanguage: "en", displayLanguage: "tr", relevanceScore: 8, impactScore: 7, urgencyScore: 6, sourceReliabilityScore: 9, noiseScore: 1 },
];

export const defaultSettings: UserSettings = {
  watchlist: [
    "AMD",
    "NBIS",
    "DELL",
    "RR",
    "UNH",
    "ONDS",
    "TEM"
  ],
  regions: ["North America", "Europe"],
  countries: ["UK", "Türkiye", "USA", "China"],
  sectors: ["Semiconductors", "Healthcare", "Energy", "Defence", "Technology"],
  themes: ["AI", "Robotics", "Inflation", "Crypto"],
  sourceStates: {},
  language: "Turkish",
  density: "Standard",
  maxNewsPerSection: 5,
  sportsEnabled: false,
  cryptoEnabled: true,
  turkeyEnabled: true,
  portfolioEnabled: true,
};

export const brief: DailyBrief = {
  id: "brief-today",
  date: "11 Haziran 2026, Perşembe",
  title: "Günün Özeti",
  summary: [
    { whatHappened: "Middle East tensions increased.", whyItMatters: "Energy markets may remain volatile.", portfolioImpact: "Indirect risk pressure on AMD, NBIS and DELL." },
    { whatHappened: "Fed maintained a patient stance on interest rates.", whyItMatters: "Limits risk appetite and caps upside for equities.", portfolioImpact: "Neutral for broad index; growth stocks may face temporary headwinds." },
    { whatHappened: "AI infrastructure investments remain robust.", whyItMatters: "Cloud providers are sustaining capital expenditure on next-gen chips.", portfolioImpact: "Direct positive signal for AMD and DELL medium-term revenue." }
  ],
  narrativeBrief: {
    portfolioMarkets: { text: "Portföy tarafında izlenmesi gereken nokta, AI hızlandırıcı talebinin güçlü kalması. Bulut yatırımları veri merkezi gelir görünümünü destekliyor. Ayrıca yeni kapasite yatırımı açıklandı konusu da yakından izleniyor.", sources: [] },
    turkey: { text: "Türkiye gündeminde fiyatlama etkisi yaratabilecek başlık, Türkiye’de enflasyon beklentilerinin gerilemesi. Piyasa katılımcıları anketi yıl sonu tahmininde sınırlı iyileşmeye işaret ediyor. Ayrıca BIST bankacılık hisseleri pozitif ayrışıyor konusu da yakından izleniyor.", sources: [] },
    uk: { text: "UK tarafında makro görünümü etkileyen unsur, İngiltere büyüme görünümünün dirençli kalması. Hizmet sektörü verileri beklentinin üzerinde; BOE faiz patikası için temkinli iyimserlik. Ayrıca Sterlin, ücret verisi sonrası güçlendi konusu da yakından izleniyor.", sources: [] },
    world: { text: "Piyasa açısından ana sinyal, Fed yetkililerinin sabır mesajını koruması. Enflasyonda kalıcı düşüş görülmeden faiz indirimi için acele edilmeyecek. Ayrıca yapay zekâ altyapı harcamaları hız kesmiyor konusu da yakından izleniyor.", sources: [] },
    crypto: { text: "Kripto varlıklar tarafında ana odak, Bitcoin fiyatlamasındaki hareketlilik. Piyasada risk iştahının belirleyicisi olmaya devam ediyor.", sources: [] },
  },
  intelligenceStates: [
    { id: "risk", label: "Risk Appetite", value: "Neutral" },
    { id: "ai", label: "AI Infrastructure", value: "Positive" },
    { id: "energy", label: "Energy Risk", value: "Elevated" },
    { id: "uk", label: "UK Economy", value: "Healthy" },
    { id: "geopolitics", label: "Geopolitical Risk", value: "Rising" }
  ],
  markets: [
    { symbol: "SPX", name: "S&P 500", value: "5,428.31", change: 0.34 },
    { symbol: "NDX", name: "Nasdaq", value: "19,074.22", change: 0.12 },
    { symbol: "UKX", name: "FTSE 100", value: "8,241.18", change: -0.21 },
    { symbol: "XU100", name: "BIST 100", value: "10,382.44", change: 1.14 },
    { symbol: "BRENT", name: "Brent", value: "$82.16", change: -0.08 },
    { symbol: "GOLD", name: "Gold", value: "$2,328", change: 0.48 },
    { symbol: "BTC", name: "Bitcoin", value: "$68,420", change: 1.82 },
    { symbol: "GBPUSD", name: "GBP/USD", value: "1.2814", change: 0.31 },
    { symbol: "USDTRY", name: "USD/TRY", value: "32.44", change: 0.09 },
  ],
  portfolioSignals: [
    { ticker: "AMD", headline: "AI hızlandırıcı talebi güçlü kalıyor", impact: "Positive" as any, relevanceScore: 9, explanation: "Bulut yatırımları veri merkezi gelir görünümünü destekliyor.", source: "Company IR", convictionScore: 88, priorityScore: 90, sourceDiversity: "Multiple Sources", diagnostics: { impact: 8, sentiment: 8, diversity: 6, freshness: 8, reliability: 9 } },
    { ticker: "NBIS", headline: "Yeni kapasite yatırımı açıklandı", impact: "Positive" as any, relevanceScore: 8, explanation: "Büyüme anlatısını güçlendiriyor, uygulama riski izlenmeli.", source: "SEC Filing", convictionScore: 75, priorityScore: 78, sourceDiversity: "Original Source", diagnostics: { impact: 7, sentiment: 7, diversity: 4, freshness: 5, reliability: 10 } },
    { ticker: "DELL", headline: "Sunucu sipariş görünümü iyileşti", impact: "Positive" as any, relevanceScore: 8, explanation: "AI sunucu karması marjlara katkı sağlayabilir.", source: "Company IR", convictionScore: 82, priorityScore: 85, sourceDiversity: "Independent Sources", diagnostics: { impact: 8, sentiment: 8, diversity: 7.5, freshness: 9, reliability: 9 } },
    { ticker: "RR", headline: "Teslimat takvimi teyit edildi", impact: "Neutral", relevanceScore: 7, explanation: "Beklentide değişiklik yok; nakit akışı görünümü korunuyor.", source: "Company IR", convictionScore: 65, priorityScore: 68, sourceDiversity: "Multiple Sources", diagnostics: { impact: 6, sentiment: 5, diversity: 6, freshness: 7, reliability: 9 } },
    { ticker: "UNH", headline: "Maliyet trendi yakından izleniyor", impact: "Negative" as any, relevanceScore: 9, explanation: "Medikal maliyet oranındaki baskı kısa vadeli risk yaratıyor.", source: "SEC Filing", convictionScore: 92, priorityScore: 95, sourceDiversity: "Widespread Coverage", diagnostics: { impact: 9, sentiment: 3, diversity: 10, freshness: 9, reliability: 10 } },
    { ticker: "ONDS", headline: "Yeni sözleşme duyurusu", impact: "Positive" as any, relevanceScore: 6, explanation: "Gelir katkısı olumlu ancak ölçeği henüz sınırlı.", source: "Company IR", convictionScore: 72, priorityScore: 74, sourceDiversity: "Original Source", diagnostics: { impact: 7, sentiment: 7, diversity: 4, freshness: 8, reliability: 9 } },
  ],
  news: filterAndScore(news),
  events: [
    { id: "e1", date: "Bugün", time: "13:30", country: "USA", event: "TÜFE (CPI)", importance: "High", period: "Today" },
    { id: "e2", date: "Bugün", time: "19:00", country: "USA", event: "FOMC Kararı", importance: "High", period: "Today" },
    { id: "e3", date: "Cuma", time: "07:00", country: "UK", event: "Aylık GSYH", importance: "High", period: "This week" },
    { id: "e4", date: "Cuma", time: "10:00", country: "Türkiye", event: "TCMB Beklenti Anketi", importance: "Medium", period: "This week" },
    { id: "e5", date: "Cuma", time: "21:00", country: "USA", event: "Adobe Bilançosu", importance: "Medium", period: "This week" },
    { id: "e6", date: "Perşembe", time: "21:05", country: "USA", event: "AMD Yatırımcı Etkinliği", importance: "Medium", period: "This week" },
    { id: "e7", date: "Perşembe", time: "12:00", country: "Türkiye", event: "TCMB Faiz Kararı", importance: "High", period: "This week" },
    { id: "e8", date: "Perşembe", time: "12:00", country: "UK", event: "BOE Faiz Kararı", importance: "High", period: "This week" },
  ],
  stats: { scanned: 124, kept: 21, ignored: 103, mustKnow: 7 },
};

export const sources: SourceConfig[] = [
  { id: "s1", name: "Google News RSS", description: "Geniş başlık taraması ve konu keşfi.", categories: ["General", "Politics"], status: "Ready", type: "RSS", reliability: 6 },
  { id: "s2", name: "Yahoo Finance", description: "Piyasa fiyatları ve şirket haberleri.", categories: ["Markets", "Portfolio"], status: "Ready", type: "Public page", reliability: 7 },
  { id: "s3", name: "SEC Filings", description: "ABD şirketlerinin resmi bildirimleri.", categories: ["Portfolio"], status: "Ready", type: "Filing", reliability: 10 },
  { id: "s4", name: "Company IR Pages", description: "Bilanço, sunum ve şirket açıklamaları.", categories: ["Portfolio"], status: "Ready", type: "Public page", reliability: 9 },
  { id: "s5", name: "TCMB", description: "Faiz kararları, raporlar ve veri setleri.", categories: ["Türkiye", "Macro"], status: "Ready", type: "Official API", reliability: 10 },
  { id: "s6", name: "TÜİK", description: "Türkiye resmi istatistikleri.", categories: ["Türkiye", "Macro"], status: "Planned", type: "Official API", reliability: 10 },
  { id: "s7", name: "KAP", description: "Borsa İstanbul şirket bildirimleri.", categories: ["Türkiye", "Portfolio"], status: "Planned", type: "Public page", reliability: 10 },
  { id: "s8", name: "GOV.UK", description: "İngiltere resmi duyuruları ve politika belgeleri.", categories: ["UK", "Politics"], status: "Ready", type: "RSS", reliability: 10 },
  { id: "s9", name: "BBC / Reuters / AP", description: "Doğrulanmış küresel gündem sinyalleri.", categories: ["General"], status: "Planned", type: "RSS", reliability: 9 },
];

export const archiveBriefs = [
  { date: "10 Haziran 2026", title: "Faiz beklentileri ve AI altyapı momentumu", mustKnow: 6, readTime: "4 dk" },
  { date: "9 Haziran 2026", title: "Sterlin güçlenirken enerji piyasası dengede", mustKnow: 5, readTime: "3 dk" },
  { date: "8 Haziran 2026", title: "Portföyde bilanço sonrası ayrışma", mustKnow: 7, readTime: "5 dk" },
  { date: "7 Haziran 2026", title: "Haftaya başlarken izlenecek beş sinyal", mustKnow: 5, readTime: "4 dk" },
];
