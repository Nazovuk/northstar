import { getSourceReliability } from "@/lib/filtering/score";
import { isInstitutionalHeadline } from "@/lib/filtering/headlineQuality";
import type { NewsItem } from "@/types";

const rejectedContent = /celebrity|royal family|fashion|lifestyle|travel|recipe|film|music|football|soccer|dating|horoscope|opinion:|commentary|columnist|why .* still haunts|culture war|interpol|şüpheli|yakalandı|arrested|crime/i;
const materialAnchor = /econom|ekonomi|inflation|enflasyon|interest rate|faiz|central bank|merkez bankası|bank of england|boe|fed|tcmb|budget|bütçe|tax|vergi|tariff|sanction|yaptırım|regulat|düzenle|trade|ticaret|energy|enerji|oil|petrol|gas|defence|defense|savunma|market|piyasa|borsa|stock|hisse|bond|tahvil|currency|döviz|sterling|sterlin|lira|gdp|growth|büyüme|employment|istihdam|wage|ücret|supply chain|earnings|bilanço|bank|banka|investment|yatırım/i;
const turkeyMaterialAnchor = /ekonomi|enflasyon|faiz|tcmb|merkez bankası|bütçe|vergi|spk|düzenle|ticaret|ihracat|ithalat|enerji|petrol|savunma|piyasa|borsa istanbul|bist|hisse|tahvil|döviz|lira|büyüme|istihdam|ücret|bilanço|yatırım/i;
const actionVerb = /raises|cuts|approves|rejects|announces|reports|falls|rises|slows|accelerates|expands|contracts|sanctions|regulates|votes|launches|halts|warns|signals|intercepts|signs|reaches|agrees|extends|plans|targets|begins|starts|joins|bans|banned|picks|backs|awards|reduces|boosts?|wins|secures|government-backed finance|declaration|partnership|cooperation|güçlendi|geriliyor|arttı|azaldı|açıkladı|kararı|indirimi|yükseldi|düştü|başladı|uzattı|imzaladı|anlaştı/i;
const rejectedNewsAuthority = /tradingview|stocktwits|community post|community analysis|user analysis|user-generated|social commentary/i;
const communityTitlePattern = /\biçin\b.{0,80}\btarafından\b|piyasa[_\s-]*takipcisi|community prediction|my prediction|trade idea|trading idea/i;
const hardRejectedLifestyle = /celebrity|lifestyle|entertainment|eğlence|formula 1|football|soccer|world cup|horoscope/i;
const awardNoise = /choice awards|best new product|award winner|awards best|company announcement/i;

export function newsAuthorityRejectionReason(item: Pick<NewsItem, "title" | "summary" | "source">): string | undefined {
  const text = `${item.source} ${item.title} ${item.summary}`;
  if (hardRejectedLifestyle.test(text)) return "lifestyle, celebrity, entertainment, or sports content";
  if (rejectedNewsAuthority.test(text)) return "community, social, or user-generated news source";
  if (communityTitlePattern.test(text)) return "community author or prediction-style analysis";
  return undefined;
}

function normalizedTitle(title: string): string {
  return title.toLocaleLowerCase("tr").replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ").trim();
}

export function isSimilarHeadline(left: string, right: string): boolean {
  const a = normalizedTitle(left);
  const b = normalizedTitle(right);
  if (a === b || a.includes(b) || b.includes(a)) return true;
  const leftTokens = new Set(a.split(" ").filter((token) => token.length > 2));
  const rightTokens = new Set(b.split(" ").filter((token) => token.length > 2));
  const overlap = [...leftTokens].filter((token) => rightTokens.has(token)).length;
  const sharedPortfolioEntity = ["amd", "nbis", "dell", "unh", "onds", "tempus", "nebius", "rolls", "royce"].some((entity) => leftTokens.has(entity) && rightTokens.has(entity));
  if (sharedPortfolioEntity && overlap >= 2) return true;
  const sharedCountries = ["uk", "britain", "british", "japan", "japanese", "turkey", "türkiye", "us", "china", "iran", "israel"].filter((entity) => leftTokens.has(entity) && rightTokens.has(entity)).length;
  const sharedPolicyTopic = ["agreement", "declaration", "deal", "summit", "meets", "meeting", "tariff", "trade", "rate", "inflation", "budget", "energy", "defence", "defense"].some((topic) => leftTokens.has(topic) && rightTokens.has(topic));
  if (sharedCountries >= 1 && sharedPolicyTopic && overlap >= 2) return true;
  return overlap >= 2 && overlap / Math.min(leftTokens.size || 1, rightTokens.size || 1) >= 0.5;
}

