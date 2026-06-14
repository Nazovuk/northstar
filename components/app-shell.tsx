"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Archive, Compass, Database, Settings } from "lucide-react";

const nav = [
  { href: "/", label: "Panel", icon: Compass },
  { href: "/archive", label: "Arşiv", icon: Archive },
  { href: "/sources", label: "Kaynaklar", icon: Database },
  { href: "/settings", label: "Ayarlar", icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line/80 bg-paper/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1500px] items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
          <Link href="/" className="flex shrink-0 items-center gap-2 sm:gap-3">
            <span className="grid size-8 place-items-center rounded-full bg-brand text-xs font-black text-accent">N</span>
            <span>
              <span className="block font-display text-base font-semibold leading-none sm:text-xl">Northstar</span>
              <span className="mt-1 hidden text-[9px] font-bold uppercase tracking-[0.22em] text-muted sm:block">Filtered Intelligence</span>
            </span>
          </Link>
          <nav className="flex items-center gap-0.5 rounded-full border border-line bg-white p-1 sm:gap-1">
            {nav.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return <Link key={href} href={href} aria-label={label} title={label} className={`flex items-center gap-2 rounded-full p-2 text-xs font-semibold transition sm:px-3 ${active ? "bg-brand text-white" : "text-muted hover:text-ink"}`}><Icon size={14} /><span className="hidden sm:inline">{label}</span></Link>;
            })}
          </nav>
          <div className="hidden text-right sm:block">
            <p className="text-xs font-semibold">İstihbarat Paneli</p>
            <p className="text-[10px] text-muted">Londra · TR</p>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1500px] px-4 pb-24 pt-6 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
