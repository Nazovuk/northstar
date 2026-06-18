"use client";

import { useEffect, useMemo, useState } from "react";
import { Clock3, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import { brief, defaultSettings } from "@/lib/mock-data/data";
import { generateSettingsHash } from "@/lib/hash";
import { filterAndScore } from "@/lib/filtering/score";
import type { BriefGenerationResult, DailyBrief, NewsItem, UserSettings, IntelligenceState } from "@/types";
import { Change, ImpactBadge, SentimentBadge, ConfidenceBadge, CatalystBadge, SignalStrengthBadge, SectionHeader } from "@/components/ui";
import { PortfolioDecisionEngine } from "./portfolio-decision-engine";
import { PortfolioImpactAlerts } from "@/components/portfolio-impact";
import { StructuredIntelligenceBrief } from "./structured-intelligence";
import { PortfolioHealthSection } from "./portfolio-health";
import { qualifyRegionalItems, qualifyTurkeyItems } from "@/lib/filtering/intelligenceQuality";
import { portfolioTickers } from "@/lib/briefing/portfolioWeights";

const londonTime = (value: string | number | Date) => new Date(value).toLocaleTimeString("tr-TR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/London",
});

function StateBadge({ value }: { value: IntelligenceState["value"] }) {
  const colors = {
    Positive: "bg-emerald-500 text-white",
    Healthy: "bg-emerald-100 text-emerald-800",
    Neutral: "bg-stone-200 text-stone-800",
    Elevated: "bg-amber-400 text-amber-900",
    Negative: "bg-rose-500 text-white",
    Rising: "bg-amber-100 text-amber-800 border border-amber-300"
  };
  return <span className={`px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider ${colors[value]}`}>{value}</span>;
}

function isMacroOrSectorRelevant(item: NewsItem): boolean {
  const text = `${item.title} ${item.summary ?? ""}`.toLowerCase();
  
  // 1. Fed decision / Fed surprise / central banks
  if (text.includes("fed ") || text.includes("fed's") || text.includes("fomc") || text.includes("interest rate") || text.includes("faiz kararı") || text.includes("faiz oran") || text.includes("faiz indirim") || text.includes("faiz artır")) {
    return true;
  }
  // 2. CPI or inflation shock
  if (text.includes("cpi") || text.includes("inflation") || text.includes("enflasyon")) {
    return true;
  }
  // 3. Oil shock
  if (text.includes("oil shock") || text.includes("petrol şoku") || text.includes("brent crude") || text.includes("oil supply") || text.includes("oil price") || text.includes("petrol fiyat")) {
    return true;
  }
  // 4. War escalation
  if (text.includes("war escalation") || text.includes("savaş tırman") || text.includes("military action") || text.includes("military escalation") || text.includes("invasion") || text.includes("jeopolitik gerilim")) {
    return true;
  }
  // 5. Systemic banking risk
  if (text.includes("systemic risk") || text.includes("banking risk") || text.includes("bankacılık riski") || text.includes("liquidity crisis") || text.includes("banking crisis") || text.includes("bank run") || text.includes("bank failure") || text.includes("bankacılık krizi")) {
    return true;
  }
  // 6. Major sanctions
  if (text.includes("sanction") || text.includes("yaptırım") || text.includes("embargo") || text.includes("ambargo")) {
    return true;
  }
  // 7. Direct AI / semiconductor / data-centre sector relevance
  const sectorKeywords = [
    "semiconductor", "yarı iletken", "ai chips", "gpu", "data center", "data centre", "veri merkezi",
    "nvidia", "amd", "tsmc", "intel", "asml", "mi300", "h100", "epyc", "ryzen", "yapay zekâ", "yapay zeka",
    "ai platform", "clinical ai", "precision medicine"
  ];
  if (sectorKeywords.some(keyword => text.includes(keyword))) {
    return true;
  }

  return false;
}

