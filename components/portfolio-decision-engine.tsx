import { PortfolioDecision } from "@/types";

export function PortfolioDecisionEngine({ decisions }: { decisions?: PortfolioDecision[] }) {
  if (!decisions || decisions.length === 0) {
    return (
      <section className="card p-6">
        <h2 className="eyebrow mb-1">Portfolio Decision Engine</h2>
        <p className="text-sm font-semibold text-muted">No portfolio decisions triggered in this scan.</p>
      </section>
    );
  }

  return (
    <section className="card p-6">
      <h2 className="eyebrow mb-4">Portfolio Decision Engine</h2>
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {decisions.map((decision) => (
          <div key={decision.id} className="flex flex-col gap-3 rounded-xl border border-line bg-paper/50 p-4">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-lg font-bold uppercase tracking-tight text-brand">
                  {decision.ticker}
                </h3>
                {decision.companyName && (
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                    {decision.companyName}
                  </p>
                )}
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                  decision.decision === "IGNORE"
                    ? "bg-slate-100 text-slate-600"
                    : decision.decision === "MONITOR"
                    ? "bg-amber-100 text-amber-800"
                    : decision.decision === "OPPORTUNITY"
                    ? "bg-blue-100 text-blue-800"
                    : "bg-rose-100 text-rose-800"
                }`}
              >
                {decision.decision === "THESIS_RISK" ? "THESIS RISK" : decision.decision}
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Reason
              </p>
              <p className="text-xs font-medium leading-relaxed text-slate-700">
                {decision.reason}
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted">
                Action
              </p>
              <p className="text-xs font-bold leading-relaxed text-brand">
                {decision.action}
              </p>
            </div>

            <div className="mt-auto border-t border-line pt-3 flex flex-wrap gap-x-4 gap-y-2">
              <div className="flex flex-col">
                <span className="text-[9px] font-bold uppercase tracking-wider text-muted">Score</span>
                <span className="text-xs font-bold text-slate-800">{decision.decisionScore}</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[9px] font-bold uppercase tracking-wider text-muted">Confidence</span>
                <span className="text-xs font-bold text-slate-800">{decision.confidence}%</span>
              </div>
              <div className="flex flex-col">
                <span className="text-[9px] font-bold uppercase tracking-wider text-muted">Catalyst</span>
                <span className="text-xs font-bold text-slate-800">{decision.catalystType}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
