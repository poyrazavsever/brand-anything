/*
 * Spot illustrations for the product-type question. Sticker style in the
 * studio's palette: ink outlines, flat fills, a few warm accents, a soft
 * ground shadow. Drawn in a 120 x 96 box.
 */

const INK = "#111111";
const PAPER = "#F4F1EA";
const SIGNAL = "#FF5B1F";
const STOCK = "#C9C3B6";
const WHITE = "#FFFFFF";
const SUN = "#FFC93C";
const MINT = "#7FD1AE";
const SKY = "#8EC5FF";
const PINK = "#FF9EB5";

const line = { stroke: INK, strokeWidth: 2.5, strokeLinejoin: "round", strokeLinecap: "round" } as const;

function Ground({ w = 34 }: { w?: number }) {
  return <ellipse cx="60" cy="88" rx={w} ry="4" fill={INK} opacity="0.12" />;
}

function Sparkle({ x, y, s = 1, color = SUN }: { x: number; y: number; s?: number; color?: string }) {
  return (
    <path
      d={`M${x} ${y - 7 * s} Q${x + 1.2 * s} ${y - 1.2 * s} ${x + 7 * s} ${y} Q${x + 1.2 * s} ${y + 1.2 * s} ${x} ${y + 7 * s} Q${x - 1.2 * s} ${y + 1.2 * s} ${x - 7 * s} ${y} Q${x - 1.2 * s} ${y - 1.2 * s} ${x} ${y - 7 * s} Z`}
      fill={color}
      {...line}
      strokeWidth={2}
    />
  );
}