function NewsList({ items, detailed, portfolio }: { items: NewsItem[]; detailed: boolean; portfolio: string[] }) {
  if (!items.length) return <div className="rounded-xl bg-paper px-4 py-8 text-center text-xs font-semibold text-muted">No material signal detected</div>;
  const label = (item: NewsItem) => item.classification === "Must Know" ? "ACTIONABLE" : item.classification === "Watch" ? "SIGNAL" : "BACKGROUND";
  
  const impactLabel = (item: NewsItem) => {
    if (item.relatedTickers?.some((ticker) => portfolio.includes(ticker))) {
      return "HIGH";
    }
    if ((item.portfolioRelevance === "Macro" || item.portfolioRelevance === "Sector") && isMacroOrSectorRelevant(item)) {
      return "MEDIUM";
    }
    return "LOW";
  };

  const affected = (item: NewsItem) => item.relatedTickers?.filter((ticker) => portfolio.includes(ticker)) ?? [];

  return <div className="divide-y divide-line">{items.map((item) => {
    const affectedHoldings = affected(item);
    const affectedLabel = affectedHoldings.length 
      ? affectedHoldings.join(", ") 
      : ((item.portfolioRelevance === "Macro" || item.portfolioRelevance === "Sector") && isMacroOrSectorRelevant(item) && portfolio.length) 
        ? "All Holdings (Macro)" 
        : "None";
    return <article key={item.id} className="group py-4 first:pt-0 last:pb-0"><div className="mb-2 flex flex-wrap items-center gap-2"><span className={`rounded-full px-2 py-1 text-[9px] font-bold uppercase tracking-wide ${item.classification === "Must Know" ? "bg-brand text-white" : item.classification === "Watch" ? "bg-accent/50 text-brand" : "bg-paper text-muted"}`}>{label(item)}</span>{(item.sourceCount ?? 1) > 1 && <span className="rounded-full bg-accent/40 px-2 py-1 text-[9px] font-bold text-brand">{item.sourceCount} kaynak</span>}</div><h3 className="text-sm font-bold leading-snug group-hover:text-brand">{item.title}</h3>{detailed && <p className="mt-1.5 text-xs leading-relaxed text-muted">{item.summary}</p>}<div className="mt-3 grid gap-2 rounded-xl bg-paper/70 p-3 text-[10px] font-bold uppercase tracking-wide text-muted"><span>Portfolio Impact: <strong className="text-brand">{impactLabel(item)}</strong></span><span>Affected Holdings: <strong className="text-ink">{affectedLabel}</strong></span></div><details className="mt-2 text-[10px] text-muted"><summary className="cursor-pointer font-bold text-brand/75">Neden gösteriliyor?</summary><p className="mt-2 leading-relaxed">{item.whyShown}</p><p className="mt-1 font-semibold">Eşleşme: {item.matchedInterests?.join(" · ")}</p><p className="mt-1 font-semibold">Kaynak güveni: {item.sourceReliabilityScore}/10 · {item.sourceTier ?? "unknown"} · {item.sourceCount ?? 1} kaynak</p></details><p className="mt-2 text-[9px] font-semibold uppercase tracking-wide text-muted">{item.publishedAt} · {item.sourceUrl ? <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer" className="hover:text-brand hover:underline">{item.source}</a> : <span className="opacity-50">Fallback data</span>}</p></article>;
  })}</div>;
}

// NarrativeSection removed

export function Dashboard() {
  const [settings, setSettings] = useState<UserSettings>(defaultSettings);
  const [activeBrief, setActiveBrief] = useState<DailyBrief>(brief);
  const [refreshing, setRefreshing] = useState(false);
  const [updated, setUpdated] = useState("06:34");
  const [briefDate, setBriefDate] = useState("");
  const [sourceWarning, setSourceWarning] = useState<string>();
  const [portfolioFilter, setPortfolioFilter] = useState<"All" | "Signals Only" | "No Signals" | "High Impact">("All");
  const [corruptedWarning, setCorruptedWarning] = useState(false);
  const settingsHash = useMemo(() => generateSettingsHash(settings), [settings]);

  async function loadBrief(nextSettings?: UserSettings, showLoading = true) {
    if (showLoading) setRefreshing(true);
    try {
      let activeSettings = nextSettings;
      if (!activeSettings) {
        const stored = localStorage.getItem("northstar-settings");
        if (stored) {
          try {
            activeSettings = JSON.parse(stored);
            setSettings(activeSettings!);
          } catch {}
        }
      }
      activeSettings = activeSettings || settings;

      let url = "/api/brief/generate";
      if (typeof window !== "undefined") {
        if (new URLSearchParams(window.location.search).get("debug") === "1" || localStorage.getItem("debugMode") === "true") {
          url = "/api/brief/generate?debug=1";
        }
      }

      const response = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ settings: activeSettings }) });
      if (!response.ok) throw new Error("Brief generation failed");
      const result = await response.json() as BriefGenerationResult;
      setActiveBrief(result.brief);
      localStorage.setItem("northstar-last-diagnostics", JSON.stringify({ noiseSummary: result.brief.noiseSummary, portfolioDiagnostics: result.brief.portfolioDiagnostics, generatedAt: result.brief.generatedAt }));
      const newTimestamp = result.brief.markets[0]?.updatedAt ?? londonTime(result.brief.generatedAt ?? Date.now());
      setUpdated(newTimestamp);
      localStorage.setItem("northstar-last-updated", newTimestamp);
      localStorage.setItem("northstar-cached-brief", JSON.stringify(result.brief));
      const unavailable = result.sourceStatuses.filter((source) => source.enabled && source.status === "unavailable");
      setSourceWarning(unavailable.length ? `${unavailable.length} canlı kaynak geçici olarak kullanılamıyor; panel güvenli biçimde devam ediyor.` : undefined);
    } catch {
      setSourceWarning("Canlı yenileme başarısız oldu. Son başarılı brifing gösteriliyor.");
    } finally {
      if (showLoading) setRefreshing(false);
    }
  }

  useEffect(() => {
    const read = () => {
      const stored = localStorage.getItem("northstar-settings");
      let next = defaultSettings;
      
      if (stored) {
        try {
          const parsed = JSON.parse(stored);
          if (typeof parsed !== "object" || parsed === null) {
            throw new Error("Invalid format");
          }
          next = parsed;
          setCorruptedWarning(false);
        } catch (e) {
          next = defaultSettings;
          setCorruptedWarning(true);
        }
      }
      
      // Fallback/migration for legacy portfolio field
      if (!next.watchlist || !Array.isArray(next.watchlist)) {
        let migratedWatchlist: string[] = [];
        if (next.portfolio && Array.isArray(next.portfolio)) {
          const mapped = next.portfolio.map((p: any) => typeof p === "string" ? p : p.ticker).filter(Boolean);
          if (mapped.length > 0) migratedWatchlist = Array.from(new Set([...migratedWatchlist, ...mapped]));
        }
        next = { ...next, watchlist: migratedWatchlist };
      }

      setSettings(next);

      const cachedBriefStr = localStorage.getItem("northstar-cached-brief");
      const cachedUpdated = localStorage.getItem("northstar-last-updated");
      if (cachedBriefStr) {
        try {
          const parsedBrief = JSON.parse(cachedBriefStr);
          setActiveBrief(parsedBrief);
        } catch {}
      }
      if (cachedUpdated) {
        setUpdated(cachedUpdated);
      } else if (cachedBriefStr) {
        try {
          const parsedBrief = JSON.parse(cachedBriefStr);
          const t = parsedBrief.markets[0]?.updatedAt ?? londonTime(parsedBrief.generatedAt ?? Date.now());
          setUpdated(t);
        } catch {}
      }

      void loadBrief(next, false);
    };
    const custom = (event: Event) => { const next = (event as CustomEvent<UserSettings>).detail; setSettings(next); void loadBrief(next, false); };
    read();
    window.addEventListener("storage", read);
    window.addEventListener("northstar-settings-updated", custom);
    return () => { window.removeEventListener("storage", read); window.removeEventListener("northstar-settings-updated", custom); };
  }, []);

  useEffect(() => {
    const d = new Date(activeBrief.generatedAt ?? Date.now());
    setBriefDate(`Günlük Briefing · ${d.toLocaleDateString("tr-TR", { day: "numeric", month: "long", year: "numeric", weekday: "long", timeZone: "Europe/London" })}`);
  }, [activeBrief.generatedAt]);

  const sortedNews = useMemo(() => filterAndScore(activeBrief.news, settings.sourceStates).filter((item) => {
    // Simple filter out logic, ideally using settings.countries/regions/sectors/themes
    return true; 
  }), [activeBrief.news, settings]);

  const summaryCount = settings.density === "Minimal" ? 3 : settings.density === "Detailed" ? 7 : 5;
  const regionalLimit = Math.min(settings.maxNewsPerSection, settings.density === "Minimal" ? 3 : 5);
  
  const activeWatchlist = portfolioTickers(settings);
    
  const portfolioSignals = activeBrief.portfolioSignals
    .filter((signal) => activeWatchlist.includes(signal.ticker))
    .sort((a, b) => b.priorityScore - a.priorityScore);

  const visiblePortfolio = useMemo(() => {
    switch (portfolioFilter) {
      case "Signals Only": return portfolioSignals;
      case "High Impact": return portfolioSignals.filter(s => (s.priorityScore && s.priorityScore >= 80) || (s.impactScore && s.impactScore >= 8) || s.impact === "High Risk" || s.impact === "High Conviction");
      case "No Signals": return []; // rendering handled separately
      case "All":
      default: return portfolioSignals;
    }
  }, [portfolioFilter, portfolioSignals]);

  const activeSignalsCount = portfolioSignals.length;
  const noSignalsCount = activeWatchlist.length - new Set(portfolioSignals.map(s => s.ticker)).size;
  const highImpactCount = portfolioSignals.filter(s => (s.priorityScore && s.priorityScore >= 80) || (s.impactScore && s.impactScore >= 8) || s.impact === "High Risk" || s.impact === "High Conviction").length;
  const visibleMarkets = activeBrief.markets.filter((ticker) => settings.cryptoEnabled || ticker.symbol !== "BTC");
  const byRegion = (region: NewsItem["region"]) => region === "Türkiye"
    ? qualifyTurkeyItems(sortedNews, Math.min(3, regionalLimit))
    : qualifyRegionalItems(sortedNews.filter(n => n.region === region && n.classification !== "Ignore")).slice(0, regionalLimit);

  return <div className="space-y-10 relative">
    {corruptedWarning && (
      <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs font-semibold text-amber-800 flex justify-between items-center shadow-sm">
        <span>Uyarı: Kaydedilmiş tercihleriniz bozuk veya geçersiz bir formatta bulundu. Varsayılan ayarlar geri yüklendi.</span>
        <button onClick={() => setCorruptedWarning(false)} className="text-amber-600 hover:text-amber-900 font-bold ml-2">Kapat</button>
      </div>
    )}
    {/* 1. Sticky Header + Market Pulse & Intelligence States */}
    <div className="md:sticky md:top-0 md:z-50 md:bg-white/90 md:backdrop-blur-xl md:border-b md:border-line md:pb-4 md:shadow-sm space-y-4 px-4 sm:px-6 -mx-4 sm:-mx-6 relative pb-4 pt-4 border-b border-line bg-transparent">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-3">
          <span className="font-display text-xl font-bold text-brand leading-none">Northstar</span>
          <span className="text-xs text-muted font-semibold">{briefDate}</span>
        </div>
        <div className="flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto">
          <span className="text-xs text-muted font-medium flex items-center gap-2">
            Last updated: <strong className="text-ink">{updated}</strong>
            <span className="bg-brand/10 text-brand px-1.5 py-0.5 rounded text-[10px] font-mono border border-brand/20" title="Active Portfolio Settings Hash">#{settingsHash}</span>
          </span>
          <button onClick={() => void loadBrief()} disabled={refreshing} className="btn border-brand bg-brand text-white hover:text-accent py-1.5 px-4 text-xs font-bold rounded-full shrink-0">
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
            {refreshing ? "Fetching live market data..." : "Refresh"}
          </button>
        </div>
      </div>
      
      <div className="flex flex-col gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted mb-2">Market Pulse</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 min-[1200px]:grid-cols-11 min-[1200px]:gap-1.5">
            {visibleMarkets.map(t => (
              <div
                key={t.symbol}
                title={`${t.name}\nProvider: ${t.source}\nUpdated: ${updated}\nChange: ${t.change === null ? "N/A" : `${t.change >= 0 ? "+" : ""}${t.change.toFixed(2)}%`}`}
                className={`group relative border ${t.status === "stale" ? "border-amber-200 bg-amber-50/30" : t.status === "unavailable" ? "border-red-200 bg-red-50/30" : "border-line bg-white/50"} backdrop-blur-sm rounded-lg px-2 py-1.5 flex min-w-0 flex-col justify-between`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <p className="truncate text-[9px] font-bold uppercase tracking-wide text-muted">{t.name}</p>
                  <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${t.status === "live" ? "bg-emerald-500" : t.status === "stale" ? "bg-amber-500" : "bg-red-500"}`} title={t.status} />
                </div>
                <div className="flex flex-col gap-1">
                  <p className="text-xs font-bold truncate" title={t.value}>{t.value}</p>
                  {t.change !== null && <div className="scale-[0.85] origin-left -ml-1"><Change value={t.change} /></div>}
                </div>
                <p className="mt-1 truncate text-[7px] font-medium uppercase tracking-wide text-muted opacity-80">{t.source} · {updated}</p>
                <div role="tooltip" className="pointer-events-none absolute left-1/2 top-full z-[70] mt-2 hidden w-44 -translate-x-1/2 rounded-lg border border-line bg-white p-3 text-[10px] normal-case tracking-normal text-ink shadow-xl min-[1200px]:group-hover:block">
                  <p className="font-bold">{t.name}</p>
                  <p className="mt-1 text-muted">Provider: {t.source}</p>
                  <p className="text-muted">Updated: {updated}</p>
                  <p className="text-muted">Change: {t.change === null ? "N/A" : `${t.change >= 0 ? "+" : ""}${t.change.toFixed(2)}%`}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
        
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted mb-2">Intelligence States</p>
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-2">
            {activeBrief.intelligenceStates?.map(state => (
              <div key={state.id} className="border border-line bg-white/50 backdrop-blur-sm rounded-lg p-2 flex flex-col justify-between overflow-hidden">
                <p className="text-[9px] font-bold uppercase tracking-widest text-muted truncate">{state.label}</p>
                <div className="mt-2 scale-[0.85] origin-left -ml-1"><StateBadge value={state.value} /></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>

    {sourceWarning && <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-800">{sourceWarning}</div>}

    {/* 2. Northstar Verdict & Action Bias V2 */}
    {activeBrief.verdict && <section className="card bg-brand p-5 text-white">
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-[.8fr_1fr_1fr_1.2fr]">
        <div>
          <p className="eyebrow !text-white/50">Market mood</p>
          <p className="mt-2 font-display text-2xl font-semibold text-accent">{activeBrief.verdict.marketMood}</p>
        </div>
        {activeBrief.portfolioGuidance && (
          <>
            <div>
              <p className="eyebrow !text-emerald-400/80">Primary Action</p>
              <p className="mt-2 text-sm font-bold leading-relaxed text-emerald-300">{activeBrief.portfolioGuidance.primaryAction}</p>
              {activeBrief.portfolioGuidance.secondaryOpportunity !== "-" && (
                <p className="mt-1.5 text-[10px] text-white/60 leading-relaxed"><strong className="text-white/80">Opportunity:</strong> {activeBrief.portfolioGuidance.secondaryOpportunity}</p>
              )}
            </div>
            <div>
              <p className="eyebrow !text-rose-400/80">Primary Risk</p>
              <p className="mt-2 text-sm font-bold leading-relaxed text-rose-300">{activeBrief.portfolioGuidance.primaryRisk}</p>
            </div>
            <div>
              <p className="eyebrow !text-white/50">Required Review</p>
              <p className="mt-2 text-sm font-bold text-accent">{activeBrief.portfolioGuidance.reviewRequired}</p>
              <p className="mt-2 text-[9px] text-white/45">Analytical view, not financial advice.</p>
            </div>
          </>
        )}
      </div>
    </section>}

    {/* 3. Portfolio Radar */}
    {activeBrief.portfolioRadar && <section className="card border-brand/20 bg-white p-5 sm:p-7">
      <SectionHeader kicker="Portfolio-first" title="Portfolio Radar" />
      <div className="mt-5 grid gap-4 lg:grid-cols-[1.4fr_1fr]">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {activeBrief.portfolioRadar.exposures.slice(0, 8).map((exposure) => (
            <div key={exposure.label} className="rounded-xl border border-line bg-paper/70 p-4">
              <p className="font-display text-2xl font-semibold text-brand">{exposure.weight}%</p>
              <p className="mt-1 text-xs font-bold">{exposure.label}</p>
              <p className="mt-2 text-[10px] font-semibold uppercase tracking-wide text-muted">{exposure.holdings.join(" · ")}</p>
            </div>
          ))}
        </div>
        <div className="grid gap-3">
          <div className="rounded-xl bg-brand p-4 text-white"><p className="eyebrow !text-white/50">Highest Risk Today</p><p className="mt-2 text-sm font-semibold leading-relaxed">{activeBrief.portfolioRadar.highestRiskToday ?? "No material risk signal detected"}</p></div>
          <div className="rounded-xl bg-accent/50 p-4"><p className="eyebrow">Highest Opportunity Today</p><p className="mt-2 text-sm font-semibold leading-relaxed">{activeBrief.portfolioRadar.highestOpportunityToday ?? "No material opportunity signal detected"}</p></div>
          <div className="rounded-xl bg-paper p-4"><p className="eyebrow">Highest Portfolio Relevance</p><p className="mt-2 font-display text-xl font-semibold text-brand">{activeBrief.portfolioRadar.highestPortfolioRelevance ?? "None"}</p></div>
        </div>
      </div>
    </section>}

    <PortfolioHealthSection health={activeBrief.portfolioHealth} />
    <PortfolioDecisionEngine decisions={activeBrief.portfolioDecisions} />

    {/* 4. Portfolio Impact Alerts */}
    <PortfolioImpactAlerts alerts={activeBrief.portfolioImpactAlerts} />

    {/* 4. Intelligence Summary */}
    <section className="card overflow-hidden border-brand/20 bg-white p-5 sm:p-8">
      <SectionHeader kicker="01 · Executive Brief" title="Intelligence Summary" action={<Sparkles className="text-brand" size={18} />} />
      <div className="mt-6 space-y-6">
        {activeBrief.summary.length === 0 ? (
          <div className="rounded-xl bg-paper px-4 py-8 text-center text-xs font-semibold text-muted">
            No material portfolio-relevant intelligence detected in this scan.
          </div>
        ) : (
          activeBrief.summary.slice(0, summaryCount).map((item, i) => (
            <div key={i} className="border-l-2 border-brand/20 pl-5 py-2">
              {/* Phase 2: Executive Priority Badge */}
              {(item as any).executivePriority && (
                <span className={`inline-block mb-2 px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-widest ${
                  (item as any).executivePriority.tier === 'Tier 1' ? 'bg-brand text-white' :
                  (item as any).executivePriority.tier === 'Tier 2' ? 'bg-amber-100 text-amber-800' :
                  'bg-stone-100 text-stone-500'
                }`}>{(item as any).executivePriority.tier}</span>
              )}
              <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-6">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted mb-1.5">What Happened</p>
                  <p className="text-sm font-semibold leading-relaxed">{item.whatHappened}</p>
                  {item.sources && item.sources.length > 0 && (
                    <p className="mt-2 text-[10px] text-muted">Kaynaklar: {item.sources.map((s, idx) => (
                      <span key={idx}>
                        {s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer" className="hover:text-brand hover:underline">{s.name}</a> : <span className="opacity-50">Fallback data</span>}
                        {idx < item.sources!.length - 1 ? ", " : ""}
                      </span>
                    ))}</p>
                  )}
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted mb-1.5">Why It Matters</p>
                  <p className="text-sm text-stone-700 leading-relaxed">{item.whyItMatters}</p>
                </div>
                <div className="bg-paper p-3 rounded-xl border border-line">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-brand mb-1.5">Portfolio Impact</p>
                  <p className="text-xs font-bold text-brand/80 leading-relaxed">{item.portfolioImpact}</p>
                </div>
                {item.whatToWatchNext && <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted mb-1.5">What To Watch Next</p>
                  <p className="text-xs font-semibold text-stone-700 leading-relaxed">{item.whatToWatchNext}</p>
                </div>}
              </div>
            </div>
          ))
        )}
      </div>
    </section>

    {/* 4.5. Watchlist Signals */}
    {activeBrief.watchlistSignals && activeBrief.watchlistSignals.length > 0 && (
      <section className="card overflow-hidden border-brand/20 bg-white p-5 sm:p-8">
        <SectionHeader kicker="02 · Lower-conviction developments" title="Watchlist Signals" />
        <div className="mt-6 divide-y divide-line">
          {activeBrief.watchlistSignals.map((item) => (
            <article key={item.id} className="py-4 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold leading-snug">{item.headline}</h3>
                <div className="flex items-center gap-2">
                  {/* Phase 2: Conviction badge */}
                  {item.convictionLabel && (
                    <span className={`rounded-full px-2 py-1 text-[9px] font-bold uppercase tracking-wide ${
                      item.convictionLabel === 'Bullish' ? 'bg-emerald-100 text-emerald-800' :
                      item.convictionLabel === 'Bearish' ? 'bg-rose-100 text-rose-800' :
                      'bg-stone-100 text-stone-600'
                    }`}>{item.convictionLabel} {item.convictionScore ?? ''}</span>
                  )}
                  <span className="rounded-full bg-accent/50 px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-brand">WATCHLIST · Impact {item.impactScore} · Conf {item.confidence}</span>
                </div>
              </div>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <div><p className="text-[10px] font-bold uppercase tracking-wide text-muted">Why It Matters</p><p className="mt-1 text-xs leading-relaxed text-stone-700">{item.whyItMatters}</p></div>
                <div><p className="text-[10px] font-bold uppercase tracking-wide text-muted">Watch Next</p><p className="mt-1 text-xs font-semibold leading-relaxed text-stone-700">{item.watchNext}</p></div>
              </div>
            </article>
          ))}
        </div>
      </section>
    )}

    {/* 3.5. Structured Intelligence Brief */}
    {activeBrief.structuredIntelligence && activeBrief.structuredIntelligence.length > 0 && (
      <section className="card overflow-hidden border-brand/20 bg-white p-5 sm:p-8">
        <SectionHeader kicker="02 · Yapılandırılmış İstihbarat" title="Günlük Akış" />
        <div className="mt-6">
          <StructuredIntelligenceBrief data={activeBrief.structuredIntelligence} />
        </div>
      </section>
    )}

    {/* 4. Portfolio Intelligence */}
    {false && settings.portfolioEnabled && <section>
      <SectionHeader kicker="02 · Size özel" title="Portföy İstihbaratı" action={<span className="rounded-full bg-accent/50 px-3 py-1 text-[10px] font-bold uppercase tracking-wide">{portfolioSignals.length} aktif sinyal</span>} />
      
      {activeWatchlist.length === 0 ? (
        <div className="card p-8 text-center border-dashed border-2">
          <p className="text-sm font-semibold text-muted">No assets are currently being tracked.</p>
          <p className="text-xs font-medium text-muted mt-2">Add a ticker from the Sources page.</p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-4 text-[10px] font-bold uppercase tracking-wider text-muted bg-paper p-3 rounded-xl mb-4">
            <span className="text-brand">Watchlist: {activeWatchlist.length}</span>
            <span>Active Signals: {activeSignalsCount}</span>
            <span>No Signals: {noSignalsCount}</span>
            <span>High Impact: {highImpactCount}</span>
          </div>

          <div className="flex flex-wrap gap-2 mb-6">
            {(["All", "Signals Only", "No Signals", "High Impact"] as const).map(f => (
              <button 
                key={f} 
                onClick={() => setPortfolioFilter(f)} 
                className={`px-4 py-2 rounded-full text-[10px] font-bold uppercase tracking-wider transition-colors ${portfolioFilter === f ? "bg-brand text-white" : "bg-paper text-muted hover:bg-line"}`}
              >
                {f}
              </button>
            ))}
          </div>

          {portfolioFilter === "No Signals" ? (
            <div className="card p-8 text-center">
              <p className="text-sm font-bold text-muted mb-4">Aşağıdaki varlıklar için aktif sinyal bulunmuyor:</p>
              <div className="flex justify-center flex-wrap gap-2">
                {activeWatchlist.filter(t => !portfolioSignals.some(s => s.ticker === t)).map(t => (
                  <span key={t} className="bg-paper border border-line px-3 py-1.5 rounded-full text-xs font-bold text-muted">{t}</span>
                ))}
              </div>
            </div>
          ) : visiblePortfolio.length ? (
            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {visiblePortfolio.map(s => (
                <article key={`${s.ticker}-${s.headline}`} className="card p-5">
                  <div className="flex items-start justify-between mb-3">
                    <span className="grid size-10 place-items-center rounded-xl bg-brand font-display font-bold text-accent">{s.ticker}</span>
                    <div className="flex flex-col items-end gap-1.5">
                      <div className="text-[10px] font-bold text-brand uppercase tracking-wider flex gap-2">
                        <span>PRIORITY: {s.priorityScore ?? 0}</span>
                        <span>CONF: {s.confidenceScore ?? 0}</span>
                      </div>
                      {s.sentiment ? <SentimentBadge sentiment={s.sentiment} /> : <ImpactBadge impact={s.impact} />}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 mb-3">
                    {s.confidenceBadge && <ConfidenceBadge confidence={s.confidenceBadge} />}
                    {s.catalystType && s.catalystType !== "Other" && <CatalystBadge catalyst={s.catalystType} />}
                    {s.signalStrength && <SignalStrengthBadge strength={s.signalStrength} />}
                  </div>
                  <h3 className="text-sm font-bold">{s.headline}</h3>
                  <p className="mt-2 text-xs leading-relaxed text-muted">{s.explanation}</p>
                  
                  {s.diagnostics && (
                    <div className="mt-4 p-3 bg-paper rounded-lg border border-line text-[10px] text-muted font-mono leading-tight">
                      <div className="grid grid-cols-2 gap-1 mb-2">
                        <span>P: {s.diagnostics.priority ?? "-"} | C: {s.diagnostics.confidence ?? "-"}</span>
                        <span>R: {s.diagnostics.relevanceScore ?? "-"} | N: {s.diagnostics.noiseScore ?? "-"}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-1 mb-2">
                        <span>Cat: {s.diagnostics.catalystType ?? "-"}</span>
                        <span>Str: {s.diagnostics.signalStrength ?? "-"}</span>
                      </div>
                      <div className="text-brand/80">Reason: {s.diagnostics.reason ?? "-"}</div>
                    </div>
                  )}

                  <div className="mt-4 flex flex-col gap-2 border-t border-line pt-3">
                    <div className="flex items-center justify-between text-[10px] font-semibold text-muted">
                      <span>Source: {s.sourceStrength} {s.sourceCount && s.sourceCount > 1 ? `(${s.sourceCount})` : ""}</span>
                    </div>
                    <div className="text-[10px] font-semibold">
                      {s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-brand hover:underline">Kaynağı aç ↗</a> : <span className="text-muted opacity-50">Signal via external aggregator</span>}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="card p-8 text-center text-xs font-semibold text-muted">No material signal detected matching this filter</div>
          )}
        </>
      )}
    </section>}

    {/* 5. Economic Calendar */}
    <section className="card p-5 sm:p-7">
      <SectionHeader kicker="03 · İleri bakış" title="Ekonomik Takvim" action={<Clock3 size={18} className="text-brand" />} />
      {activeBrief.events.length ? <div className="grid gap-3 lg:grid-cols-5">{activeBrief.events.map(e => <div key={e.id} className="rounded-xl border border-line bg-paper/60 p-4"><div className="flex items-center justify-between"><span className="text-[10px] font-bold uppercase tracking-widest text-muted">{e.date} · {e.time}</span><span className={`size-2 rounded-full ${e.status === "live" ? "bg-emerald-500" : e.status === "stale" ? "bg-amber-400" : "bg-rose-500"}`} /></div><p className="mt-4 text-sm font-bold">{e.title}</p><p className="mt-1 text-[10px] font-semibold uppercase tracking-wider text-muted">{e.country} · {e.importance} · {e.category}</p><p className="mt-3 text-[9px] font-semibold text-muted"><a href={e.sourceUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">{e.source}</a> · {e.status} · {e.timezone}</p><p className="mt-1 text-[9px] text-muted">Updated {new Date(e.updatedAt).toLocaleString("en-GB", { timeZone: "Europe/London" })}</p></div>)}</div> : <div className="rounded-xl border border-dashed border-line bg-paper/40 p-8 text-center text-xs font-semibold text-muted">{activeBrief.calendarDiagnostics?.unavailableSources ? "Calendar unavailable" : "No verified upcoming calendar events"}</div>}
    </section>

    {/* 6. UK, 7. Türkiye, 8. World */}
    <div className="grid gap-5 lg:grid-cols-3">
      {(["UK", "Türkiye", "Dünya"] as const).map((region, i) => (
        <section key={region} className="card p-5">
          <SectionHeader kicker={`0${i + 4} · Bölgesel`} title={`${region} Gündemi`} />
          <NewsList items={byRegion(region)} detailed={settings.density === "Detailed"} portfolio={activeWatchlist} />
        </section>
      ))}
    </div>

    <footer className="flex flex-col items-center justify-between gap-3 border-t border-line py-4 text-xs text-muted sm:flex-row">
      <span className="flex items-center gap-2"><ShieldCheck size={14} /> Ücretsiz ve resmi kaynaklar önceliklidir.</span>
      {activeBrief.briefingQuality !== undefined && (
        <span className={`flex items-center gap-1.5 font-semibold ${
          activeBrief.briefingQuality >= 85 ? 'text-emerald-600' :
          activeBrief.briefingQuality >= 70 ? 'text-amber-600' :
          'text-rose-600'
        }`}>
          Briefing Quality: {activeBrief.briefingQuality}/100
          <span className="text-[10px] font-normal text-muted">({activeBrief.briefingQuality >= 85 ? 'Strong' : activeBrief.briefingQuality >= 70 ? 'Acceptable' : 'Weak'})</span>
        </span>
      )}
    </footer>
  </div>;
}
