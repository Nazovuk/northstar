export function PageHeading({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <div className="mb-8 border-b border-line pb-7"><p className="eyebrow mb-2">{eyebrow}</p><h1 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">{title}</h1><p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted">{description}</p></div>;
}