export function suppressionReason(item: NewsItem): string | undefined {
  const text = `${item.title} ${item.summary}`;
  const authorityReason = newsAuthorityRejectionReason(item);
  if (authorityReason) return authorityReason;
  if (item.sourceTier === "unknown" && item.sourceReliabilityScore <= 3) return "low-authority or unverified publisher";
  if (rejectedContent.test(text) && !materialAnchor.test(text)) return "non-material lifestyle, culture, or opinion content";
  if (item.category === "Politics" && !materialAnchor.test(text)) return "politics without economic, regulatory, market, or sector impact";
  if (awardNoise.test(text) && item.portfolioRelevance !== "Direct") return "award or promotional announcement without portfolio materiality";
  if (!materialAnchor.test(text) && item.portfolioRelevance !== "Direct" && item.portfolioRelevance !== "Sector") return "no identifiable macro, market, regulatory, sector, or portfolio consequence";
  if (!actionVerb.test(text) && item.impactScore < 7) return "no specific causal development";
  return undefined;
}

export function regionalIntelligenceRank(item: NewsItem): number {
  const text = `${item.title} ${item.summary}`;
  const economic = /econom|inflation|rate|central bank|gdp|growth|employment|wage|budget|tax|trade/i.test(text) ? 25 : item.category === "Macro" ? 20 : 0;
  const market = /market|stock|bond|currency|sterling|lira|oil|gas|earnings|bank/i.test(text) ? 25 : item.category === "Markets" ? 20 : 0;
  const portfolio = item.portfolioRelevance === "Direct" ? 30 : item.portfolioRelevance === "Sector" ? 20 : item.portfolioRelevance === "Macro" ? 10 : 0;
  const source = Math.min(20, getSourceReliability(item) * 2);
  return Math.min(100, economic + market + portfolio + source);
}

export function regionalWhyShown(item: NewsItem): string {
  const entity = item.relatedTickers?.length ? item.relatedTickers.join(", ") : item.region;
  if (item.category === "Macro") return `${item.title} gelişmesi ${entity} için faiz, kur veya büyüme beklentilerini değiştirebilir; yatırımcılar tahvil getirileri ve para birimi tepkisini izlemeli.`;
  if (item.category === "Markets") return `${item.title} gelişmesi ${entity} varlıklarında risk primi ve fiyatlama yönünü etkileyebilir; yatırımcılar hacim ve sektör ayrışmasını izlemeli.`;
  if (item.category === "Politics") return `${item.title} gelişmesi ${entity} için bütçe, ticaret veya düzenleme koşullarını değiştirebilir; yatırımcılar uygulama takvimi ve etkilenen sektörleri izlemeli.`;
  return `${item.title} gelişmesi ${entity} sektörünün maliyet, talep veya düzenleme görünümünü etkileyebilir; yatırımcılar şirket açıklamaları ve fiyatlama tepkisini izlemeli.`;
}

export function specificConsequence(item: NewsItem): string | undefined {
  const entity = item.relatedTickers?.length ? item.relatedTickers.join(", ") : item.region;
  const text = `${item.title} ${item.summary}`;
  if (/Fed|BOE|TCMB|central bank|merkez bank/i.test(text)) return `${entity} tahvil getirileri, para birimi ve faiz-hassas sektör değerlemeleri yeniden fiyatlanabilir.`;
  if (/inflation|enflasyon|wage|ücret/i.test(text)) return `${entity} reel faiz ve tüketim görünümü değişebilir; bankalar ve iç talep hisseleri etkilenir.`;
  if (/gdp|growth|production|output|büyüme|üretim/i.test(text)) return `${entity} büyüme patikası, şirket gelir beklentileri ve faiz fiyatlaması değişebilir.`;
  if (/budget|tax|tariff|sanction|regulat|ban\b|banned|bütçe|vergi|yaptırım|düzenle|yasak/i.test(text)) return `${entity} şirketlerinin maliyet, erişim veya vergi yükü doğrudan değişebilir.`;
  if (/trade|economic security|partnership|cooperation|ticaret|ortaklık|işbirliği/i.test(text)) return `${entity} şirketlerinin pazar erişimi, yatırım akışı ve tedarik zinciri seçenekleri değişebilir.`;
  if (/investment|contract|export|government-backed finance|jobs|employment|yatırım|sözleşme|ihracat|istihdam/i.test(text)) return `${entity} yatırım takvimi, istihdam ve tedarikçi gelir beklentileri değişebilir.`;
  if (/capital flow|foreign flow|sıcak para|bond holdings|tahvil stoku/i.test(text)) return `${entity} fonlama maliyeti, para birimi talebi ve hisse-tahvil risk primi değişebilir.`;
  if (/oil|gas|energy|petrol|enerji/i.test(text)) return `${entity} enerji maliyetleri, enflasyon beklentileri ve sektör marjları etkilenebilir.`;
  if (/defence|defense|savunma|military|navy/i.test(text)) return `${entity} savunma siparişleri, bütçe tahsisleri ve tedarikçi gelir görünümü değişebilir.`;
  if (item.portfolioRelevance === "Direct" && item.relatedTickers?.length) return `${entity} gelir, marj veya değerleme beklentileri doğrudan etkilenebilir.`;
  if (/earnings|revenue|guidance|bilanço|gelir/i.test(text)) return `${entity} kâr ve ileri dönem beklentileri yeniden fiyatlanabilir.`;
  if (item.category === "Markets") return `${entity} risk primi, likidite ve sektör ayrışması etkilenebilir.`;
  return undefined;
}

