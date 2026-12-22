"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { KitSummary } from "@/lib/kits";
import { REPO } from "@/lib/landing-copy";
import { Lockup } from "./logo";

/**
 * The studio's frame: a dark sidebar (where you are, your kits) around one
 * light panel with its own toolbar, scroll area and footer. The panel
 * scrolls, not the window: scroll it with `scrollPanel`.
 */

const PANEL = "studio-panel";
export const scrollPanel = (to: { top: number; behavior?: ScrollBehavior }) => document.getElementById(PANEL)?.scrollTo(to);

const PATHS = {
  back: "M10 3 5 8l5 5",
  forward: "m6 3 5 5-5 5",
  chevron: "m4 6 4 4 4-4",
  panel: "M2.5 3h11v10h-11zM6 3v10",
  folder: "M2 4.500V12.500h12V5.500H8L6.500 3.500H2z",
  check: "m3.500 8.500 3 3 6-7",
  plus: "M8 3v10M3 8h10",
  grid: "M2.500 2.500h4.500v4.500H2.500zM9 2.500h4.500v4.500H9zM2.500 9h4.500v4.500H2.500zM9 9h4.500v4.500H9z",
  book: "M8 4C6.500 3 4.500 2.800 2.500 3v9.500c2-.2 4 0 5.500 1 1.500-1 3.500-1.200 5.500-1V3C11.500 2.800 9.500 3 8 4zM8 4v9.500",
  home: "M2.500 7.500 8 3l5.500 4.500V13h-11z",
  search: "M7 11.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9zM10.500 10.500l3 3",
  download: "M8 2.5v7.5M4.800 7 8 10.200 11.200 7M3 13h10",
  open: "M6.500 3.500H3.500v9h9V9.500M9 3h4v4M13 3 7.500 8.500",
  refresh: "M12.800 6.200A5.200 5.200 0 1 0 13.200 8.500M13 3v3.300H9.700",
  close: "m4 4 8 8M12 4l-8 8",
  alert: "M8 5v3.500M8 11v.01M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12z",
  edit: "m10.500 3 2.500 2.500L6 12.500l-3 .5.500-3z",
  lock: "M4 7.500h8V13H4zM5.500 7.500V5.500a2.500 2.500 0 0 1 5 0v2",
};
export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 15, className = "" }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`} aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  );
}

export function RoundButton({ icon, label, onClick, disabled }: { icon: IconName; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} title={label} className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white text-ink ring-1 ring-line transition hover:bg-paper disabled:opacity-35">
      <Icon name={icon} />
    </button>
  );
}

/** The kits on this machine; undefined while loading. */
export function useKits() {
  const [kits, setKits] = useState<KitSummary[]>();
  const [error, setError] = useState<string>();
  useEffect(() => {
    let live = true;
    fetch("/api/kits", { cache: "no-store" })
      .then(async (r) => {
        const data = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(data.error ?? `İstek başarısız (${r.status})`);
        return data as KitSummary[];
      })
      .then((k) => live && setKits(k))
      .catch((e: Error) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, []);
  return { kits, error };
}

export const kitHref = (k: KitSummary) => (k.phase === "kit" ? `/kits/${k.slug}` : `/studio?kit=${k.slug}`);

const ROW = "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-[7px] text-left text-[13px] transition-colors";
export const NavLabel = ({ children }: { children: React.ReactNode }) => <p className="px-2.5 pb-1.5 font-mono text-[10.5px] uppercase tracking-[0.06em] text-white/45">{children}</p>;

/** Slides its content open and shut; shut, it can't be reached by keyboard either. */
export function Collapse({ open, children }: { open: boolean; children: React.ReactNode }) {
  return (
    <div inert={!open} className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${open ? "grid-rows-[1fr]" : "grid-rows-[0fr] opacity-0"}`}>
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

/** One line of the sidebar. */
export function NavItem({ active, muted, disabled, expanded, onClick, children }: { active?: boolean; /** For a line that opens a group. */ expanded?: boolean; muted?: boolean; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-current={active ? "true" : undefined}
      aria-expanded={expanded}
      className={`${ROW} ${active ? "bg-white/[0.12] text-white" : muted ? "text-white/40" : "text-white/80"} enabled:hover:bg-white/[0.08] enabled:hover:text-white`}
    >
      {children}
    </button>
  );
}

