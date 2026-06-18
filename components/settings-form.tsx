"use client";

import { useEffect, useState, useMemo } from "react";
import { Check, Plus, X, Search, Copy, Download, Upload, Trash2 } from "lucide-react";
import { defaultSettings } from "@/lib/mock-data/data";
import type { PortfolioHolding, UserSettings } from "@/types";
import { generateSettingsHash } from "@/lib/hash";

const taxonomyOptions = {
  regions: ["North America", "Europe", "Asia Pacific", "Middle East", "Latin America"],
  countries: ["UK", "Türkiye", "USA", "Canada", "Japan", "China", "India", "Australia"],
  sectors: ["Semiconductors", "Healthcare", "Energy", "Defence", "Financials", "Industrial", "Technology"],
  themes: ["AI", "Robotics", "Inflation", "Interest Rates", "Elections", "Geopolitics", "Space", "Crypto", "Nuclear", "Biotech", "Football", "Formula 1"],
};

function Toggle({ enabled, onClick }: { enabled: boolean; onClick: () => void }) {
  return <button onClick={onClick} className={`relative h-6 w-11 rounded-full transition ${enabled ? "bg-brand" : "bg-stone-300"}`}><span className={`absolute top-1 size-4 rounded-full bg-white transition ${enabled ? "left-6" : "left-1"}`} /></button>;
}

