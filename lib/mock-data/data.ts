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
  { id: "n10", title: "Tempus AI expands clinical AI platform adoption", summary: "Healthcare providers adopt new genomics diagnostics tools.", region: "USA", category: "Healthcare", source: "Company IR", publishedAt: "14:00", originalLanguage: "en", displayLanguage: "tr", relevanceScore: 8, impactScore: 7, urgencyScore: 6, sourceReliabilityScore: 9, noiseScore: 1, relatedTickers: ["TEM"] },
];

export const defaultSettings: UserSettings = {
  watchlist: [],
  portfolioHoldings: [],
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
  summary: [],
  narrativeBrief: {
    portfolioMarkets: { text: "Portföy tanımlandıktan sonra kişisel piyasa etkileri burada üretilir.", sources: [] },
    turkey: { text: "Türkiye gündeminde fiyatlama etkisi yaratabilecek başlık, Türkiye’de enflasyon beklentilerinin gerilemesi. Piyasa katılımcıları anketi yıl sonu tahmininde sınırlı iyileşmeye işaret ediyor. Ayrıca BIST bankacılık hisseleri pozitif ayrışıyor konusu da yakından izleniyor.", sources: [] },
    uk: { text: "UK tarafında makro görünümü etkileyen unsur, İngiltere büyüme görünümünün dirençli kalması. Hizmet sektörü verileri beklentinin üzerinde; BOE faiz patikası için temkinli iyimserlik. Ayrıca Sterlin, ücret verisi sonrası güçlendi konusu da yakından izleniyor.", sources: [] },
    world: { text: "Piyasa açısından ana sinyal, Fed yetkililerinin sabır mesajını koruması. Enflasyonda kalıcı düşüş görülmeden faiz indirimi için acele edilmeyecek. Ayrıca yapay zekâ altyapı harcamaları hız kesmiyor konusu da yakından izleniyor.", sources: [] },
    crypto: { text: "Kripto varlıklar tarafında ana odak, Bitcoin fiyatlamasındaki hareketlilik. Piyasada risk iştahının belirleyicisi olmaya devam ediyor.", sources: [] },
  },
  structuredIntelligence: [],
  intelligenceStates: [
    { id: "risk", label: "Risk Appetite", value: "Neutral" },
    { id: "ai", label: "AI Infrastructure", value: "Positive" },
    { id: "energy", label: "Energy Risk", value: "Elevated" },
    { id: "uk", label: "UK Economy", value: "Healthy" },
    { id: "geopolitics", label: "Geopolitical Risk", value: "Rising" }
  ],
  markets: [],
  portfolioSignals: [],
  news: filterAndScore(news),
  events: [],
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
