import { BrainCircuit, AlertCircle, ArrowRight, ShieldAlert, FileSearch, LineChart, Target, EyeOff } from "lucide-react";
import type { PortfolioDecision, Decision } from "@/types";

export function PortfolioDecisionEngine({ decisions }: { decisions?: PortfolioDecision[] }) {
  if (!decisions || decisions.length === 0) return null;

  const getDecisionConfig = (decision: Decision) => {
    switch (decision) {
      case "HIGH_PRIORITY_REVIEW":
        return { color: "text-rose-600 bg-rose-600/10 border-rose-600/20", icon: ShieldAlert, label: "High Priority Review" };
      case "REVIEW_THESIS":
        return { color: "text-amber-500 bg-amber-500/10 border-amber-500/20", icon: FileSearch, label: "Review Thesis" };
      case "CONSIDER_TRIMMING":
        return { color: "text-amber-600 bg-amber-600/10 border-amber-600/20", icon: Target, label: "Consider Trimming" };
      case "ADD_ON_WEAKNESS":
        return { color: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20", icon: LineChart, label: "Add On Weakness" };
      case "MONITOR":
        return { color: "text-brand bg-brand/10 border-brand/20", icon: EyeOff, label: "Monitor" };
      case "DO_NOTHING":
      default:
        return { color: "text-muted bg-paper border-line", icon: BrainCircuit, label: "Do Nothing" };
    }
  };

  return (
    <section className="mb-8">
      <div className="flex items-center gap-2 mb-4">
        <BrainCircuit size={16} className="text-brand" />
        <h2 className="font-display text-lg font-semibold tracking-wide">Portfolio Decision Engine</h2>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {decisions.map((decision) => {
          const config = getDecisionConfig(decision.decision);
          const Icon = config.icon;
          
          return (
            <div 
              key={decision.id} 
              className={`rounded-2xl border bg-paper/50 p-5 flex flex-col transition-colors ${decision.decision === "DO_NOTHING" ? "border-dashed border-line/50 opacity-80" : "border-line"}`}
            >
              <div className="flex items-start justify-between mb-4">
                <div>
                  <h3 className="font-display text-xl font-bold">{decision.ticker}</h3>
                  {decision.companyName && <p className="text-[10px] uppercase tracking-wider text-muted font-bold">{decision.companyName}</p>}
                </div>
                <div className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${config.color}`}>
                  <Icon size={12} />
                  {config.label}
                </div>
              </div>

              {decision.decision !== "DO_NOTHING" && (
                <div className="flex items-center gap-4 mb-4">
                  <div className="flex flex-col">
                    <span className="text-[10px] font-bold uppercase text-muted tracking-wider">Score</span>
                    <span className="text-sm font-bold">{decision.decisionScore}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[10px] font-bold uppercase text-muted tracking-wider">Confidence</span>
                    <span className="text-sm font-bold">{decision.confidence}%</span>
                  </div>
                  {decision.catalystType && (
                    <div className="flex flex-col">
                      <span className="text-[10px] font-bold uppercase text-muted tracking-wider">Catalyst</span>
                      <span className="text-sm font-bold text-brand truncate max-w-[120px]" title={decision.catalystType as string}>{decision.catalystType}</span>
                    </div>
                  )}
                </div>
              )}

              {decision.sourceHeadline && decision.decision !== "DO_NOTHING" && (
                <div className="mb-4 rounded-xl bg-white p-3 border border-line">
                  <p className="text-xs font-semibold italic text-stone-700">"{decision.sourceHeadline}"</p>
                </div>
              )}

              <div className="space-y-3 mb-4 flex-1">
                <div>
                  <p className="text-[10px] font-bold uppercase text-muted tracking-wider mb-1">Reasoning</p>
                  <p className="text-xs text-stone-600 font-medium">{decision.reason}</p>
                  {decision.scanStatus && (
                    <div className="mt-2 text-[10px] text-stone-500 italic space-y-1">
                      <p>Scan Status: {decision.scanStatus}</p>
                    </div>
                  )}
                </div>
                
                {decision.triggers && decision.triggers.length > 0 && (
                  <div>
                    <p className="text-[10px] font-bold uppercase text-muted tracking-wider mb-1">Thesis Triggers</p>
                    <ul className="space-y-1">
                      {decision.triggers.map((trigger, i) => (
                        <li key={i} className="text-[11px] text-stone-600 font-medium flex items-center gap-1.5">
                          <span className="size-1 rounded-full bg-brand/50 shrink-0" />
                          <span className="truncate" title={trigger}>{trigger}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className={`mt-auto rounded-xl border p-3 flex items-start gap-2 ${decision.decision === "DO_NOTHING" ? "bg-paper border-line" : "bg-brand/5 border-brand/20"}`}>
                <ArrowRight size={14} className={`mt-0.5 shrink-0 ${decision.decision === "DO_NOTHING" ? "text-muted" : "text-brand"}`} />
                <div>
                  <p className="text-[10px] font-bold uppercase text-muted tracking-wider mb-0.5">Action Recommended</p>
                  <p className={`text-xs font-bold ${decision.decision === "DO_NOTHING" ? "text-stone-600" : "text-stone-900"}`}>{decision.action}</p>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
