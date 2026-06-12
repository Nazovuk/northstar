import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import type { Impact, Sentiment, ConfidenceBadge as ConfidenceBadgeType, CatalystType, SignalStrength } from "@/types";

export function Change({ value }: { value: number }) {
  const positive = value > 0;
  const neutral = value === 0;
  const Icon = neutral ? Minus : positive ? ArrowUpRight : ArrowDownRight;
  return <span className={`inline-flex items-center gap-0.5 text-xs font-bold ${neutral ? "text-muted" : positive ? "text-emerald-700" : "text-rose-700"}`}><Icon size={13} />{Math.abs(value).toFixed(2)}%</span>;
}

export function ImpactBadge({ impact }: { impact: Impact }) {
  const styles: Record<Impact, string> = {
    "High Conviction": "bg-emerald-100 text-emerald-800 border border-emerald-300",
    "Bullish": "bg-emerald-50 text-emerald-700",
    "Neutral": "bg-stone-100 text-stone-600",
    "Bearish": "bg-rose-50 text-rose-700",
    "High Risk": "bg-rose-100 text-rose-800 border border-rose-300"
  };
  return <span className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-wide ${styles[impact]}`}>{impact}</span>;
}

export function SentimentBadge({ sentiment }: { sentiment: Sentiment }) {
  const styles: Record<Sentiment, string> = {
    "Bullish": "bg-emerald-100 text-emerald-800 border border-emerald-300",
    "Moderately Bullish": "bg-emerald-50 text-emerald-700",
    "Neutral": "bg-stone-100 text-stone-600",
    "Moderately Bearish": "bg-rose-50 text-rose-700",
    "Bearish": "bg-rose-100 text-rose-800 border border-rose-300"
  };
  return <span className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-wide ${styles[sentiment]}`}>{sentiment}</span>;
}

export function ConfidenceBadge({ confidence }: { confidence: ConfidenceBadgeType }) {
  const styles: Record<ConfidenceBadgeType, string> = {
    "Very High Confidence": "bg-blue-100 text-blue-800 border border-blue-300",
    "High Confidence": "bg-blue-50 text-blue-700",
    "Medium Confidence": "bg-slate-100 text-slate-700",
    "Low Confidence": "bg-slate-50 text-slate-500"
  };
  return <span className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-wide ${styles[confidence]}`}>{confidence}</span>;
}

export function CatalystBadge({ catalyst }: { catalyst: CatalystType }) {
  return <span className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-wide bg-amber-50 text-amber-700 border border-amber-200`}>{catalyst}</span>;
}

export function SignalStrengthBadge({ strength }: { strength: SignalStrength }) {
  const styles: Record<SignalStrength, string> = {
    "Major": "bg-purple-100 text-purple-800 border border-purple-300",
    "Strong": "bg-indigo-100 text-indigo-800 border border-indigo-300",
    "Moderate": "bg-sky-100 text-sky-800",
    "Weak": "bg-slate-100 text-slate-700",
    "Noise": "bg-gray-100 text-gray-500 line-through"
  };
  return <span className={`rounded-full px-2 py-1 text-[10px] font-bold uppercase tracking-wide ${styles[strength]}`}>{strength}</span>;
}

export function SectionHeader({ kicker, title, action }: { kicker: string; title: string; action?: React.ReactNode }) {
  return <div className="mb-4 flex items-end justify-between gap-4"><div><p className="eyebrow mb-1">{kicker}</p><h2 className="section-title">{title}</h2></div>{action}</div>;
}
