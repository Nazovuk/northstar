"use client";

import type { UserSettings } from "@/types";
import { defaultSettings } from "@/lib/mock-data/data";
import { WatchlistRegistry } from "@/types/watchlist";
import { useEffect, useState } from "react";
import { normalizePortfolioHoldings } from "@/lib/briefing/portfolioWeights";

interface SourceStatus {
  id: string;
  name: string;
  type: string;
  enabled: boolean;
  status: "success" | "unavailable" | "fallback" | "disabled";
  itemCount: number;
  lastFetchTime: string;
  error?: string;
}

export function SourcesList({ initialSources }: { initialSources: SourceStatus[] }) {
  const [settings, setSettings] = useState<UserSettings>(defaultSettings);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("northstar-settings");
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        setSettings({ ...defaultSettings, ...parsed, watchlist: Array.isArray(parsed.watchlist) ? parsed.watchlist : [] });
      } catch (e) {
        setSettings(defaultSettings);
      }
    }
    setHydrated(true);
  }, []);

  const updateSource = (sourceName: string, enabled: boolean, priority: "High" | "Medium" | "Low") => {
    const nextStates = { ...(settings.sourceStates ?? {}) };
    nextStates[sourceName] = { enabled, priority };
    const nextSettings = { ...settings, sourceStates: nextStates };
    setSettings(nextSettings);
    localStorage.setItem("northstar-settings", JSON.stringify(nextSettings));
    window.dispatchEvent(new CustomEvent("northstar-settings-updated", { detail: nextSettings }));
  };

  if (!hydrated) return <div className="card h-40 animate-pulse bg-paper" />;

  const activeHoldings = normalizePortfolioHoldings(settings).filter((holding) => holding.weight > 0);

  return (
    <div className="space-y-6">
      {/* Portfolio Watchlist Section */}
      <section className="card p-6">
        <p className="eyebrow">Portfolio</p>
        <h2 className="mt-1 font-display text-2xl font-semibold">Active Portfolio Scope</h2>
        <p className="mt-2 text-sm text-muted">Portföy artık Settings → Portfolio bölümünden ticker ve ağırlıkla yönetilir. Bu sayfa yalnızca aktif kaynak durumunu gösterir.</p>
        
        <div className="mt-5 flex flex-wrap gap-2">
          {activeHoldings.map(holding => {
            const ticker = holding.ticker;
            const w = WatchlistRegistry.find(x => x.ticker === ticker);
            return (
              <span key={ticker} className="flex items-center gap-2 rounded-full bg-brand pl-3 pr-2 py-1.5 text-xs font-bold text-white">
                {ticker} ({holding.weight}%) {w && <span className="font-normal opacity-70">({w.companyName})</span>}
              </span>
            );
          })}
          {activeHoldings.length === 0 && <span className="text-sm font-semibold text-muted">Aktif portföy boş.</span>}
        </div>
      </section>

      {/* Data Sources Section */}
      <section className="card overflow-hidden">
        <div className="p-6 border-b border-line">
          <p className="eyebrow">Bağlantılar</p>
          <h2 className="mt-1 font-display text-2xl font-semibold">Data Sources</h2>
        </div>
        <div className="hidden grid-cols-[1.5fr_.8fr_1fr_1fr_1fr_.6fr_1fr] gap-4 border-b border-line bg-paper px-6 py-3 text-[9px] font-bold uppercase tracking-widest text-muted md:grid">
          <span>Kaynak</span>
          <span>Tip</span>
          <span>Durum</span>
          <span>Etkin</span>
          <span>Öncelik</span>
          <span>Öğe</span>
          <span>Son tarama</span>
        </div>
        {initialSources.map(source => {
          const state = settings.sourceStates?.[source.name] ?? { enabled: true, priority: "Medium" };
          
          return (
            <div key={source.id} className="grid gap-3 border-b border-line px-5 py-5 last:border-0 md:grid-cols-[1.5fr_.8fr_1fr_1fr_1fr_.6fr_1fr] md:items-center md:gap-4 md:px-6">
              <div>
                <p className="text-sm font-bold">{source.name}</p>
                <p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-muted">{source.id}</p>
              </div>
              <p className="text-xs font-semibold">{source.type === "mock" && process.env.NODE_ENV === "production" ? "Development / fallback only" : source.type}</p>
              <span className={`w-fit rounded-full px-2 py-1 text-[9px] font-bold uppercase ${source.status === "success" ? "bg-emerald-50 text-emerald-700" : source.status === "unavailable" ? "bg-amber-50 text-amber-700" : "bg-stone-100 text-stone-600"}`}>
                {source.status === "disabled" ? "Not Connected" : source.status === "success" ? "Active" : source.status}
              </span>
              
              <button 
                onClick={() => { if (source.status !== "disabled") updateSource(source.name, !state.enabled, state.priority as "High" | "Medium" | "Low") }}
                disabled={source.status === "disabled"}
                className={`flex items-center w-max gap-2 text-xs font-bold rounded-full px-3 py-1.5 transition ${
                  source.status === "disabled" 
                    ? "bg-stone-100 text-stone-400 cursor-not-allowed"
                    : state.enabled ? "bg-brand text-white hover:bg-brand/90" : "bg-stone-200 text-muted hover:bg-stone-300"
                }`}
              >
                <span className={`size-2 rounded-full ${source.status === "disabled" ? "bg-stone-300" : state.enabled ? "bg-emerald-400" : "bg-stone-400"}`} />
                {source.status === "disabled" ? "Planned" : state.enabled ? "Etkin" : "Devre dışı"}
              </button>

              <select 
                value={state.priority}
                onChange={(e) => updateSource(source.name, state.enabled, e.target.value as "High" | "Medium" | "Low")}
                className="rounded-lg border border-line bg-paper px-2 py-1 text-xs font-bold outline-none focus:border-brand"
              >
                <option value="High">Yüksek Öncelik</option>
                <option value="Medium">Normal</option>
                <option value="Low">Düşük Öncelik</option>
              </select>

              <p className="font-display text-xl font-semibold text-brand">{source.itemCount}</p>
              <div className="text-[10px] leading-relaxed text-muted">
                <p>{new Date(source.lastFetchTime).toLocaleString("tr-TR")}</p>
                {source.error && <p className="mt-1 font-semibold text-amber-700">{source.error}</p>}
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
}
