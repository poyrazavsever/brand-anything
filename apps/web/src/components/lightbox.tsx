"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { pop } from "./motion-kit";

export interface Shot {
  src: string;
  alt: string;
  download?: string;
}

/** Full-screen view of one image in a set: arrows, Esc, a shared-layout zoom from its tile. */
export function Lightbox({ shots, index, onIndex }: { shots: Shot[]; index?: number; onIndex: (i?: number) => void }) {
  useEffect(() => {
    if (index === undefined) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onIndex(undefined);
      if (e.key === "ArrowRight") onIndex((index + 1) % shots.length);
      if (e.key === "ArrowLeft") onIndex((index - 1 + shots.length) % shots.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, shots.length, onIndex]);
  if (typeof document === "undefined") return null;
  const shot = index === undefined ? undefined : shots[index];
  return createPortal(
    <AnimatePresence>
      {shot && (
        <motion.div key="lightbox" className="fixed inset-0 z-50 flex flex-col bg-ink/90 p-4 backdrop-blur md:p-8" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="flex items-center justify-between text-paper">
            <p className="font-semibold">
              {shot.alt} <span className="ml-2 text-sm text-stock">{index! + 1} / {shots.length}</span>
            </p>
            <div className="flex gap-2">
              {shot.download && (
                <a href={shot.download} download className="rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-graphite hover:bg-paper hover:text-ink">
                  İndir
                </a>
              )}
              <button type="button" onClick={() => onIndex(undefined)} className="rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-graphite hover:bg-paper hover:text-ink">
                Kapat ✕
              </button>
            </div>
          </div>
          <button type="button" aria-label="Kapat" className="relative mt-4 min-h-0 flex-1" onClick={() => onIndex(undefined)}>
            <motion.img
              layoutId={shot.src}
              src={shot.src}
              alt={shot.alt}
              transition={pop}
              className="absolute inset-0 m-auto max-h-full max-w-full rounded-2xl object-contain"
              onClick={(e) => e.stopPropagation()}
            />
          </button>
          {shots.length > 1 && (
            <div className="mt-4 flex justify-center gap-2">
              {shots.map((s, i) => (
                <button key={s.src} type="button" aria-label={s.alt} onClick={() => onIndex(i)} className={`h-2 rounded-full transition-all ${i === index ? "w-8 bg-signal" : "w-2 bg-graphite"}`} />
              ))}
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
