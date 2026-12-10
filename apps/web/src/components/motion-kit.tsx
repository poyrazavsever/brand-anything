"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useAnimate, type Variants } from "motion/react";

/** Spring used for every pop in the studio. */
export const pop = { type: "spring", stiffness: 420, damping: 26 } as const;

/** Grid of options: children rise in one after another. */
export const gridVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.045, delayChildren: 0.12 } },
};

export const itemVariants: Variants = {
  hidden: { opacity: 0, y: 22, scale: 0.94 },
  show: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", stiffness: 260, damping: 24 } },
};

export function StaggerGrid({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <motion.div className={className} variants={gridVariants} initial="hidden" animate="show">
      {children}
    </motion.div>
  );
}

/**
 * A selectable option. Pops in with the grid, lifts on hover, gets a ring and
 * a badge when picked (the pick's number in multi-select), and shakes when it
 * can't be picked.
 */
export function SelectCard({
  selected,
  order,
  blocked = false,
  onSelect,
  onBlocked,
  className = "",
  style,
  children,
}: {
  selected: boolean;
  /** 1-based pick order, shown in the badge for multi-select steps. */
  order?: number;
  /** Picking is not allowed right now (e.g. the maximum is reached). */
  blocked?: boolean;
  onSelect: () => void;
  onBlocked?: () => void;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
}) {
  const [scope, animate] = useAnimate();
  const click = () => {
    if (blocked && !selected) {
      animate(scope.current, { x: [0, -8, 8, -5, 5, 0] }, { duration: 0.4 });
      onBlocked?.();
      return;
    }
    onSelect();
  };
  return (
    <motion.div variants={itemVariants} className="relative">
      <div ref={scope}>
        <motion.button
          type="button"
          onClick={click}
          aria-pressed={selected}
          whileHover={{ y: -4 }}
          whileTap={{ scale: 0.97 }}
          animate={{ opacity: blocked && !selected ? 0.55 : 1 }}
          transition={pop}
          className={`relative block w-full rounded-3xl border text-left transition-[border-color,box-shadow,background-color] duration-200 ${
            selected
              ? "border-ink bg-white shadow-[0_0_0_3px_var(--signal),0_18px_40px_-18px_rgb(17_17_17/0.45)]"
              : "border-line bg-white/70 hover:border-stock hover:shadow-[0_16px_36px_-22px_rgb(17_17_17/0.5)]"
          } ${className}`}
          style={style}
        >
          {children}
        </motion.button>
      </div>
      <AnimatePresence>
        {selected && (
          <motion.span
            key="badge"
            initial={{ scale: 0, rotate: -60 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0, rotate: 60 }}
            transition={pop}
            className="pointer-events-none absolute -right-2 -top-2 z-10 grid h-8 min-w-8 place-items-center rounded-full bg-signal px-2 text-sm font-bold text-ink shadow-md ring-4 ring-paper"
          >
            {order ?? "✓"}
          </motion.span>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export interface TrayItem {
  id: string;
  label: string;
  /** A colour dot (or small swatch strip) shown before the label. */
  colors?: string[];
}

/** The current picks, as chips that pop in and out. */
export function SelectionTray({ items, onRemove }: { items: TrayItem[]; onRemove?: (id: string) => void }) {
  return (
    <div className="flex min-w-0 flex-1 items-center justify-center gap-2 overflow-hidden px-2">
      <AnimatePresence mode="popLayout" initial={false}>
        {items.map((it) => (
          <motion.span
            layout
            key={it.id}
            initial={{ opacity: 0, scale: 0.5, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.5, y: 14 }}
            transition={pop}
            className="flex shrink-0 items-center gap-2 rounded-full border border-line bg-white py-1 pl-2 pr-1 text-sm shadow-sm"
          >
            {it.colors && (
              <span className="flex overflow-hidden rounded-full ring-1 ring-black/10">
                {it.colors.slice(0, 4).map((c) => (
                  <span key={c} className="h-3.5 w-2.5" style={{ background: c }} />
                ))}
              </span>
            )}
            <span className="max-w-40 truncate">{it.label}</span>
            {onRemove ? (
              <button type="button" onClick={() => onRemove(it.id)} aria-label={`${it.label} seçimini kaldır`} className="grid h-5 w-5 place-items-center rounded-full text-graphite hover:bg-paper">
                ×
              </button>
            ) : (
              <span className="w-1" />
            )}
          </motion.span>
        ))}
      </AnimatePresence>
    </div>
  );
}

/** "Add a note": a link that opens into a textarea. Starts open when there is a note. */
export function NoteField({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const [open, setOpen] = useState(value.length > 0);
  return (
    <div className="mt-8 max-w-3xl">
      <button type="button" onClick={() => setOpen((o) => !o)} className="flex items-center gap-2 text-sm font-semibold text-graphite hover:text-ink">
        <motion.span animate={{ rotate: open ? 45 : 0 }} transition={pop} className="grid h-6 w-6 place-items-center rounded-full border border-line bg-white">
          +
        </motion.span>
        Not ya da kendi referans linkini ekle
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ type: "spring", stiffness: 300, damping: 32 }}
            className="overflow-hidden"
          >
            <textarea
              autoFocus={value.length === 0}
              className="mt-3 min-h-24 w-full rounded-2xl border border-line bg-white px-4 py-3 outline-none transition focus:border-ink focus:ring-2 focus:ring-signal/40"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={placeholder}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

/** A short message that pops up and leaves by itself. */
export function Toast({ message }: { message: string | null }) {
  // Portal: step transitions transform their container, which would pin a fixed element to it.
  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {message && (
        <motion.p
          key={message}
          initial={{ opacity: 0, y: 12, scale: 0.9 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.9 }}
          transition={pop}
          className="pointer-events-none fixed inset-x-0 bottom-24 z-30 mx-auto w-fit rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-paper shadow-lg"
        >
          {message}
        </motion.p>
      )}
    </AnimatePresence>,
    document.body,
  );
}