export function specificWatchNext(item: NewsItem): string | undefined {
  const entity = item.relatedTickers?.length ? item.relatedTickers.join(", ") : item.region;
  const text = `${item.title} ${item.summary}`;
  if (/Fed|BOE|TCMB|central bank|merkez bank/i.test(text)) return `${entity} para birimi ve 2 yıllık tahvil getirisindeki ilk piyasa tepkisi.`;
  if (/budget|tax|tariff|sanction|regulat|ban\b|banned|bütçe|vergi|yaptırım|düzenle|yasak/i.test(text)) return `${entity} için uygulama tarihi, kapsam ve etkilenen sektör açıklamaları.`;
  if (/trade|economic security|partnership|cooperation|ticaret|ortaklık|işbirliği/i.test(text)) return `${entity} anlaşmasının uygulama takvimi, yatırım kapsamı ve yararlanacak sektörler.`;
  if (/investment|contract|export|government-backed finance|jobs|employment|yatırım|sözleşme|ihracat|istihdam/i.test(text)) return `${entity} açıklanan yatırım takvimi, sözleşme kilometre taşları ve istihdam teslimatı.`;
  if (/capital flow|foreign flow|sıcak para|bond holdings|tahvil stoku/i.test(text)) return `${entity} yabancı fon akışı, para birimi ve tahvil getirisi tepkisi.`;
  if (/oil|gas|energy|petrol|enerji/i.test(text)) return `Brent fiyatı ile ${entity} enerji ve ulaştırma hisselerindeki marj tepkisi.`;
  if (/defence|defense|savunma|military|navy/i.test(text)) return `${entity} savunma bütçesi, ihale takvimi ve ana yüklenici siparişleri.`;
  if (item.relatedTickers?.length) return `${entity} işlem hacmi, şirket açıklaması ve analist tahmin revizyonları.`;
  if (item.category === "Markets" || item.category === "Macro") return `${entity} para birimi, tahvil getirisi ve ana endeks tepkisi.`;
  return undefined;
}

export function hasSpecificIntelligence(item: NewsItem): boolean {
  return !suppressionReason(item) && Boolean(specificConsequence(item)) && Boolean(specificWatchNext(item));
}

export function qualifyRegionalItems(items: NewsItem[]): NewsItem[] {
  const qualified = items
    .filter((item) => !suppressionReason(item))
    .map((item) => ({ ...item, whyShown: regionalWhyShown(item) }))
    .sort((a, b) => regionalIntelligenceRank(b) - regionalIntelligenceRank(a) || (b.finalScore ?? 0) - (a.finalScore ?? 0));
  const clustered: NewsItem[] = [];
  for (const item of qualified) {
    const existingIndex = clustered.findIndex((existing) => existing.region === item.region && isSimilarHeadline(existing.title, item.title));
    if (existingIndex === -1) {
      clustered.push(item);
      continue;
    }
    const existing = clustered[existingIndex];
    const sourceCount = (existing.sourceCount ?? 1) + (item.sourceCount ?? 1);
    const cleaner = regionalIntelligenceRank(item) > regionalIntelligenceRank(existing) || item.title.length < existing.title.length ? item : existing;
    clustered[existingIndex] = {
      ...cleaner,
      sourceCount,
      source: Array.from(new Set(`${existing.source} / ${item.source}`.split(" / "))).slice(0, 4).join(" / "),
    };
  }
  return clustered;
}

export function qualifyTurkeyItems(items: NewsItem[], max = 3): NewsItem[] {
  const turkeyItems = items.filter((item) => item.region === "Türkiye");
  const strict = qualifyRegionalItems(turkeyItems);
  const fallback = turkeyItems
    .filter((item) => !rejectedContent.test(`${item.title} ${item.summary}`))
    .filter((item) => isInstitutionalHeadline(item.title))
    .filter((item) => !(item.sourceTier === "unknown" && item.sourceReliabilityScore <= 3))
    .filter((item) => !newsAuthorityRejectionReason(item))
    .filter((item) => turkeyMaterialAnchor.test(`${item.title} ${item.summary}`))
    .sort((a, b) => regionalIntelligenceRank(b) - regionalIntelligenceRank(a) || (b.finalScore ?? 0) - (a.finalScore ?? 0));

  const selected: NewsItem[] = [];
  for (const item of [...strict, ...fallback]) {
    if (selected.some((existing) => isSimilarHeadline(existing.title, item.title))) continue;
    selected.push({ ...item, whyShown: regionalWhyShown(item) });
    if (selected.length >= max) break;
  }
  return selected;
}