function KitDot({ kit }: { kit: KitSummary }) {
  return (
    <span className="grid h-[18px] w-[18px] shrink-0 place-items-center overflow-hidden rounded-[5px] p-[2px]" style={{ background: kit.colors[0] ?? "#fff" }}>
      {kit.logo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/api/kits/${kit.slug}/files/${kit.logo}`} alt="" className="max-h-full max-w-full object-contain" />
      )}
    </span>
  );
}

export function StudioShell({
  nav,
  current,
  toolbar,
  progress,
  footer,
  children,
}: {
  /** The page's own part of the sidebar: steps or sections. */
  nav?: React.ReactNode;
  /** Slug of the open kit. */
  current?: string;
  toolbar?: React.ReactNode;
  /** 0–1: a hairline under the toolbar. */
  progress?: number;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { kits } = useKits();
  // Open by default on wide screens; on small ones it slides over the panel.
  const [hidden, setHidden] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const toggle = () => (window.matchMedia("(min-width: 900px)").matches ? setHidden((h) => !h) : setDrawer((d) => !d));

  return (
    <div className="fixed inset-0 flex bg-shell text-ink">
      <button type="button" aria-label="Menüyü kapat" onClick={() => setDrawer(false)} className={`absolute inset-0 z-30 bg-black/50 transition-[opacity,visibility] duration-300 motion-reduce:transition-none min-[900px]:hidden ${drawer ? "" : "invisible opacity-0"}`} />
      <aside
        className={`absolute inset-y-0 left-0 z-40 flex w-[248px] shrink-0 flex-col bg-shell transition-[transform,margin,visibility] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none min-[900px]:static min-[900px]:translate-x-0 ${drawer ? "" : "invisible -translate-x-full"} ${hidden ? "min-[900px]:invisible min-[900px]:-ml-[248px]" : "min-[900px]:visible"}`}
      >
        <div className="flex h-14 shrink-0 items-center px-4">
          <Lockup size={24} dark />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-4 [scrollbar-color:#555_transparent] [scrollbar-width:thin]" onClick={(e) => (e.target as HTMLElement).closest("button,a") && !(e.target as HTMLElement).closest("[data-toggle]") && setDrawer(false)}>
          {nav && <div className="border-b border-white/10 pb-4 pt-2">{nav}</div>}
          <div className="pt-4">
            <NavLabel>Kitlerin</NavLabel>
            {/* Plain links: the studio reads its query once, when the page loads. */}
            <a href="/studio?new=1" className={`${ROW} text-white/80 hover:bg-white/[0.08] hover:text-white`}>
              <Icon name="plus" />
              Yeni kit
            </a>
            {kits?.slice(0, 8).map((k) => (
              <a key={k.slug} href={kitHref(k)} aria-current={k.slug === current ? "page" : undefined} className={`${ROW} ${k.slug === current ? "bg-white/[0.12] text-white" : "text-white/80"} hover:bg-white/[0.08] hover:text-white`}>
                <KitDot kit={k} />
                <span className="truncate">{k.name}</span>
              </a>
            ))}
          </div>
        </div>
        <div className="shrink-0 border-t border-white/10 px-2 py-3 text-white/80">
          <Link href="/kits" className={`${ROW} hover:bg-white/[0.08] hover:text-white`}><Icon name="grid" />Tüm kitler</Link>
          <a href={`${REPO}/blob/main/docs/GUIDE.md`} target="_blank" rel="noreferrer" className={`${ROW} hover:bg-white/[0.08] hover:text-white`}><Icon name="book" />Rehber</a>
          <Link href="/" className={`${ROW} hover:bg-white/[0.08] hover:text-white`}><Icon name="home" />Ana sayfa</Link>
        </div>
      </aside>

      <main className={`relative m-1.5 flex min-w-0 flex-1 flex-col overflow-hidden rounded-[14px] bg-white transition-[margin] duration-300 ${hidden ? "" : "min-[900px]:ml-0"}`}>
        <div className="relative flex h-14 shrink-0 items-center gap-2 border-b border-line px-3.5">
          <RoundButton icon="panel" label="Menüyü aç ya da kapat" onClick={toggle} />
          {toolbar}
          {progress !== undefined && <span className="absolute inset-x-0 -bottom-px h-px origin-left bg-signal transition-transform duration-500" style={{ transform: `scaleX(${progress})` }} />}
        </div>
        <div id={PANEL} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">{children}</div>
        {footer && <div className="shrink-0 border-t border-line bg-white">{footer}</div>}
      </main>
    </div>
  );
}
