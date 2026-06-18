import { PortfolioImpactAlert } from "@/types";
import { TrendingDown, TrendingUp, Activity, AlertCircle } from "lucide-react";
import { getCompanyIdentity, validatePortfolioImpactAlerts } from "@/lib/briefing/portfolioImpactValidation";

export function PortfolioImpactAlerts({ alerts }: { alerts?: PortfolioImpactAlert[] }) {
  const validatedAlerts = validatePortfolioImpactAlerts(alerts, "render");
  if (validatedAlerts.length === 0) return null;

  return (
    <div className="space-y-4 mb-8">
      {validatedAlerts.map(alert => (
        <div key={alert.id} className={`rounded-xl border shadow-sm overflow-hidden ${
          alert.impactDirection === "Negative" ? "border-rose-200 bg-rose-50/50" : 
          alert.impactDirection === "Positive" ? "border-emerald-200 bg-emerald-50/50" : 
          "border-amber-200 bg-amber-50/50"
        }`}>
          {/* Header */}
          <div className={`px-4 py-2 border-b flex flex-wrap gap-3 items-center justify-between ${
            alert.impactDirection === "Negative" ? "border-rose-100 bg-rose-100/50" : 
            alert.impactDirection === "Positive" ? "border-emerald-100 bg-emerald-100/50" : 
            "border-amber-100 bg-amber-100/50"
          }`}>
            <div className="flex items-center gap-3">
              <span className={`flex items-center gap-1.5 text-xs font-black tracking-widest uppercase ${
                alert.impactDirection === "Negative" ? "text-rose-700" : 
                alert.impactDirection === "Positive" ? "text-emerald-700" : 
                "text-amber-700"
              }`}>
                {alert.impactDirection === "Negative" ? <TrendingDown size={14} /> : 
                 alert.impactDirection === "Positive" ? <TrendingUp size={14} /> : 
                 <Activity size={14} />}
                PORTFOLIO IMPACT: {alert.ticker} · {getCompanyIdentity(alert.ticker).displayName}
              </span>
              <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                alert.priority === "CRITICAL" ? "bg-red-600 text-white animate-pulse" : "bg-black text-white"
              }`}>
                {alert.priority} PRIORITY
              </span>
              {alert.executivePriority && (
                <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider ${
                  alert.executivePriority.tier === "Tier 1" ? "bg-brand text-white" :
                  alert.executivePriority.tier === "Tier 2" ? "bg-amber-100 text-amber-800" :
                  "bg-slate-100 text-slate-600"
                }`}>
                  {alert.executivePriority.tier} — {alert.executivePriority.label}
                </span>
              )}
            </div>

            
            <div className="flex gap-4 text-[10px] font-bold uppercase tracking-widest text-slate-600">
              <span className="flex items-center gap-1"><AlertCircle size={12}/> {alert.impactType}</span>
              <span>Horizon: {alert.timeHorizon}</span>
              <span>Impact: {alert.impactScore}</span>
              <span>Confidence: {alert.confidence}%</span>
            </div>
          </div>
          
          {/* Content */}
          <div className="p-4 grid gap-5 md:grid-cols-4">
            <div>
              <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">What Happened</h4>
              <p className="text-sm font-semibold text-slate-900 leading-snug">{alert.whatHappened}</p>
            </div>
            <div>
              <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Why It Matters</h4>
              <p className="text-sm text-slate-700 leading-snug">{alert.whyItMatters}</p>
            </div>
            <div>
              <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">Portfolio Impact</h4>
              <p className={`text-sm font-bold leading-snug ${
                alert.impactDirection === "Negative" ? "text-rose-800" : 
                alert.impactDirection === "Positive" ? "text-emerald-800" : 
                "text-amber-800"
              }`}>{alert.portfolioImpact}</p>
            </div>
            <div>
              <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">What To Watch Next</h4>
              <p className="text-sm font-medium text-slate-800 leading-snug">{alert.whatToWatchNext}</p>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
