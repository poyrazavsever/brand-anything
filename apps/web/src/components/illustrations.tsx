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

/* ── Personality axes: one picture per end ───────────────────────────── */

const AXIS_ART: Record<string, React.ReactNode> = {
  // Sade: a quiet page, one dot.
  restrained: (
    <>
      <Ground w={30} />
      <rect x="30" y="12" width="60" height="72" rx="6" fill={WHITE} {...line} />
      <circle cx="60" cy="44" r="6" fill={SIGNAL} />
      <path d="M46 66 h28" stroke={STOCK} strokeWidth={2.5} strokeLinecap="round" />
    </>
  ),
  // Dışavurumcu: a loud burst.
  expressive: (
    <>
      <Ground w={36} />
      <path d="M60 6 L68 28 L90 18 L82 40 L106 46 L84 56 L96 78 L72 70 L62 92 L54 70 L30 80 L40 58 L14 50 L38 40 L26 18 L50 28 Z" fill={SUN} {...line} />
      <circle cx="60" cy="48" r="14" fill={SIGNAL} {...line} />
      <path d="M10 22 l8 -4 M104 84 l8 4 M108 20 l6 -6" stroke={INK} strokeWidth={3} strokeLinecap="round" />
      <path d="M12 76 q6 -8 12 0 q6 8 12 0" fill="none" stroke={PINK} strokeWidth={3.5} strokeLinecap="round" />
    </>
  ),
  // Geometrik: circle, square, triangle on a grid.
  geometric: (
    <>
      <Ground w={40} />
      <path d="M16 20 h88 M16 50 h88 M16 80 h88 M30 10 v76 M60 10 v76 M90 10 v76" stroke={STOCK} strokeWidth={1} />
      <circle cx="30" cy="50" r="16" fill={SIGNAL} {...line} />
      <rect x="46" y="34" width="28" height="28" fill={SUN} {...line} />
      <path d="M90 32 L108 66 L72 66 Z" fill={SKY} {...line} />
    </>
  ),
  // Organik: blobs, a leaf, a wave.
  organic: (
    <>
      <Ground w={38} />
      <path d="M22 58 C 16 34, 44 20, 58 34 S 70 70, 46 74 S 26 76, 22 58 Z" fill={MINT} {...line} />
      <path d="M70 70 q-2 -36 32 -46 q4 34 -32 46 Z" fill={SIGNAL} {...line} />
      <path d="M72 66 q12 -14 24 -34" fill="none" {...line} strokeWidth={2} />
      <path d="M14 86 q10 -8 20 0 t20 0 t20 0" fill="none" stroke={SKY} strokeWidth={3} strokeLinecap="round" />
    </>
  ),
  // Tanıdık: a little house with a lit window.
  familiar: (
    <>
      <Ground w={34} />
      <path d="M30 46 L60 20 L90 46" fill="none" {...line} strokeWidth={3} />
      <path d="M34 44 L60 22 L86 44 V82 H34 Z" fill={WHITE} {...line} />
      <path d="M26 48 L60 18 L94 48" fill="none" stroke={SIGNAL} strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" />
      <rect x="52" y="60" width="16" height="22" rx="2" fill={SUN} {...line} strokeWidth={2} />
      <rect x="40" y="52" width="10" height="10" rx="1.5" fill={SKY} {...line} strokeWidth={2} />
      <rect x="72" y="52" width="10" height="10" rx="1.5" fill={SKY} {...line} strokeWidth={2} />
      <path d="M76 26 v-10 h8 v18" fill={STOCK} {...line} strokeWidth={2} />
    </>
  ),
  // Deneysel: a flask, bubbles, a glitchy shape.
  experimental: (
    <>
      <Ground w={34} />
      <path d="M48 10 h24 M52 10 v24 L32 76 a6 6 0 0 0 6 8 h44 a6 6 0 0 0 6 -8 L68 34 V10" fill={WHITE} {...line} />
      <path d="M40 60 h40 l7 16 a6 6 0 0 1 -6 8 h-42 a6 6 0 0 1 -6 -8 Z" fill={MINT} />
      <path d="M52 10 v24 L32 76 a6 6 0 0 0 6 8 h44 a6 6 0 0 0 6 -8 L68 34 V10" fill="none" {...line} />
      <circle cx="52" cy="72" r="3.5" fill={WHITE} {...line} strokeWidth={1.6} />
      <circle cx="64" cy="66" r="2.5" fill={WHITE} {...line} strokeWidth={1.6} />
      <circle cx="80" cy="18" r="4" fill={PINK} {...line} strokeWidth={1.6} />
      <circle cx="90" cy="8" r="3" fill={SKY} {...line} strokeWidth={1.6} />
      <rect x="92" y="40" width="16" height="16" fill={SKY} opacity="0.8" transform="rotate(12 100 48)" />
      <rect x="95" y="37" width="16" height="16" fill="none" stroke={SIGNAL} strokeWidth={2.5} transform="rotate(12 103 45)" />
    </>
  ),
  // Ciddi: collar and tie.
  serious: (
    <>
      <Ground w={30} />
      <path d="M24 84 V40 q0 -12 14 -16 l22 -6 l22 6 q14 4 14 16 v44 Z" fill={INK} {...line} />
      <path d="M44 22 L60 40 L76 22 L60 16 Z" fill={WHITE} {...line} strokeWidth={2} />
      <path d="M54 38 h12 l-3 8 l6 30 l-9 8 l-9 -8 l6 -30 Z" fill={SIGNAL} {...line} strokeWidth={2} />
      <path d="M44 22 L36 34 L52 40 Z M76 22 L84 34 L68 40 Z" fill={WHITE} {...line} strokeWidth={2} />
    </>
  ),
  // Oyuncu: a bouncing ball and a grinning star.
  playful: (
    <>
      <Ground w={36} />
      <circle cx="40" cy="58" r="22" fill={SIGNAL} {...line} />
      <path d="M22 50 q18 10 36 0 M40 36 q-8 22 0 44" fill="none" stroke={WHITE} strokeWidth={3} strokeLinecap="round" />
      <path d="M86 14 l5 11 l12 1.5 l-9 8 l2.5 12 l-10.5 -6 l-10.5 6 l2.5 -12 l-9 -8 l12 -1.5 Z" fill={SUN} {...line} strokeWidth={2} transform="rotate(12 86 30)" />
      <circle cx="82" cy="30" r="1.6" fill={INK} /><circle cx="90" cy="31" r="1.6" fill={INK} />
      <path d="M81 35 q5 4 10 0" fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
      <path d="M70 64 q6 -6 12 0 M84 76 q6 -6 12 0" fill="none" stroke={MINT} strokeWidth={3} strokeLinecap="round" />
      <circle cx="104" cy="58" r="3" fill={PINK} />
    </>
  ),
  // Lüks: a cut gem.
  luxury: (
    <>
      <Ground w={30} />
      <path d="M36 30 h48 l16 18 l-40 38 l-40 -38 Z" fill={SKY} {...line} />
      <path d="M20 48 h80 M36 30 l10 18 l14 -18 l14 18 l10 -18 M46 48 l14 38 l14 -38" fill="none" {...line} strokeWidth={2} />
      <path d="M46 48 l14 38 l14 -38 Z" fill={WHITE} opacity="0.6" />
      <Sparkle x={100} y={20} s={1} />
      <Sparkle x={18} y={24} s={0.7} />
    </>
  ),
  // Erişilebilir: three people side by side.
  accessible: (
    <>
      <Ground w={40} />
      {[
        { x: 32, c: SUN, s: 0.9 },
        { x: 88, c: MINT, s: 0.9 },
        { x: 60, c: SIGNAL, s: 1.05 },
      ].map((p) => (
        <g key={p.x} transform={`translate(${p.x} 0) scale(${p.s}) translate(${-p.x} 0)`}>
          <path d={`M${p.x - 18} 86 v-14 a18 18 0 0 1 36 0 v14 Z`} fill={p.c} {...line} />
          <circle cx={p.x} cy="40" r="12" fill={PAPER} {...line} />
          <path d={`M${p.x - 5} 43 q5 4 10 0`} fill="none" stroke={INK} strokeWidth={1.8} strokeLinecap="round" />
        </g>
      ))}
      <path d="M60 14 q-6 -6 -10 -1 q-3 5 10 12 q13 -7 10 -12 q-4 -5 -10 1 Z" fill={PINK} {...line} strokeWidth={1.8} />
    </>
  ),
};

/** Picture for one end of a personality axis, keyed by its tag (e.g. "playful"). */
export function AxisArt({ pole, className = "" }: { pole: string; className?: string }) {
  return (
    <svg viewBox="0 0 120 96" className={className} aria-hidden>
      {AXIS_ART[pole]}
    </svg>
  );
}
