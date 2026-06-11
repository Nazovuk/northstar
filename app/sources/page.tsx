import { AlertTriangle, Database, Radio, ShieldCheck } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { generateDailyBrief } from "@/lib/briefing/generateDailyBrief";
import { SourcesList } from "@/components/sources-list";

export const dynamic = "force-dynamic";

export default async function SourcesPage() {
  const result = await generateDailyBrief();
  const available = result.sourceStatuses.filter((source) => source.status === "success" || source.status === "fallback").length;
  const unavailable = result.sourceStatuses.filter((source) => source.status === "unavailable").length;
  return <><PageHeading eyebrow="Şeffaflık" title="Kaynak Durumu" description="Canlı kaynaklar sunucuda güvenli biçimde taranır. Tek bir kaynak çalışmadığında panel diğer kaynaklar ve hibrit yedek veriyle devam eder." /><div className="mb-6 grid gap-3 sm:grid-cols-3"><div className="card p-5"><Database size={18} className="text-brand" /><p className="mt-4 font-display text-3xl font-semibold">{result.sourceStatuses.length}</p><p className="text-xs font-semibold text-muted">Tanımlı kaynak</p></div><div className="card p-5"><Radio size={18} className="text-brand" /><p className="mt-4 font-display text-3xl font-semibold">{available}</p><p className="text-xs font-semibold text-muted">Başarılı / yedek</p></div><div className="card p-5"><AlertTriangle size={18} className={unavailable ? "text-amber-600" : "text-brand"} /><p className="mt-4 font-display text-3xl font-semibold">{unavailable}</p><p className="text-xs font-semibold text-muted">Geçici olarak kullanılamıyor</p></div></div><SourcesList initialSources={result.sourceStatuses} /><p className="mt-4 flex items-center gap-2 text-xs text-muted"><ShieldCheck size={14} /> Aktif veri modu: <strong className="text-ink">{result.mode}</strong></p></>;
}