export function SettingsForm() {
  const [settings, setSettings] = useState<UserSettings>(defaultSettings);
  const [hydrated, setHydrated] = useState(false);
  const [saved, setSaved] = useState(false);
  const [diagnostics, setDiagnostics] = useState<any>(null);
  const [corruptedWarning, setCorruptedWarning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDebug, setIsDebug] = useState(false);
  const [lastSaved, setLastSaved] = useState<string>("Never");
  const settingsHash = useMemo(() => generateSettingsHash(settings), [settings]);

  const defaultTemplates: Record<string, string> = {
    AMD: "AI infrastructure expansion, MI350 adoption, hyperscaler GPU demand, inference growth",
    NBIS: "AI infrastructure expansion, GPU cloud demand, data-centre capacity growth",
    DELL: "Enterprise AI infrastructure, server demand, margin recovery",
    TEM: "Healthcare AI, clinical validation, precision medicine adoption",
    UNH: "Managed care recovery, Optum growth, medical cost ratio normalisation",
    RR: "Civil aerospace recovery, engine flying hours, defence order growth, free cash flow expansion",
  };

  // Taxonomy Searches
  const [searchQueries, setSearchQueries] = useState({ regions: "", countries: "", sectors: "", themes: "" });

  useEffect(() => { 
    const stored = localStorage.getItem("northstar-settings"); 
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        if (typeof parsed !== "object" || parsed === null) {
          throw new Error("Invalid settings structure");
        }
        let migratedPortfolio: PortfolioHolding[] = Array.isArray(parsed.portfolioHoldings) && parsed.portfolioHoldings.length > 0 ? parsed.portfolioHoldings : [];
        if (migratedPortfolio.length === 0) {
          if (parsed.portfolio && Array.isArray(parsed.portfolio) && parsed.portfolio.length > 0) {
            migratedPortfolio = parsed.portfolio.map((p: any) => ({
              ticker: String(typeof p === "string" ? p : p.ticker ?? "").toUpperCase(),
              weight: Number(typeof p === "string" ? 0 : p.weight ?? 0),
              assetClass: String(typeof p === "string" ? p : p.ticker ?? "").toUpperCase() === "CASH" ? "cash" : "equity",
            })).filter((p: PortfolioHolding) => p.ticker);
          } else if (Array.isArray(parsed.watchlist)) {
            migratedPortfolio = parsed.watchlist.map((ticker: string) => ({ ticker: ticker.toUpperCase(), weight: 0, assetClass: "equity" }));
          }
        }

        setSettings({
          ...defaultSettings,
          ...parsed,
          portfolioHoldings: migratedPortfolio,
          regions: Array.isArray(parsed.regions) ? parsed.regions : defaultSettings.regions,
          countries: Array.isArray(parsed.countries) ? parsed.countries : defaultSettings.countries,
          sectors: Array.isArray(parsed.sectors) ? parsed.sectors : defaultSettings.sectors,
          themes: Array.isArray(parsed.themes) ? parsed.themes : defaultSettings.themes,
          watchlist: migratedPortfolio.filter((holding) => holding.assetClass !== "cash" && holding.ticker !== "CASH").map((holding) => holding.ticker),
        });
      } catch (e) {
        setSettings(defaultSettings);
        setCorruptedWarning(true);
      }
    }
    const storedDiagnostics = localStorage.getItem("northstar-last-diagnostics");
    if (storedDiagnostics) {
      try { setDiagnostics(JSON.parse(storedDiagnostics)); } catch {}
    }
    
    const ls = localStorage.getItem("northstar-last-saved");
    if (ls) setLastSaved(ls);
    
    if (typeof window !== "undefined") {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get("debug") === "1" || localStorage.getItem("debugMode") === "true") {
        setIsDebug(true);
      }
    }
    setHydrated(true); 
  }, []);

  const update = <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => setSettings((current) => ({ ...current, [key]: value }));
  const toggleArray = (key: "regions" | "countries" | "sectors" | "themes", value: string) => {
    const arr = Array.isArray(settings[key]) ? settings[key] : defaultSettings[key];
    update(key, arr.includes(value) ? arr.filter(x => x !== value) : [...arr, value] as any);
  };

  const save = () => {
    const rawHoldings = settings.portfolioHoldings ?? [];
    
    // Filter out completely empty ticker rows
    const activeHoldings = rawHoldings.filter((h) => h.ticker.trim() !== "");

    // 1. Validate weights (no negative weights allowed)
    const hasNegative = activeHoldings.some((h) => {
      const w = Number(h.weight);
      return isNaN(w) || w < 0;
    });
    if (hasNegative) {
      setError("Kaydetme başarısız: Negatif ağırlık veya geçersiz sayı girilemez.");
      return;
    }

    // 2. Normalize and merge duplicates
    const byTicker = new Map<string, PortfolioHolding>();
    for (const h of activeHoldings) {
      const ticker = h.ticker.trim().toUpperCase();
      const weight = Number(h.weight) || 0;
      const assetClass = h.assetClass ?? (ticker === "CASH" ? "cash" : "equity");
      
      const existing = byTicker.get(ticker);
      if (existing) {
        byTicker.set(ticker, {
          ...existing,
          weight: existing.weight + weight,
        });
      } else {
        byTicker.set(ticker, {
          ...h,
          ticker,
          weight,
          assetClass,
        });
      }
    }
    const mergedHoldings = Array.from(byTicker.values());

    // 3. Validate total weight > 0
    const totalWeight = mergedHoldings.reduce((sum, h) => sum + h.weight, 0);
    if (totalWeight <= 0) {
      setError("Kaydetme başarısız: Toplam portföy ağırlığı %0'dan büyük olmalıdır.");
      return;
    }

    // If valid: Save to state & localStorage
    setError(null);
    const nextSettings: UserSettings = {
      ...settings,
      portfolioHoldings: mergedHoldings,
      watchlist: mergedHoldings
        .filter((h) => h.assetClass !== "cash" && h.ticker !== "CASH")
        .map((h) => h.ticker),
    };

    setSettings(nextSettings);
    localStorage.setItem("northstar-settings", JSON.stringify(nextSettings));
    
    const now = new Date().toLocaleString("tr-TR");
    setLastSaved(now);
    localStorage.setItem("northstar-last-saved", now);

    window.dispatchEvent(new CustomEvent("northstar-settings-updated", { detail: nextSettings }));

    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const resetSettings = () => {
    if (!confirm("Are you sure you want to reset all portfolio settings? This will clear everything and reload the page.")) return;
    localStorage.removeItem("northstar-settings");
    localStorage.removeItem("northstar-last-saved");
    window.location.reload();
  };

  const exportSettings = () => {
    navigator.clipboard.writeText(JSON.stringify(settings, null, 2));
    alert("Settings JSON copied to clipboard.");
  };

  const importSettings = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object') throw new Error("Invalid JSON structure");
      
      if (parsed.portfolioHoldings && Array.isArray(parsed.portfolioHoldings)) {
        for (const h of parsed.portfolioHoldings) {
          if (!h.ticker || typeof h.ticker !== "string") throw new Error(`Ticker is required and must be a string (found: ${h.ticker})`);
          if (typeof h.weight !== "number") throw new Error(`Weight must be numeric for ${h.ticker}`);
          if (h.targetWeight !== undefined && h.targetWeight !== null && typeof h.targetWeight !== "number") throw new Error(`Target weight must be numeric for ${h.ticker}`);
          if (h.maxWeight !== undefined && h.maxWeight !== null && typeof h.maxWeight !== "number") throw new Error(`Max weight must be numeric for ${h.ticker}`);
          if (h.thesis !== undefined && h.thesis !== null && typeof h.thesis !== "string") throw new Error(`Thesis must be a string for ${h.ticker}`);
        }
      }

      setSettings(parsed);
      localStorage.setItem("northstar-settings", JSON.stringify(parsed));
      
      const now = new Date().toLocaleString("tr-TR");
      setLastSaved(now);
      localStorage.setItem("northstar-last-saved", now);

      window.dispatchEvent(new CustomEvent("northstar-settings-updated", { detail: parsed }));
      alert("Settings imported and active immediately.");
    } catch (e: any) {
      alert("Import failed: " + e.message);
    }
  };
  const holdings = settings.portfolioHoldings ?? [];
  const updateHolding = (index: number, patch: Partial<PortfolioHolding>) => {
    update("portfolioHoldings", holdings.map((holding, i) => i === index ? { ...holding, ...patch } : holding));
  };
  const addHolding = () => update("portfolioHoldings", [...holdings, { ticker: "", weight: 0, assetClass: "equity" }]);
  const removeHolding = (index: number) => update("portfolioHoldings", holdings.filter((_, i) => i !== index));
  const totalWeight = holdings.reduce((sum, holding) => sum + (Number(holding.weight) || 0), 0);
  if (!hydrated) {
    return <div className="card p-6 h-96 animate-pulse bg-paper" />;
  }

  return (
    <>
      {corruptedWarning && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs font-semibold text-amber-800 mb-6 flex justify-between items-center shadow-sm">
          <span>Uyarı: Kaydedilmiş tercihleriniz bozuk veya geçersiz bir formatta bulundu. Varsayılan ayarlar geri yüklendi.</span>
          <button onClick={() => setCorruptedWarning(false)} className="text-amber-600 hover:text-amber-900 font-bold ml-2">Kapat</button>
        </div>
      )}
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <section className="card p-6 border-brand/20 bg-brand/5 shadow-sm">
            <div className="flex justify-between items-center mb-4">
              <div>
                <p className="eyebrow text-brand">System Integrity</p>
                <h2 className="mt-1 font-display text-lg font-semibold">Portfolio State Panel</h2>
              </div>
              <div className="text-right">
                <p className="text-xs font-mono font-bold text-brand bg-white px-2 py-1 rounded border border-brand/10">Hash: {settingsHash}</p>
                <p className="text-[10px] text-muted mt-1">Last Saved: {lastSaved}</p>
              </div>
            </div>
            <div className="bg-white rounded-lg border border-line p-3 text-xs overflow-auto max-h-40 font-mono text-muted mb-4">
              {JSON.stringify(holdings.map(h => ({ ticker: h.ticker, weight: h.weight, targetWeight: h.targetWeight, maxWeight: h.maxWeight, thesis: h.thesis })), null, 2)}
            </div>
            <div className="flex flex-wrap gap-2">
              <button onClick={exportSettings} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded bg-white border border-line hover:border-brand text-ink"><Download size={14} /> Export JSON</button>
              <button onClick={importSettings} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded bg-white border border-line hover:border-brand text-ink"><Upload size={14} /> Import JSON</button>
              <button onClick={resetSettings} className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded bg-rose-50 border border-rose-100 text-rose-600 hover:bg-rose-100 ml-auto"><Trash2 size={14} /> Reset State</button>
            </div>
          </section>

          <section className="card p-6">
            <p className="eyebrow">Portfolio</p>
            <h2 className="mt-1 font-display text-2xl font-semibold">Holdings & Weights</h2>
            <p className="mt-2 text-sm text-muted">Northstar yalnızca burada tanımladığınız portföy üzerinden Portfolio Impact, Watchlist, Radar ve Executive Brief üretir.</p>
            <div className="mt-5 space-y-3">
              {holdings.map((holding, index) => (
                <div key={index} className="flex flex-col gap-3 rounded-xl border border-line bg-paper/60 p-3">
                  <div className="grid gap-3 sm:grid-cols-[1fr_1fr_100px_100px_40px]">
                    <input value={holding.ticker} onChange={(e) => updateHolding(index, { ticker: e.target.value.toUpperCase(), assetClass: e.target.value.toUpperCase() === "CASH" ? "cash" : holding.assetClass ?? "equity" })} placeholder="Ticker or CASH" className="rounded-xl border border-line bg-white px-3 py-2 text-sm font-bold uppercase outline-none focus:border-brand" />
                    <input value={holding.companyName || ""} onChange={(e) => updateHolding(index, { companyName: e.target.value })} placeholder="Company Name" className="rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-brand" />
                    <input type="number" min="0" max="100" value={holding.weight} onChange={(e) => updateHolding(index, { weight: Number(e.target.value) })} placeholder="Weight %" className="rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-brand" />
                    <select value={holding.assetClass ?? "equity"} onChange={(e) => updateHolding(index, { assetClass: e.target.value as PortfolioHolding["assetClass"] })} className="rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold outline-none focus:border-brand">
                      <option value="equity">Equity</option>
                      <option value="cash">Cash</option>
                      <option value="fund">Fund</option>
                      <option value="crypto">Crypto</option>
                      <option value="other">Other</option>
                    </select>
                    <button onClick={() => removeHolding(index)} className="grid size-10 place-items-center rounded-xl border border-line bg-white text-muted hover:text-rose-600"><X size={15} /></button>
                  </div>
                  {holding.ticker && holding.ticker !== "CASH" && (
                    <details className="group border-t border-line pt-2 mt-1">
                      <summary className="cursor-pointer text-xs font-semibold text-brand outline-none select-none">Advanced Metrics & Thesis</summary>
                      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                        <label className="text-[10px] font-bold uppercase text-muted">Cost Basis
                          <input type="number" value={holding.costBasis || ""} onChange={(e) => updateHolding(index, { costBasis: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-line bg-white px-2 py-1.5 text-xs font-semibold" />
                        </label>
                        <label className="text-[10px] font-bold uppercase text-muted">Horizon
                          <select value={holding.horizon || "medium"} onChange={(e) => updateHolding(index, { horizon: e.target.value as any })} className="mt-1 w-full rounded-lg border border-line bg-white px-2 py-1.5 text-xs font-semibold">
                            <option value="short">Short Term</option>
                            <option value="medium">Medium Term</option>
                            <option value="long">Long Term</option>
                          </select>
                        </label>
                        <label className="text-[10px] font-bold uppercase text-muted">Conviction (1-100)
                          <input type="number" min="1" max="100" value={holding.conviction || ""} onChange={(e) => updateHolding(index, { conviction: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-line bg-white px-2 py-1.5 text-xs font-semibold" />
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="text-[10px] font-bold uppercase text-muted">Target W. %
                            <input type="number" value={holding.targetWeight || ""} onChange={(e) => updateHolding(index, { targetWeight: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-line bg-white px-2 py-1.5 text-xs font-semibold" />
                          </label>
                          <label className="text-[10px] font-bold uppercase text-muted">Max W. %
                            <input type="number" value={holding.maxWeight || ""} onChange={(e) => updateHolding(index, { maxWeight: Number(e.target.value) })} className="mt-1 w-full rounded-lg border border-line bg-white px-2 py-1.5 text-xs font-semibold" />
                          </label>
                        </div>
                        <label className="sm:col-span-2 lg:col-span-4 text-[10px] font-bold uppercase text-muted">Investment Thesis
                          <textarea rows={2} value={holding.thesis || ""} onChange={(e) => updateHolding(index, { thesis: e.target.value })} placeholder="E.g. AI infrastructure expansion, margin recovery..." className="mt-1 w-full rounded-lg border border-line bg-white px-2 py-1.5 text-xs font-semibold resize-none" />
                          {defaultTemplates[holding.ticker] && (
                            <button onClick={() => updateHolding(index, { thesis: (holding.thesis ? holding.thesis + " " : "") + defaultTemplates[holding.ticker] })} className="mt-2 text-[10px] font-bold text-brand bg-brand/10 px-2 py-1 rounded hover:bg-brand/20">
                              + Apply Template: {defaultTemplates[holding.ticker].substring(0, 40)}...
                            </button>
                          )}
                        </label>
                      </div>
                    </details>
                  )}
                </div>
              ))}
              <button onClick={addHolding} className="flex items-center gap-2 rounded-xl border border-dashed border-brand px-4 py-3 text-xs font-bold uppercase tracking-wide text-brand"><Plus size={14} /> Add holding</button>
              <p className={`text-xs font-bold ${Math.round(totalWeight) === 100 ? "text-emerald-700" : "text-amber-700"}`}>Total weight: {totalWeight.toFixed(1)}%</p>
            </div>
          </section>

          {(["regions", "countries", "sectors", "themes"] as const).map(key => {
            const query = searchQueries[key];
            const options = taxonomyOptions[key].filter(o => o.toLowerCase().includes(query.toLowerCase()));
            
            return (
              <section key={key} className="card p-6">
                <p className="eyebrow">Taxonomy</p>
                <h2 className="mt-1 font-display text-2xl font-semibold capitalize">{key}</h2>
                
                <div className="mt-4 relative max-w-sm">
                  <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
                  <input 
                    value={query} 
                    onChange={e => setSearchQueries(prev => ({ ...prev, [key]: e.target.value }))} 
                    placeholder={`Search ${key}...`} 
                    className="w-full rounded-xl border border-line bg-paper pl-10 pr-4 py-2.5 text-sm outline-none focus:border-brand" 
                  />
                </div>
                
                <div className="mt-5 flex flex-wrap gap-2">
                  {options.map(o => (
                    <button 
                      key={o} 
                      onClick={() => toggleArray(key, o)} 
                      className={`rounded-full border px-3 py-2 text-xs font-bold transition ${(Array.isArray(settings[key]) ? settings[key] : defaultSettings[key]).includes(o) ? "border-brand bg-brand text-white" : "border-line bg-white text-muted hover:border-brand"}`}
                    >
                      {o}
                    </button>
                  ))}
                  {options.length === 0 && <p className="text-xs font-semibold text-muted">No matches found.</p>}
                </div>
              </section>
            );
          })}

          <section className="card p-6">
            <p className="eyebrow">Briefing Format</p>
            <h2 className="mt-1 font-display text-2xl font-semibold">Reading Preferences</h2>
            <div className="mt-5 grid gap-5 sm:grid-cols-3">
              <label className="text-xs font-bold">Language
                <select value={settings.language} onChange={e => update("language", e.target.value as UserSettings["language"])} className="mt-2 w-full rounded-xl border border-line bg-paper p-3 text-sm font-medium"><option>Turkish</option><option>English</option></select>
              </label>
              <label className="text-xs font-bold">Density
                <select value={settings.density} onChange={e => update("density", e.target.value as UserSettings["density"])} className="mt-2 w-full rounded-xl border border-line bg-paper p-3 text-sm font-medium"><option>Minimal</option><option>Standard</option><option>Detailed</option></select>
              </label>
              <label className="text-xs font-bold">Max News Per Section
                <input type="number" min="1" max="10" value={settings.maxNewsPerSection} onChange={e => update("maxNewsPerSection", Number(e.target.value))} className="mt-2 w-full rounded-xl border border-line bg-paper p-3 text-sm font-medium" />
              </label>
            </div>
          </section>

          {isDebug && (
            <section className="card p-6">
              <p className="eyebrow">Advanced</p>
              <h2 className="mt-1 font-display text-2xl font-semibold">Diagnostics</h2>
              <p className="mt-2 text-sm text-muted">Development diagnostics are kept out of the main dashboard.</p>
              {diagnostics ? <div className="mt-5 space-y-4">
                {diagnostics.noiseSummary && <div className="grid grid-cols-2 gap-3 md:grid-cols-3">{Object.entries(diagnostics.noiseSummary).slice(0, 6).map(([key, value]) => <div key={key} className="rounded-xl bg-paper p-3"><p className="font-display text-xl font-semibold text-brand">{String(value)}</p><p className="mt-1 text-[9px] font-bold uppercase tracking-wide text-muted">{key}</p></div>)}</div>}
                {diagnostics.portfolioDiagnostics?.length ? <div className="divide-y divide-line rounded-xl border border-line">
                  {diagnostics.portfolioDiagnostics.slice(0, 10).map((item: any) => <div key={item.id} className="grid gap-2 p-3 text-xs md:grid-cols-[.5fr_2fr_1.5fr_.7fr_.7fr]"><strong>{item.ticker}</strong><span>{item.headline}</span><span className="text-muted">{item.reasonRejected}</span><span>Impact {item.impactScore}</span><span>Conf {item.confidenceScore}</span></div>)}
                </div> : null}
              </div> : <p className="mt-5 rounded-xl bg-paper p-4 text-xs font-semibold text-muted">No diagnostics captured yet. Refresh the dashboard once to populate this panel.</p>}
            </section>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <section className="card p-6">
            <p className="eyebrow">Modules</p>
            <div className="mt-4 divide-y divide-line">
              {([["sportsEnabled", "Spor"], ["cryptoEnabled", "Kripto"], ["turkeyEnabled", "Türkiye gündemi"], ["portfolioEnabled", "Portföy istihbaratı"]] as const).map(([key, label]) => (
                <div key={key} className="flex items-center justify-between py-4 first:pt-0 last:pb-0">
                  <span className="text-sm font-semibold">{label}</span>
                  <Toggle enabled={settings[key as keyof UserSettings] as boolean} onClick={() => update(key as any, !settings[key as keyof UserSettings])} />
                </div>
              ))}
            </div>
          </section>
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800 shadow-sm">
              {error}
            </div>
          )}
          <button onClick={save} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-4 text-sm font-black text-brand transition hover:brightness-95 shadow-sm">
            {saved ? <><Check size={16} /> Saved locally</> : "Save Preferences"}
          </button>
          <p className="text-[10px] text-center text-muted font-bold tracking-wide uppercase">Browser local storage (No server sync)</p>
        </aside>
      </div>
    </>
  );
}
