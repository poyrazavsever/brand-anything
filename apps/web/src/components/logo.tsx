import Link from "next/link";

/*
 * "Brand Anything" in Outfit 800, letter-spacing -0.02em, drawn as SVG so the
 * descenders are never clipped. Units: font-size 100, baseline at y = 0.
 * Ink box measured from the font: x 6 → 704.6, ascenders 74 above the
 * baseline, descenders 23 below.
 */
const INK = { left: 6, right: 704.6, ascent: 74, descent: 23 };
const WIDTH = INK.right - INK.left;
const HEIGHT = INK.ascent + INK.descent;

/** The page-fold: orange until the middle of the "A", a thin grey fold, then ink. */
const FOLD = { x: 329, y: -37 }; // centre of the "A"
const DIR = { x: Math.sin((118 * Math.PI) / 180), y: -Math.cos((118 * Math.PI) / 180) }; // CSS 118deg
const HALF = 200;

/**
 * The wordmark. `height` is the ascender-to-baseline height in px: the box
 * the layout sees; descenders hang below it, outside the box.
 */
export function Wordmark({ height = 24, className = "" }: { height?: number; className?: string }) {
  const k = height / INK.ascent;
  return (
    <svg
      role="img"
      aria-label="Brand Anything"
      viewBox={`${INK.left} ${-INK.ascent} ${WIDTH} ${HEIGHT}`}
      width={WIDTH * k}
      height={HEIGHT * k}
      className={`shrink-0 overflow-visible ${className}`}
      style={{ marginBottom: -INK.descent * k }}
    >
      <defs>
        <linearGradient
          id="ba-fold"
          gradientUnits="userSpaceOnUse"
          x1={FOLD.x - DIR.x * HALF}
          y1={FOLD.y - DIR.y * HALF}
          x2={FOLD.x + DIR.x * HALF}
          y2={FOLD.y + DIR.y * HALF}
        >
          <stop offset="0.5" style={{ stopColor: "var(--signal)" }} />
          <stop offset="0.5" style={{ stopColor: "var(--stock)" }} />
          <stop offset="0.527" style={{ stopColor: "var(--stock)" }} />
          <stop offset="0.527" stopColor="currentColor" />
        </linearGradient>
      </defs>
      <text
        x={0}
        y={0}
        fill="url(#ba-fold)"
        fontSize={100}
        fontWeight={800}
        letterSpacing={-2}
        style={{ fontFamily: "var(--font-outfit), sans-serif" }}
      >
        Brand Anything
      </text>
    </svg>
  );
}

/** Mark + wordmark. The wordmark's letters are as tall as the mark and centred on it. */
export function Lockup({ size = 40, dark = false }: { size?: number; dark?: boolean }) {
  return (
    <Link href="/" aria-label="Brand Anything" className={`inline-flex items-center ${dark ? "text-paper" : "text-ink"}`} style={{ gap: size * 0.3 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/mark.svg" alt="" width={size} height={size} className={dark ? "" : "tile-shadow"} />
      <Wordmark height={size} />
    </Link>
  );
}
