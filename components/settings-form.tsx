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

function Toggle({ enabled, onClick }: { enabled: boolean; onClick: () => void }) {
  return <button onClick={onClick} className={`relative h-6 w-11 rounded-full transition ${enabled ? "bg-brand" : "bg-stone-300"}`}><span className={`absolute top-1 size-4 rounded-full bg-white transition ${enabled ? "left-6" : "left-1"}`} /></button>;
}

export function SettingsForm() {
  const [settings, setSettings] = useState<UserSettings>(defaultSettings);
  const [hydrated, setHydrated] = useState(false);
  const [saved, setSaved] = useState(false);


  // Taxonomy Searches
  const [searchQueries, setSearchQueries] = useState({ regions: "", countries: "", sectors: "", themes: "" });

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

        setSettings({
          ...defaultSettings,
          ...parsed,
          regions: Array.isArray(parsed.regions) ? parsed.regions : defaultSettings.regions,
          countries: Array.isArray(parsed.countries) ? parsed.countries : defaultSettings.countries,
          sectors: Array.isArray(parsed.sectors) ? parsed.sectors : defaultSettings.sectors,
          themes: Array.isArray(parsed.themes) ? parsed.themes : defaultSettings.themes,
          watchlist: migratedWatchlist,
        });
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

  const update = <K extends keyof UserSettings>(key: K, value: UserSettings[K]) => setSettings((current) => ({ ...current, [key]: value }));
  const toggleArray = (key: "regions" | "countries" | "sectors" | "themes", value: string) => {
    const arr = Array.isArray(settings[key]) ? settings[key] : defaultSettings[key];
    update(key, arr.includes(value) ? arr.filter(x => x !== value) : [...arr, value] as any);
  };
  const save = () => { setSaved(true); setTimeout(() => setSaved(false), 1800); };


  return <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
    <div className="space-y-6">
      <section className="card p-6">
        <p className="eyebrow">Portfolio</p>
        <h2 className="mt-1 font-display text-2xl font-semibold">Watchlist Intelligence</h2>
        
        <div className="mt-5 p-4 rounded-xl bg-stone-100/50 border border-line flex items-center justify-center text-center">
          <p className="text-sm font-semibold text-muted">
            Portföy izleme listesi artık <span className="text-ink">Kaynaklar &gt; Portfolio Watchlist</span> bölümünden yönetilir.
          </p>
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
