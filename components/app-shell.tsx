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
      <header className="MobileStickyNavOnly sticky top-0 z-30 border-b border-line/80 bg-paper/90 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1500px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-3">
            <span className="grid size-8 place-items-center rounded-full bg-brand text-xs font-black text-accent">N</span>
            <span>
              <span className="block font-display text-xl font-semibold leading-none">Northstar</span>
              <span className="mt-1 block text-[9px] font-bold uppercase tracking-[0.22em] text-muted">Filtered Intelligence</span>
            </span>
          </Link>
          <nav className="hidden items-center gap-1 rounded-full border border-line bg-white p-1 sm:flex">
            {nav.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return <Link key={href} href={href} className={`flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold transition ${active ? "bg-brand text-white" : "text-muted hover:text-ink"}`}><Icon size={14} />{label}</Link>;
            })}
          </nav>
          <div className="text-right">
            <p className="text-xs font-semibold">İstihbarat Paneli</p>
            <p className="text-[10px] text-muted">Londra · TR</p>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-[1500px] px-4 pb-24 pt-6 sm:px-6 lg:px-8">{children}</main>
      <nav className="fixed inset-x-3 bottom-3 z-40 flex justify-around rounded-2xl border border-line bg-white/95 p-2 shadow-card backdrop-blur sm:hidden">
        {nav.map(({ href, label, icon: Icon }) => <Link key={href} href={href} className={`flex min-w-16 flex-col items-center gap-1 rounded-xl py-2 text-[10px] font-semibold ${pathname === href ? "bg-brand text-white" : "text-muted"}`}><Icon size={16} />{label}</Link>)}
      </nav>
    </div>
  );
}
