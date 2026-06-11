"use client";

import { useEffect, useState, useMemo } from "react";
import { Check, Plus, X, Search } from "lucide-react";
import { defaultSettings } from "@/lib/mock-data/data";
import type { UserSettings } from "@/types";
import { WatchlistRegistry } from "@/types/watchlist";

const taxonomyOptions = {
  regions: ["North America", "Europe", "Asia Pacific", "Middle East", "Latin America"],
  countries: ["UK", "Türkiye", "USA", "Canada", "Japan", "China", "India", "Australia"],
  sectors: ["Semiconductors", "Healthcare", "Energy", "Defence", "Financials", "Industrial", "Technology"],
  themes: ["AI", "Robotics", "Inflation", "Interest Rates", "Elections", "Geopolitics", "Space", "Crypto", "Nuclear", "Biotech", "Football", "Formula 1"],
};

function sanitizePortfolio(input: unknown): { ticker: string; company: string; sector: string }[] {
  if (!Array.isArray(input)) return [];

  const validEntries = new Map<string, { ticker: string; company: string; sector: string }>();

  for (const item of input) {
    if (!item) continue;
    
    let tickerStr = "";
    if (typeof item === "string") {
      tickerStr = item.trim();
    } else if (typeof item === "object" && "ticker" in item && typeof (item as any).ticker === "string") {
      tickerStr = (item as any).ticker.trim();
    }

    if (!tickerStr) continue;
    if (validEntries.has(tickerStr)) continue;

    const registryMatch = WatchlistRegistry.find(w => w.ticker === tickerStr);
    
    if (registryMatch) {
      validEntries.set(tickerStr, {
        ticker: registryMatch.ticker,
        company: registryMatch.companyName,
        sector: registryMatch.sector
      });
    } else {
      const companyStr = typeof item === "object" && "company" in item && typeof (item as any).company === "string" && (item as any).company.trim() !== "" ? (item as any).company.trim() : tickerStr;
      const sectorStr = typeof item === "object" && "sector" in item && typeof (item as any).sector === "string" && (item as any).sector.trim() !== "" ? (item as any).sector.trim() : "Unknown";
      
      validEntries.set(tickerStr, {
        ticker: tickerStr,
        company: companyStr,
        sector: sectorStr
      });
    }
  }

  return Array.from(validEntries.values());
}

function Toggle({ enabled, onClick }: { enabled: boolean; onClick: () => void }) {
  return <button onClick={onClick} className={`relative h-6 w-11 rounded-full transition ${enabled ? "bg-brand" : "bg-stone-300"}`}><span className={`absolute top-1 size-4 rounded-full bg-white transition ${enabled ? "left-6" : "left-1"}`} /></button>;
}

export function SettingsForm() {
  const [settings, setSettings] = useState<UserSettings>(defaultSettings);
  const [hydrated, setHydrated] = useState(false);
  const [saved, setSaved] = useState(false);

  // Watchlist Search
  const [watchlistQuery, setWatchlistQuery] = useState("");

  // Taxonomy Searches
  const [searchQueries, setSearchQueries] = useState({ regions: "", countries: "", sectors: "", themes: "" });

  useEffect(() => { 
    const stored = localStorage.getItem("northstar-settings"); 
    let sanitizedSettings = defaultSettings;
    
    if (stored) {
      try {
        const parsed = JSON.parse(stored);
        sanitizedSettings = {
          ...defaultSettings,
          ...parsed,
          regions: Array.isArray(parsed.regions) ? parsed.regions : defaultSettings.regions,
          countries: Array.isArray(parsed.countries) ? parsed.countries : defaultSettings.countries,
          sectors: Array.isArray(parsed.sectors) ? parsed.sectors : defaultSettings.sectors,
          themes: Array.isArray(parsed.themes) ? parsed.themes : defaultSettings.themes,
          portfolio: sanitizePortfolio(parsed.portfolio),
        };
      } catch (e) {
        sanitizedSettings = defaultSettings;
      }
    }
    
    setSettings(sanitizedSettings);
    localStorage.setItem("northstar-settings", JSON.stringify(sanitizedSettings));
    setHydrated(true); 
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem("northstar-settings", JSON.stringify(settings));
    window.dispatchEvent(new CustomEvent("northstar-settings-updated", { detail: settings }));
  }, [hydrated, settings]);

  const update = <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => setSettings((current) => ({ ...current, [key]: value }));
  const toggleArray = (key: "regions" | "countries" | "sectors" | "themes", value: string) => {
    const arr = Array.isArray(settings[key]) ? settings[key] : defaultSettings[key];
    update(key, arr.includes(value) ? arr.filter(x => x !== value) : [...arr, value] as any);
  };
  const save = () => { setSaved(true); setTimeout(() => setSaved(false), 1800); };

  const matchedWatchlist = useMemo(() => {
    if (!watchlistQuery.trim()) return [];
    const q = watchlistQuery.toLowerCase();
    return WatchlistRegistry.filter(w => 
      w.ticker.toLowerCase().includes(q) || 
      w.companyName.toLowerCase().includes(q) ||
      w.aliases.some(a => a.toLowerCase().includes(q))
    ).filter(w => !settings.portfolio?.some(p => p.ticker === w.ticker));
  }, [watchlistQuery, settings.portfolio]);

  const addWatchlist = (w: typeof WatchlistRegistry[0]) => {
    update("portfolio", [...settings.portfolio, { ticker: w.ticker, company: w.companyName, sector: w.sector }]);
    setWatchlistQuery("");
  };

  const removeWatchlist = (ticker: string) => {
    const arr = Array.isArray(settings.portfolio) ? settings.portfolio : defaultSettings.portfolio;
    update("portfolio", arr.filter(p => p.ticker !== ticker));
  };

  return <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
    <div className="space-y-6">
      <section className="card p-6">
        <p className="eyebrow">Portfolio</p>
        <h2 className="mt-1 font-display text-2xl font-semibold">Watchlist Intelligence</h2>
        
        <div className="mt-5 flex flex-wrap gap-2">
          {sanitizePortfolio(settings.portfolio).map(p => (
            <span key={p.ticker} className="flex items-center gap-2 rounded-full bg-brand pl-3 pr-2 py-1.5 text-xs font-bold text-white">
              {p.ticker} <span className="font-normal opacity-70">({p.company})</span>
              <button onClick={() => removeWatchlist(p.ticker)} className="hover:bg-white/20 p-0.5 rounded-full"><X size={12} /></button>
            </span>
          ))}
        </div>
        
        <div className="mt-4 relative max-w-sm">
          <div className="relative">
            <Search size={14} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
            <input 
              value={watchlistQuery} 
              onChange={e => setWatchlistQuery(e.target.value)} 
              placeholder="Search company or ticker" 
              className="w-full rounded-xl border border-line bg-paper pl-10 pr-4 py-3 text-sm outline-none focus:border-brand" 
            />
          </div>
          {matchedWatchlist.length > 0 && (
            <div className="absolute z-10 mt-2 w-full rounded-xl border border-line bg-white shadow-xl max-h-60 overflow-auto">
              {matchedWatchlist.map(w => (
                <button 
                  key={w.ticker} 
                  onClick={() => addWatchlist(w)}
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
      <button onClick={save} className="flex w-full items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-4 text-sm font-black text-brand transition hover:brightness-95">
        {saved ? <><Check size={16} /> Saved</> : "Preferences auto-save"}
      </button>
    </aside>
  </div>;
}
