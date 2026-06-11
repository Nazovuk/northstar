"use client";

import { useEffect, useState } from "react";
import type { UserSettings } from "@/types";
import { defaultSettings } from "@/lib/mock-data/data";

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
    if (stored) setSettings(JSON.parse(stored) as UserSettings);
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

  return (
    <div className="card overflow-hidden">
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
            <span className={`w-fit rounded-full px-2 py-1 text-[9px] font-bold uppercase ${source.status === "success" ? "bg-emerald-50 text-emerald-700" : source.status === "unavailable" ? "bg-amber-50 text-amber-700" : "bg-stone-100 text-stone-600"}`}>{source.status}</span>
            
            <button 
              onClick={() => updateSource(source.name, !state.enabled, state.priority as "High" | "Medium" | "Low")}
              className={`flex items-center w-max gap-2 text-xs font-bold rounded-full px-3 py-1.5 transition ${state.enabled ? "bg-brand text-white" : "bg-stone-200 text-muted"}`}
            >
              <span className={`size-2 rounded-full ${state.enabled ? "bg-emerald-400" : "bg-stone-400"}`} />
              {state.enabled ? "Etkin" : "Devre dışı"}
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
    </div>
  );
}
