import { ShieldCheck, AlertTriangle } from "lucide-react";
import type { PortfolioHealth } from "@/types";

const statusStyles: Record<PortfolioHealth["status"], string> = {
  Excellent: "text-emerald-500 bg-emerald-500/10 border-emerald-500/20",
  Good: "text-brand bg-brand/10 border-brand/20",
  Neutral: "text-muted bg-paper border-line",
  Weak: "text-amber-500 bg-amber-500/10 border-amber-500/20",
  "At Risk": "text-rose-600 bg-rose-600/10 border-rose-600/20"
};

export function PortfolioHealthSection({ health }: { health?: PortfolioHealth }) {
  if (!health) return null;

  return (
    <section className="mb-8">
      <div className="mb-4 flex items-center gap-2">
        <ShieldCheck size={16} className="text-brand" />
        <h2 className="font-display text-lg font-semibold tracking-wide">Portfolio Health</h2>
      </div>

      <div className="rounded-2xl border border-line bg-paper/50 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted">Health Score</p>
            <p className="mt-1 font-display text-3xl font-bold tabular-nums">{health.score}</p>
          </div>
          <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${statusStyles[health.status]}`}>
            {health.status}
          </span>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-muted">{health.explanation}</p>

        {health.concentrationWarnings.length > 0 ? (
          <ul className="mt-4 space-y-2 border-t border-line/60 pt-4">
            {health.concentrationWarnings.map((warning, index) => (
              <li key={index} className="flex items-start gap-2 text-xs text-amber-600">
                <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                <span>{warning}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