const ART: Record<string, React.ReactNode> = {
  saas: (
    <>
      <Ground w={40} />
      {/* back window */}
      <rect x="30" y="14" width="66" height="46" rx="7" fill={SKY} {...line} />
      {/* main window */}
      <rect x="18" y="24" width="72" height="56" rx="7" fill={WHITE} {...line} />
      <path d="M18 31 a7 7 0 0 1 7 -7 h58 a7 7 0 0 1 7 7 v5 h-72 Z" fill={SIGNAL} {...line} />
      <circle cx="26" cy="30" r="1.8" fill={INK} />
      <circle cx="32" cy="30" r="1.8" fill={INK} />
      {/* chart */}
      <rect x="28" y="58" width="8" height="14" rx="2" fill={STOCK} {...line} strokeWidth={2} />
      <rect x="40" y="50" width="8" height="22" rx="2" fill={SUN} {...line} strokeWidth={2} />
      <rect x="52" y="44" width="8" height="28" rx="2" fill={SIGNAL} {...line} strokeWidth={2} />
      <path d="M68 46 h14 M68 53 h10 M68 60 h12" {...line} strokeWidth={2} />
      {/* cursor */}
      <path d="M84 62 L84 82 L89 77 L93 85 L97 83 L93 75 L100 75 Z" fill={WHITE} {...line} strokeWidth={2} />
    </>
  ),
  "mobile-app": (
    <>
      <Ground w={30} />
      <g transform="rotate(-10 60 50)">
        <rect x="38" y="8" width="44" height="78" rx="10" fill={INK} {...line} />
        <rect x="42" y="14" width="36" height="64" rx="6" fill={PAPER} />
        <rect x="47" y="22" width="11" height="11" rx="3.5" fill={SIGNAL} />
        <rect x="62" y="22" width="11" height="11" rx="3.5" fill={MINT} />
        <rect x="47" y="37" width="11" height="11" rx="3.5" fill={SUN} />
        <rect x="62" y="37" width="11" height="11" rx="3.5" fill={SKY} />
        <rect x="47" y="56" width="26" height="14" rx="4" fill={WHITE} stroke={INK} strokeWidth={1.6} />
        <rect x="54" y="9" width="12" height="3" rx="1.5" fill={PAPER} />
      </g>
      {/* notification bubble */}
      <rect x="72" y="14" width="34" height="18" rx="9" fill={WHITE} {...line} />
      <circle cx="81" cy="23" r="3" fill={SIGNAL} />
      <path d="M88 23 h11" {...line} strokeWidth={2} />
      <Sparkle x={24} y={30} s={0.9} />
    </>
  ),
  "physical-product": (
    <>
      <Ground w={38} />
      {/* bottle peeking out */}
      <path d="M54 12 h12 v8 q8 4 8 14 v18 h-28 v-18 q0 -10 8 -14 Z" fill={MINT} {...line} />
      <rect x="53" y="7" width="14" height="7" rx="2" fill={SIGNAL} {...line} strokeWidth={2} />
      <rect x="50" y="32" width="20" height="10" rx="2" fill={WHITE} {...line} strokeWidth={2} />
      {/* box */}
      <path d="M26 46 L60 54 L94 46 L94 78 L60 86 L26 78 Z" fill={STOCK} {...line} />
      <path d="M60 54 L60 86" {...line} />
      <path d="M26 46 L14 34 L50 40 L60 54 Z" fill="#E2D6C0" {...line} />
      <path d="M94 46 L106 34 L70 40 L60 54 Z" fill="#E2D6C0" {...line} />
      <path d="M74 66 l10 -2.5" stroke={SIGNAL} strokeWidth={4} strokeLinecap="round" />
      <Sparkle x={98} y={18} s={0.9} />
    </>
  ),
  ecommerce: (
    <>
      <Ground w={34} />
      {/* bag */}
      <path d="M44 34 q0 -18 16 -18 q16 0 16 18" fill="none" {...line} strokeWidth={3} />
      <path d="M28 32 h64 l-6 52 h-52 Z" fill={SIGNAL} {...line} />
      <path d="M44 34 v6 M76 34 v6" {...line} strokeWidth={3} />
      <path d="M48 52 q12 10 24 0" fill="none" stroke={WHITE} strokeWidth={3} strokeLinecap="round" />
      {/* price tag */}
      <g transform="rotate(18 92 58)">
        <path d="M82 46 h20 v24 h-20 l-8 -12 Z" fill={SUN} {...line} />
        <circle cx="81" cy="58" r="2.2" fill={WHITE} {...line} strokeWidth={1.6} />
        <path d="M88 54 h9 M88 61 h6" {...line} strokeWidth={2} />
      </g>
      <Sparkle x={20} y={20} s={0.8} color={MINT} />
    </>
  ),
  service: (
    <>
      <Ground w={38} />
      {/* speech bubble */}
      <path d="M62 6 h40 a8 8 0 0 1 8 8 v14 a8 8 0 0 1 -8 8 h-24 l-8 7 v-7 h-8 a8 8 0 0 1 -8 -8 v-14 a8 8 0 0 1 8 -8 Z" fill={WHITE} {...line} />
      <path d="M72 21 l6 6 l12 -12" fill="none" stroke={MINT} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
      {/* briefcase */}
      <path d="M44 40 v-6 a5 5 0 0 1 5 -5 h14 a5 5 0 0 1 5 5 v6" fill="none" {...line} strokeWidth={3} />
      <rect x="20" y="40" width="72" height="44" rx="8" fill={INK} {...line} />
      <path d="M20 56 h72" stroke={PAPER} strokeWidth={2} opacity="0.5" />
      <rect x="49" y="51" width="14" height="10" rx="2.5" fill={SIGNAL} {...line} strokeWidth={2} />
    </>
  ),
  "personal-brand": (
    <>
      <Ground w={32} />
      <rect x="28" y="10" width="64" height="76" rx="10" fill={WHITE} {...line} transform="rotate(-5 60 48)" />
      <g transform="rotate(-5 60 48)">
        <circle cx="60" cy="38" r="18" fill={SUN} {...line} />
        <circle cx="60" cy="34" r="7" fill={PAPER} {...line} strokeWidth={2} />
        <path d="M48 52 q12 -14 24 0" fill={SIGNAL} {...line} strokeWidth={2} />
        <path d="M42 66 h36 M46 74 h28" {...line} strokeWidth={2.5} />
      </g>
      {/* star badge */}
      <path d="M92 14 l4.5 9 l10 1.5 l-7.2 7 l1.7 10 l-9 -4.7 l-9 4.7 l1.7 -10 l-7.2 -7 l10 -1.5 Z" fill={SIGNAL} {...line} strokeWidth={2} />
      <Sparkle x={20} y={70} s={0.7} color={SKY} />
    </>
  ),
  event: (
    <>
      <Ground w={38} />
      {/* confetti */}
      <rect x="18" y="12" width="6" height="10" rx="1.5" fill={SKY} transform="rotate(-25 21 17)" />
      <rect x="98" y="10" width="6" height="10" rx="1.5" fill={MINT} transform="rotate(30 101 15)" />
      <circle cx="88" cy="26" r="3" fill={PINK} />
      <circle cx="30" cy="30" r="2.5" fill={SIGNAL} />
      <path d="M44 10 q4 4 0 8 q-4 4 0 8" fill="none" stroke={SUN} strokeWidth={3} strokeLinecap="round" />
      {/* ticket */}
      <g transform="rotate(-8 60 58)">
        <path d="M18 40 h84 v10 a8 8 0 0 0 0 16 v10 h-84 v-10 a8 8 0 0 0 0 -16 Z" fill={SIGNAL} {...line} />
        <path d="M76 42 v32" stroke={INK} strokeWidth={2} strokeDasharray="3 4" />
        <path d="M30 52 h32 M30 60 h22" stroke={WHITE} strokeWidth={3} strokeLinecap="round" />
        <circle cx="89" cy="58" r="6" fill={SUN} {...line} strokeWidth={2} />
      </g>
    </>
  ),
  "food-beverage": (
    <>
      <Ground w={36} />
      {/* steam */}
      <path d="M44 22 q-5 -6 0 -12 M54 20 q-5 -6 0 -12" fill="none" stroke={STOCK} strokeWidth={3} strokeLinecap="round" />
      {/* cup */}
      <path d="M72 44 q14 0 14 12 q0 12 -14 12" fill="none" {...line} strokeWidth={4} />
      <path d="M26 30 h50 l-5 46 a8 8 0 0 1 -8 7 h-24 a8 8 0 0 1 -8 -7 Z" fill={WHITE} {...line} />
      <path d="M28 44 h46 l-1.5 14 h-43 Z" fill={SIGNAL} />
      <path d="M26 30 h50" {...line} />
      {/* donut */}
      <circle cx="94" cy="76" r="13" fill={SUN} {...line} />
      <path d="M83 72 q5 -9 13 -7 q8 2 9 9" fill={PINK} {...line} strokeWidth={2} />
      <circle cx="94" cy="76" r="4" fill={PAPER} {...line} strokeWidth={2} />
      <path d="M88 68 l2 1 M98 66 l1 2 M103 72 l2 -1" stroke={WHITE} strokeWidth={1.8} strokeLinecap="round" />
    </>
  ),
  nonprofit: (
    <>
      <Ground w={36} />
      {/* leaves */}
      <path d="M60 30 q-2 -16 -16 -20 q-2 16 16 20" fill={MINT} {...line} strokeWidth={2} />
      <path d="M60 30 q4 -14 18 -14 q-2 14 -18 14" fill={MINT} {...line} strokeWidth={2} />
      <path d="M60 30 v10" {...line} />
      {/* heart */}
      <path d="M60 78 q-30 -18 -30 -34 q0 -12 12 -12 q12 0 18 10 q6 -10 18 -10 q12 0 12 12 q0 16 -30 34 Z" fill={SIGNAL} {...line} />
      <path d="M42 44 q0 -5 5 -6" fill="none" stroke={WHITE} strokeWidth={3} strokeLinecap="round" />
      {/* hands */}
      <path d="M14 76 q10 -10 26 -6 l10 6 q4 3 0 6 l-12 0" fill={PAPER} {...line} />
      <path d="M106 76 q-10 -10 -26 -6 l-10 6 q-4 3 0 6 l12 0" fill={PAPER} {...line} />
      <Sparkle x={96} y={22} s={0.8} />
    </>
  ),
};

export function ProductTypeArt({ id, className = "" }: { id: string; className?: string }) {
  return (
    <svg viewBox="0 0 120 96" className={className} aria-hidden>
      {ART[id] ?? ART["physical-product"]}
    </svg>
  );
}
