"use client";

import { useEffect, useRef, useState } from "react";
import { Icon, type IconName } from "./shell";

/** The studio's buttons and small controls: one shape, three weights. */

type Look = "primary" | "outline" | "ghost";
const LOOK: Record<Look, string> = {
  primary: "bg-ink text-paper hover:bg-[#333]",
  outline: "bg-white text-ink ring-1 ring-inset ring-line hover:bg-paper hover:ring-stock",
  ghost: "text-graphite hover:bg-black/[0.05] hover:text-ink",
};
const SIZE = { sm: "h-8 px-3 gap-1.5", md: "h-9 px-4 gap-2" };
const BASE = "inline-flex shrink-0 items-center justify-center whitespace-nowrap rounded-full text-[13px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-35";

export const buttonClass = (look: Look = "outline", size: keyof typeof SIZE = "md") => `${BASE} ${LOOK[look]} ${SIZE[size]}`;

type Common = { look?: Look; size?: keyof typeof SIZE; icon?: IconName; children?: React.ReactNode; className?: string };

export function Button({ look, size, icon, children, className = "", ...rest }: Common & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, keyof Common>) {
  return (
    <button type="button" {...rest} className={`${buttonClass(look, size)} ${className}`}>
      {icon && <Icon name={icon} size={14} />}
      {children}
    </button>
  );
}

export function ButtonLink({ look, size, icon, children, className = "", ...rest }: Common & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, keyof Common>) {
  return (
    <a {...rest} className={`${buttonClass(look, size)} ${className}`}>
      {icon && <Icon name={icon} size={14} />}
      {children}
    </a>
  );
}

/** A square-ish icon button; the label is read out and shown on hover. */
export function IconButton({ icon, label, ...rest }: { icon: IconName; label: string } & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className" | "children">) {
  return (
    <button type="button" {...rest} aria-label={label} title={label} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-graphite transition-colors hover:bg-black/[0.05] hover:text-ink disabled:pointer-events-none disabled:opacity-35">
      <Icon name={icon} size={15} />
    </button>
  );
}

/** One of several choices, or a filter. */
export const chipClass = (on: boolean) =>
  `inline-flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[13px] font-medium transition-colors ${on ? "bg-ink text-paper" : "bg-white ring-1 ring-inset ring-line hover:bg-paper hover:ring-stock"}`;

/** Tabs in a grey track. */
export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { id: T; label: string; count?: number; disabled?: boolean }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex w-fit max-w-full overflow-x-auto rounded-full bg-black/[0.05] p-1 [scrollbar-width:none]">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          disabled={o.disabled}
          aria-pressed={o.id === value}
          onClick={() => onChange(o.id)}
          className={`flex h-8 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[13px] font-medium transition-colors disabled:opacity-40 ${o.id === value ? "bg-white text-ink shadow-[0_1px_2px_rgb(0_0_0/0.12)]" : "text-graphite enabled:hover:text-ink"}`}
        >
          {o.label}
          {o.count !== undefined && <span className="tabular-nums text-graphite">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** A button that opens a small panel; closes on a pick, an outside click or Escape. */
export function Menu({ trigger, children, align = "left", className = "" }: { trigger: (open: boolean, toggle: () => void) => React.ReactNode; children: React.ReactNode; align?: "left" | "right"; className?: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", out);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", out);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div ref={ref} className="relative">
      {trigger(open, () => setOpen((o) => !o))}
      {open && (
        <div onClick={() => setOpen(false)} className={`absolute top-full z-20 mt-2 rounded-2xl bg-white p-1.5 shadow-[0_0_0_1px_rgb(0_0_0/0.07),0_20px_50px_-16px_rgb(0_0_0/0.35)] ${align === "right" ? "right-0" : "left-0"} ${className}`}>
          {children}
        </div>
      )}
    </div>
  );
}
export const menuRow = "flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-left text-[13px] transition-colors hover:bg-paper";

