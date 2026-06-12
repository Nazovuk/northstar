"use client";

import { useEffect, useState, useMemo } from "react";
import { Search, X } from "lucide-react";
import type { UserSettings } from "@/types";
import { defaultSettings } from "@/lib/mock-data/data";
import { WatchlistRegistry } from "@/types/watchlist";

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
  const [watchlistQuery, setWatchlistQuery] = useState("");
  const [watchlistError, setWatchlistError] = useState("");

  useEffect(() => {
    const stored = localStorage.getItem("northstar-settings");
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        let migratedWatchlist = Array.isArray(parsed.watchlist) ? parsed.watchlist : defaultSettings.watchlist;
        if (parsed.portfolio && Array.isArray(parsed.portfolio)) {
          const mapped = parsed.portfolio.map((p: any) => typeof p === "string" ? p : p.ticker).filter(Boolean);
          if (mapped.length > 0) migratedWatchlist = Array.from(new Set([...migratedWatchlist, ...mapped]));
        }
        setSettings({ ...defaultSettings, ...parsed, watchlist: migratedWatchlist });
      } catch (e) {
        setSettings(defaultSettings);
      }
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem("northstar-settings", JSON.stringify(settings));
    window.dispatchEvent(new CustomEvent("northstar-settings-updated", { detail: settings }));
  }, [hydrated, settings]);

  const updateSource = (sourceName: string, enabled: boolean, priority: "High" | "Medium" | "Low") => {
    const nextStates = { ...(settings.sourceStates ?? {}) };
    nextStates[sourceName] = { enabled, priority };
    setSettings(prev => ({ ...prev, sourceStates: nextStates }));
  };

  const matchedWatchlist = useMemo(() => {
    if (!watchlistQuery.trim()) return [];
    const q = watchlistQuery.toLowerCase();
    const currentList = Array.isArray(settings.watchlist) ? settings.watchlist : [];
    return WatchlistRegistry.filter(w => 
      w.ticker.toLowerCase().includes(q) || 
      w.companyName.toLowerCase().includes(q) ||
      w.aliases.some(a => a.toLowerCase().includes(q))
    ).filter(w => !currentList.includes(w.ticker));
  }, [watchlistQuery, settings.watchlist]);

  const addWatchlist = (ticker: string) => {
    const arr = Array.isArray(settings.watchlist) ? settings.watchlist : [];
    if (!arr.includes(ticker)) {
      setSettings(prev => ({ ...prev, watchlist: [...arr, ticker] }));
    }
    setWatchlistQuery("");
    setWatchlistError("");
  };

  const removeWatchlist = (ticker: string) => {
    const arr = Array.isArray(settings.watchlist) ? settings.watchlist : [];
    setSettings(prev => ({ ...prev, watchlist: arr.filter(t => t !== ticker) }));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      if (!watchlistQuery.trim()) return;
      
      const q = watchlistQuery.toLowerCase().trim();
      const exactMatch = WatchlistRegistry.find(w => w.ticker.toLowerCase() === q || w.companyName.toLowerCase() === q);
      
      if (exactMatch) {
        addWatchlist(exactMatch.ticker);
      } else if (matchedWatchlist.length > 0) {
        addWatchlist(matchedWatchlist[0].ticker);
      } else {
        const uppercaseQ = watchlistQuery.trim().toUpperCase();
        if (/^[A-Z0-9.\-]{1,10}$/.test(uppercaseQ)) {
          addWatchlist(uppercaseQ);
        } else {
          setWatchlistError(`'${watchlistQuery}' geçerli bir borsa kodu değil.`);
        }
      }
    }
  };

  const handleQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setWatchlistQuery(e.target.value);
    setWatchlistError("");
  };

  if (!hydrated) return <div className="card h-40 animate-pulse bg-paper" />;

  const currentWatchlist = Array.isArray(settings.watchlist) ? settings.watchlist : defaultSettings.watchlist;

  return (
    <div className="space-y-6">
      {/* Portfolio Watchlist Section */}
      <section className="card p-6">
        <p className="eyebrow">Portfolio</p>
        <h2 className="mt-1 font-display text-2xl font-semibold">Portfolio Watchlist</h2>
        <p className="mt-2 text-sm text-muted">Aşağıdaki varlıklar arka planda canlı sinyaller için taranır.</p>
        
        <div className="mt-5 flex flex-wrap gap-2">
          {currentWatchlist.map(ticker => {
            const w = WatchlistRegistry.find(x => x.ticker === ticker);
            return (
              <span key={ticker} className="flex items-center gap-2 rounded-full bg-brand pl-3 pr-2 py-1.5 text-xs font-bold text-white">
                {ticker} {w && <span className="font-normal opacity-70">({w.companyName})</span>}
                <button onClick={() => removeWatchlist(ticker)} className="hover:bg-white/20 p-0.5 rounded-full"><X size={12} /></button>
              </span>
            );
          })}
          {currentWatchlist.length === 0 && <span className="text-sm font-semibold text-muted">İzleme listesi boş.</span>}
        </div>
        
        <div className="mt-4 relative max-w-sm">
          <div className="relative">
            <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
            <input 
              value={watchlistQuery} 
              onChange={handleQueryChange}
              onKeyDown={handleKeyDown}
              placeholder="Varlık ara veya ekle (örn: CELH)" 
              className={`w-full rounded-xl border bg-paper pl-10 pr-4 py-3 text-sm outline-none focus:border-brand ${watchlistError ? "border-amber-500" : "border-line"}`} 
            />
          </div>
          {watchlistError && <p className="mt-2 text-xs font-semibold text-amber-600">{watchlistError}</p>}
          {matchedWatchlist.length > 0 && (
            <div className="absolute z-10 mt-2 w-full rounded-xl border border-line bg-white shadow-xl max-h-60 overflow-auto">
              {matchedWatchlist.map(w => (
                <button 
                  key={w.ticker} 
                  onClick={() => addWatchlist(w.ticker)}
                  className="w-full text-left px-4 py-3 hover:bg-paper border-b border-line last:border-0"
                >
                  <p className="text-sm font-bold text-ink">{w.ticker} <span className="font-medium text-muted ml-2">{w.companyName}</span></p>
                  <p className="text-[10px] uppercase font-bold text-muted mt-1">{w.sector} · {w.country}</p>
                </button>
              ))}
            </div>
          )}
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
