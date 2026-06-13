import { StructuredIntelligenceSection } from "@/types";

export function StructuredIntelligenceBrief({ data }: { data?: StructuredIntelligenceSection[] }) {
  if (!data || data.length === 0) return null;

  return (
    <div className="flex flex-col gap-8">
      {data.map((section) => {
        if (!section.items || section.items.length === 0) return null;

        return (
          <div key={section.id} className="group">
            <h4 className="text-[10px] font-bold uppercase tracking-widest text-[#B8860B] mb-4">
              {section.title}
            </h4>
            <div className="flex flex-col gap-5">
              {section.items.map((item) => (
                <article key={item.id} className="relative pl-4 before:absolute before:left-0 before:top-1.5 before:h-1.5 before:w-1.5 before:rounded-full before:bg-brand/40">
                  <div className="flex flex-col gap-1.5">
                    {/* Signal */}
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-muted mr-2">Sinyal:</span>
                      <span className="text-sm font-semibold text-stone-800">{item.signal}</span>
                    </div>

                    {/* Why It Matters */}
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-muted mr-2">Neden Önemli?:</span>
                      <span className="text-sm text-stone-700">{item.whyItMatters}</span>
                    </div>

                    {/* Portfolio Impact */}
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-muted mr-2">Portföy Etkisi:</span>
                      <span className={`text-[11px] font-bold uppercase tracking-wide ${item.portfolioImpact === "Direct" ? "text-red-600" : item.portfolioImpact === "Indirect" ? "text-amber-600" : "text-stone-500"}`}>
                        {item.portfolioImpact === "Direct" ? "Doğrudan" : item.portfolioImpact === "Indirect" ? "Dolaylı" : "Yok"}
                      </span>
                    </div>

                    {/* Watch Next */}
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-muted mr-2">Takip Edilecek:</span>
                      <span className="text-[12px] font-medium text-stone-600">{item.watchNext}</span>
                    </div>

                    {/* Confidence */}
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-widest text-muted mr-2">Güven Skoru:</span>
                      <span className="text-[11px] font-bold text-brand">{item.confidence}/100</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            <hr className="border-line mt-8 last:hidden group-last:hidden" />
          </div>
        );
      })}
    </div>
  );
}