/* The providers' own marks (theirs, shown to name the service that is used). */
const MARKS: Record<string, { bg: string; fg: string; path: string; box: number; pad: number }> = {
  higgsfield: {
    bg: "#CCFF1F",
    fg: "#0e0e10",
    box: 20,
    pad: 0.16,
    path: "M18.3498 9.83713L18.3339 9.65759C18.1831 7.93447 17.0963 4.69261 14.0816 4.69261C11.8445 4.69261 10.1545 6.97097 8.66311 8.97967C7.47302 10.5883 6.4419 11.9683 5.3073 11.9683C5.00574 11.9357 4.61708 11.7805 4.3792 11.4294C4.16497 11.1108 4.10948 10.7026 4.22046 10.2126C4.39489 9.43684 5.39463 8.7182 6.44963 7.95063C7.02864 7.54238 7.6238 7.10955 8.03634 6.69311C9.22643 5.5091 9.82932 4.65164 9.82932 3.2717C9.82932 1.89176 9.09157 1.20565 8.47276 0.911636C7.23514 0.323844 5.41851 0.666781 4.26026 1.69583C4.08583 1.85922 3.91117 2.01418 3.75243 2.16119C2.58622 3.23097 1.80094 3.95781 0 3.40232V5.63972C2.38791 6.72588 4.39512 4.65164 5.15675 3.69633C5.74372 3.06758 6.36253 2.70006 6.82283 2.70006H6.84671C7.05298 2.70825 7.22741 2.78995 7.35454 2.93696C7.56081 3.18204 7.64018 3.46786 7.60038 3.78622C7.51305 4.45594 6.83875 5.23967 5.60113 6.09713C4.14928 7.10159 1.7218 8.78374 1.53122 10.8987C1.3884 12.4177 2.15003 13.9365 3.34012 14.5243C6.11669 15.8798 7.80665 13.5444 9.5994 11.0783C10.9719 9.1756 12.273 7.37103 14.0818 7.37103C15.7081 7.37103 16.311 8.75916 16.311 9.63301V9.80459L16.1523 9.83713C12.2095 10.5558 10.0595 14.3611 10.0595 16.1167C10.0595 17.8724 11.5034 19.375 13.2804 19.375C15.359 19.375 17.9293 17.5458 18.3419 12.4013L18.3578 12.2136H20V9.83737H18.3498V9.83713ZM16.1998 12.4746C15.8826 15.5531 14.3513 16.9904 13.4232 16.9904C13.0027 16.9904 12.4158 16.631 12.4158 15.9615C12.4158 15.2104 13.5026 12.932 15.946 12.2543L16.2316 12.1808L16.1998 12.4748V12.4746Z",
  },
  fal: {
    bg: "#EC0648",
    fg: "#ffffff",
    box: 24,
    pad: 0.2,
    path: "M15.477 0c.415 0 .749.338.788.752a7.775 7.775 0 006.985 6.984c.413.04.752.373.752.788v6.952c0 .415-.338.748-.752.788a7.775 7.775 0 00-6.985 6.984c-.04.414-.373.752-.788.752H8.525c-.416 0-.749-.338-.789-.752a7.775 7.775 0 00-6.984-6.984c-.414-.04-.752-.373-.752-.788V8.524c0-.415.338-.748.752-.788A7.775 7.775 0 007.736.752C7.776.338 8.11 0 8.526 0h6.95zM4.819 11.98a7.226 7.226 0 007.223 7.23 7.226 7.226 0 007.223-7.23c0-3.994-3.234-7.23-7.223-7.23a7.227 7.227 0 00-7.223 7.23z",
  },
  replicate: { bg: "#0e0e10", fg: "#ffffff", box: 24, pad: 0.24, path: "M22 10.552v2.26h-7.932V22H11.54V10.552H22zM22 2v2.264H4.528V22H2V2h20zm0 4.276V8.54H9.296V22H6.768V6.276H22z" },
  demo: { bg: "#e8e8e4", fg: "#5f5f64", box: 16, pad: 0.2, path: "M3 3h4v4H3zM9 3h4v4H9zM3 9h4v4H3zM9 9h4v4H9z" },
};

export function ProviderMark({ id, size = 32 }: { id: string; size?: number }) {
  const m = MARKS[id] ?? MARKS.demo;
  const inner = size * (1 - m.pad * 2);
  return (
    <span className="grid shrink-0 place-items-center" style={{ width: size, height: size, background: m.bg, color: m.fg, borderRadius: size * 0.28 }} aria-hidden>
      <svg width={inner} height={inner} viewBox={`0 0 ${m.box} ${m.box}`} fill="currentColor">
        <path d={m.path} fillRule="evenodd" clipRule="evenodd" />
      </svg>
    </span>
  );
}
