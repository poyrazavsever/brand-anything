import type { ReferenceCard } from "@brand-anything/core";
import type { BrandLook } from "./previews";

/*
 * Previews for the larger reference library (Phase 5): original, code-drawn
 * scenes in the same spirit as previews.tsx. Each returns null for ids it
 * doesn't know, so the caller can fall back.
 */

const frame = "relative aspect-[4/3] w-full overflow-hidden rounded-2xl";

/** A 160 × 120 scene on the card's first colour. */
function Scene({ bg, children, className = "" }: { bg: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`${frame} ${className}`} style={{ background: bg }}>
      <svg viewBox="0 0 160 120" className="absolute inset-0 h-full w-full" aria-hidden>
        {children}
      </svg>
    </div>
  );
}

const T = (p: React.SVGProps<SVGTextElement> & { children: React.ReactNode }) => <text fontFamily="var(--font-display)" fontWeight={800} {...p} />;

/* ── Style universes ─────────────────────────────────────────────────── */

export function MoreStylePreview({ card }: { card: ReferenceCard }): React.ReactNode {
  const [a, b = "#111", c = b, d = c, e = d] = card.swatch;
  switch (card.id) {
    case "su-japandi":
      return (
        <Scene bg={a}>
          <rect x="18" y="70" width="124" height="6" rx="3" fill={c} />
          <rect x="34" y="76" width="5" height="26" fill={c} />
          <rect x="121" y="76" width="5" height="26" fill={c} />
          <path d="M56 70 q-2 -26 14 -30 q16 4 14 30 Z" fill={d} opacity=".85" />
          <path d="M70 40 v-18 M70 30 q8 -6 12 -14 M70 34 q-8 -4 -12 -12" stroke={b} strokeWidth="1.6" fill="none" strokeLinecap="round" />
          <circle cx="112" cy="58" r="10" fill="none" stroke={b} strokeWidth="1.6" />
        </Scene>
      );
    case "su-memphis":
      return (
        <Scene bg={a}>
          <path d="M10 30 l10 -10 l10 10 l10 -10 l10 10 l10 -10" stroke={b} strokeWidth="3.5" fill="none" />
          <circle cx="118" cy="34" r="20" fill={c} />
          <rect x="22" y="62" width="44" height="44" fill={d} transform="rotate(-12 44 84)" />
          <path d="M96 100 l22 -36 l22 36 Z" fill={e} stroke={b} strokeWidth="3" />
          {[0, 1, 2, 3, 4].map((i) => (
            <circle key={i} cx={78 + i * 7} cy={70} r="1.8" fill={b} />
          ))}
          <path d="M60 24 q8 -8 16 0 t16 0" stroke={c} strokeWidth="3" fill="none" />
        </Scene>
      );
    case "su-bauhaus":
      return (
        <Scene bg={a}>
          <rect x="0" y="0" width="64" height="120" fill={c} />
          <circle cx="104" cy="40" r="26" fill={e} />
          <path d="M72 112 l34 -46 l34 46 Z" fill={d} />
          <rect x="18" y="20" width="28" height="28" fill={a} />
          <rect x="14" y="78" width="38" height="6" fill={b} />
          <rect x="14" y="90" width="26" height="6" fill={b} />
        </Scene>
      );
    case "su-art-deco":
      return (
        <Scene bg={a}>
          <g stroke={c} strokeWidth="1.2" fill="none">
            {[0, 1, 2, 3, 4].map((i) => (
              <path key={i} d={`M80 ${96 - i * 2} m${-50 + i * 8} 0 a${50 - i * 8} ${50 - i * 8} 0 0 1 ${100 - i * 16} 0`} />
            ))}
            {[-60, -30, 0, 30, 60].map((r) => (
              <path key={r} d="M80 96 L80 52" transform={`rotate(${r} 80 96)`} />
            ))}
            <rect x="12" y="12" width="136" height="96" />
          </g>
          <T x="80" y="112" textAnchor="middle" fontSize="7" fill={b} letterSpacing="4" fontWeight={500}>
            GRAND
          </T>
        </Scene>
      );
    case "su-scandi":
      return (
        <Scene bg={a}>
          <circle cx="50" cy="52" r="26" fill={c} />
          <rect x="84" y="28" width="50" height="50" rx="16" fill={d} />
          <rect x="22" y="92" width="60" height="5" rx="2.5" fill={b} />
          <rect x="22" y="101" width="40" height="5" rx="2.5" fill={b} opacity=".35" />
        </Scene>
      );
    case "su-vaporwave":
      return (
        <div className={frame} style={{ background: `linear-gradient(180deg, ${a} 0%, ${d} 55%, ${b} 100%)` }}>
          <span className="absolute left-1/2 top-[16%] h-[46%] aspect-square -translate-x-1/2 rounded-full" style={{ background: `linear-gradient(180deg, ${b}, ${c})`, maskImage: "repeating-linear-gradient(180deg, #000 0 7px, transparent 7px 10px)" }} />
          <div className="absolute inset-x-0 bottom-0 h-[42%]" style={{ backgroundImage: `linear-gradient(${c} 1px, transparent 1px), linear-gradient(90deg, ${c} 1px, transparent 1px)`, backgroundSize: "16px 10px", transform: "perspective(110px) rotateX(58deg)", transformOrigin: "bottom" }} />
        </div>
      );
    case "su-cyberpunk":
      return (
        <Scene bg={a}>
          {[14, 34, 52, 74, 96, 120, 140].map((x, i) => (
            <rect key={x} x={x} y={40 + ((i * 17) % 30)} width="16" height="80" fill={b} opacity={0.08 + (i % 3) * 0.05} />
          ))}
          <T x="16" y="54" fontSize="24" fill={c} style={{ filter: `drop-shadow(0 0 4px ${c})` }}>
            NEO
          </T>
          <T x="18" y="56" fontSize="24" fill="none" stroke={d} strokeWidth=".8">
            NEO
          </T>
          <rect x="16" y="64" width="70" height="3" fill={d} />
          <rect x="40" y="72" width="34" height="2" fill={b} />
          <circle cx="126" cy="30" r="10" fill="none" stroke={d} strokeWidth="2" style={{ filter: `drop-shadow(0 0 3px ${d})` }} />
        </Scene>
      );
    case "su-botanical":
      return (
        <Scene bg={a}>
          {[
            [40, 90, -30],
            [62, 96, 10],
            [96, 92, 35],
            [120, 98, -10],
          ].map(([x, y, r], i) => (
            <g key={i} transform={`rotate(${r} ${x} ${y})`}>
              <path d={`M${x} ${y} q-14 -30 0 -60 q14 30 0 60 Z`} fill={i % 2 ? c : b} opacity=".9" />
              <path d={`M${x} ${y} v-56`} stroke={a} strokeWidth="1" />
            </g>
          ))}
          <circle cx="132" cy="28" r="9" fill={d} />
        </Scene>
      );
    case "su-kawaii":
      return (
        <Scene bg={a}>
          <circle cx="58" cy="64" r="32" fill={c} />
          <circle cx="47" cy="60" r="3.5" fill={b} />
          <circle cx="69" cy="60" r="3.5" fill={b} />
          <path d="M53 70 q5 5 10 0" stroke={b} strokeWidth="2" fill="none" strokeLinecap="round" />
          <ellipse cx="40" cy="70" rx="5" ry="3" fill="#fff" opacity=".7" />
          <ellipse cx="76" cy="70" rx="5" ry="3" fill="#fff" opacity=".7" />
          <circle cx="118" cy="44" r="16" fill={d} />
          <path d="M108 88 l6 -12 l6 12 l12 2 l-9 8 l3 12 l-12 -6 l-12 6 l3 -12 l-9 -8 Z" fill={c} opacity=".7" />
        </Scene>
      );
    case "su-sport":
      return (
        <Scene bg={a}>
          {[0, 1, 2, 3].map((i) => (
            <rect key={i} x={-10 + i * 6} y={28 + i * 14} width={70 - i * 10} height="4" fill={c} transform="skewX(-20)" />
          ))}
          <T x="44" y="74" fontSize="34" fill={b} fontStyle="italic" transform="skewX(-12)">
            GO
          </T>
          <path d="M110 96 l20 -60 l14 0 l-20 60 Z" fill={d} />
        </Scene>
      );
    case "su-eco":
      return (
        <Scene bg={a}>
          <rect x="16" y="16" width="128" height="88" rx="4" fill="none" stroke={b} strokeWidth="1" strokeDasharray="3 3" opacity=".4" />
          <path d="M80 92 c-30 -10 -30 -50 0 -64 c30 14 30 54 0 64 Z" fill={c} />
          <path d="M80 92 v-60" stroke={a} strokeWidth="2" />
          <path d="M60 104 h40" stroke={d} strokeWidth="4" strokeLinecap="round" />
        </Scene>
      );
    case "su-kids-edu":
      return (
        <Scene bg={a}>
          {[
            [24, 64, c, "A"],
            [60, 64, d, "B"],
            [96, 64, e, "C"],
            [42, 28, d, "1"],
            [78, 28, c, "2"],
          ].map(([x, y, col, ch]) => (
            <g key={String(ch)}>
              <rect x={x as number} y={y as number} width="34" height="34" rx="6" fill={col as string} />
              <T x={(x as number) + 17} y={(y as number) + 25} textAnchor="middle" fontSize="20" fill={a}>
                {ch}
              </T>
            </g>
          ))}
        </Scene>
      );
    case "su-medical":
      return (
        <Scene bg={a}>
          <rect x="20" y="22" width="56" height="56" rx="16" fill={d} />
          <path d="M48 34 v32 M32 50 h32" stroke={c} strokeWidth="9" strokeLinecap="round" />
          <rect x="88" y="30" width="52" height="6" rx="3" fill={b} />
          <rect x="88" y="42" width="36" height="5" rx="2.5" fill={b} opacity=".3" />
          <path d="M20 100 h30 l6 -12 l8 22 l6 -10 h70" stroke={c} strokeWidth="2.5" fill="none" />
        </Scene>
      );
    case "su-fintech":
      return (
        <div className={frame} style={{ background: a }}>
          <div className="absolute inset-[12%] rounded-xl border p-[6%]" style={{ borderColor: `${b}22`, background: `${b}08` }}>
            <p className="text-[9px]" style={{ color: `${b}99` }}>Bakiye</p>
            <p className="text-[18px] font-bold" style={{ color: b }}>₺48.210</p>
            <svg viewBox="0 0 100 30" className="mt-1 w-full" preserveAspectRatio="none">
              <path d="M0 26 L18 20 L34 22 L52 12 L70 15 L100 4 V30 H0 Z" fill={`${c}33`} />
              <polyline points="0,26 18,20 34,22 52,12 70,15 100,4" fill="none" stroke={c} strokeWidth="2" />
            </svg>
            <span className="absolute right-[8%] top-[10%] rounded-full px-2 py-0.5 text-[8px] font-bold" style={{ background: d, color: a }}>
              +4,2%
            </span>
          </div>
        </div>
      );
    case "su-craft-beer":
      return (
        <Scene bg={a}>
          <circle cx="80" cy="58" r="40" fill="none" stroke={b} strokeWidth="2.5" />
          <circle cx="80" cy="58" r="33" fill="none" stroke={b} strokeWidth="1" strokeDasharray="2 2" />
          <path d="M56 58 h48" stroke={c} strokeWidth="14" />
          <T x="80" y="62" textAnchor="middle" fontSize="9" fill={a} letterSpacing="2">
            ATÖLYE
          </T>
          <T x="80" y="40" textAnchor="middle" fontSize="7" fill={b} fontWeight={600} letterSpacing="1.5">
            EL YAPIMI
          </T>
          <T x="80" y="82" textAnchor="middle" fontSize="7" fill={d} fontWeight={600}>
            ★ 1987 ★
          </T>
        </Scene>
      );
    case "su-gradient-mesh":
      return (
        <div className={frame} style={{ background: `radial-gradient(60% 70% at 20% 25%, ${c}, transparent 70%), radial-gradient(55% 60% at 85% 30%, ${d}, transparent 70%), radial-gradient(70% 70% at 55% 100%, ${e}, transparent 70%), ${a}` }}>
          <p className="absolute left-[8%] top-[60%] text-[18px] font-extrabold" style={{ color: b }}>
            Akış.
          </p>
          <span className="absolute bottom-[12%] left-[8%] h-1.5 w-[30%] rounded-full" style={{ background: `${b}55` }} />
        </div>
      );
    case "su-mono-line":
      return (
        <Scene bg={a}>
          <g stroke={b} strokeWidth="1.1" fill="none" strokeLinecap="round">
            <path d="M28 96 c0 -30 20 -50 44 -50 s44 20 44 50" />
            <circle cx="72" cy="34" r="10" />
            <path d="M120 96 v-40 l14 -10 v50" />
            <path d="M14 96 h132" />
          </g>
          <circle cx="132" cy="22" r="5" fill={c} />
        </Scene>
      );
    case "su-pixel":
      return (
        <div className={frame} style={{ background: a, imageRendering: "pixelated" }}>
          <svg viewBox="0 0 40 30" className="absolute inset-0 h-full w-full" shapeRendering="crispEdges" aria-hidden>
            {["..XXX...", ".XXXXX..", "XX.X.XX.", "XXXXXXX.", ".X.X.X..", "X.....X."].flatMap((row, y) =>
              [...row].map((ch, x) => (ch === "X" ? <rect key={`${x}-${y}`} x={6 + x * 2} y={7 + y * 2} width="2" height="2" fill={c} /> : null)),
            )}
            <rect x="0" y="26" width="40" height="4" fill={d} />
            {[24, 28, 32].map((x) => (
              <rect key={x} x={x} y="12" width="2" height="2" fill={b} />
            ))}
            <rect x="22" y="18" width="14" height="3" fill={b} opacity=".5" />
          </svg>
        </div>
      );
    case "su-mediterranean":
      return (
        <Scene bg={a}>
          <circle cx="122" cy="30" r="14" fill={d} />
          <path d="M14 104 V58 a22 22 0 0 1 44 0 V104 Z" fill={c} />
          <path d="M26 104 V64 a10 10 0 0 1 20 0 V104" fill={a} />
          {[0, 1, 2].map((r) =>
            [0, 1, 2, 3].map((i) => <rect key={`${r}${i}`} x={72 + i * 16} y={60 + r * 16} width="14" height="14" fill="none" stroke={c} strokeWidth="1.5" />),
          )}
          {[0, 1, 2].map((r) => [0, 1, 2, 3].map((i) => <circle key={`d${r}${i}`} cx={79 + i * 16} cy={67 + r * 16} r="3" fill={c} />))}
        </Scene>
      );
    case "su-anatolian":
      return (
        <Scene bg={a}>
          {[0, 1, 2].map((i) => (
            <g key={i} transform={`translate(${30 + i * 50} 60)`}>
              <path d="M0 -30 L22 0 L0 30 L-22 0 Z" fill={i % 2 ? d : c} />
              <path d="M0 -16 L11 0 L0 16 L-11 0 Z" fill={e} />
              <path d="M0 -6 L4 0 L0 6 L-4 0 Z" fill={b} />
            </g>
          ))}
          <path d="M0 14 h160 M0 106 h160" stroke={b} strokeWidth="4" strokeDasharray="6 4" />
        </Scene>
      );
    case "su-industrial":
      return (
        <Scene bg={a}>
          <rect x="0" y="0" width="160" height="120" fill={d} opacity=".15" />
          <rect x="16" y="20" width="80" height="60" fill="none" stroke={b} strokeWidth="2" />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => (
            <path key={i} d={`M${100 + i * 10} 120 l20 -20`} stroke={c} strokeWidth="6" />
          ))}
          <path d="M100 100 h60" stroke={b} strokeWidth="1" />
          <T x="22" y="42" fontSize="12" fill={b} fontFamily="ui-monospace, monospace">
            NO. 07
          </T>
          <circle cx="30" cy="66" r="4" fill={b} />
          <circle cx="82" cy="66" r="4" fill={b} />
        </Scene>
      );
    case "su-holographic":
      return (
        <div className={frame} style={{ background: a }}>
          <span className="absolute inset-[16%] rounded-2xl" style={{ background: `conic-gradient(from 210deg, ${c}, ${d}, ${e}, ${c})`, boxShadow: `inset 0 1px 0 #fff, 0 12px 26px ${b}22` }} />
          <span className="absolute inset-[16%] rounded-2xl" style={{ background: "linear-gradient(125deg, #fff8 0 30%, transparent 45%)" }} />
        </div>
      );
    case "su-newspaper":
      return (
        <div className={frame} style={{ background: a, color: b }}>
          <p className="absolute inset-x-[6%] top-[6%] border-b-2 pb-1 text-center font-serif text-[15px] font-black" style={{ borderColor: b }}>
            Günün Gazetesi
          </p>
          <p className="absolute left-[6%] top-[30%] w-[54%] font-serif text-[13px] font-bold leading-tight">Yeni marka şehirde</p>
          <div className="absolute bottom-[8%] left-[6%] grid w-[54%] grid-cols-2 gap-1.5">
            {[0, 1].map((i) => (
              <div key={i} className="space-y-1">
                {[100, 90, 95, 70].map((w, j) => (
                  <span key={j} className="block h-[3px]" style={{ width: `${w}%`, background: `${b}55` }} />
                ))}
              </div>
            ))}
          </div>
          <span className="absolute bottom-[8%] right-[6%] top-[30%] w-[32%]" style={{ background: c, opacity: 0.6 }} />
        </div>
      );
    case "su-sticker-bomb":
      return (
        <Scene bg={a}>
          {[
            [40, 40, -12, c, "WOW"],
            [104, 36, 10, d, "★"],
            [62, 84, 6, e, "HEY!"],
            [122, 88, -8, c, "♥"],
          ].map(([x, y, r, col, txt], i) => (
            <g key={i} transform={`rotate(${r} ${x} ${y})`}>
              <rect x={(x as number) - 26} y={(y as number) - 16} width="52" height="32" rx="12" fill={col as string} stroke={b} strokeWidth="3" />
              <T x={x as number} y={(y as number) + 6} textAnchor="middle" fontSize="15" fill={b}>
                {txt}
              </T>
            </g>
          ))}
        </Scene>
      );
    default:
      return null;
  }
}

/* ── Logo types ──────────────────────────────────────────────────────── */

export function MoreLogoTypePreview({ card, brand }: { card: ReferenceCard; brand: BrandLook }): React.ReactNode {
  const { name, initials, bg, fg, primary, accent, font } = brand;
  const display: React.CSSProperties = { fontFamily: font, fontWeight: 800 };
  const words = name.split(/\s+/);
  switch (card.id) {
    case "lt-stacked": {
      const half = Math.ceil(words.length / 2);
      const lines = words.length > 1 ? [words.slice(0, half).join(" "), words.slice(half).join(" ")] : [name.slice(0, Math.ceil(name.length / 2)), name.slice(Math.ceil(name.length / 2))];
      return (
        <div className={`${frame} grid place-items-center`} style={{ background: bg }}>
          <p className="text-center text-[28px] uppercase leading-[0.86] tracking-tight" style={{ ...display, color: fg }}>
            {lines[0]}
            <br />
            <span style={{ color: primary }}>{lines[1]}</span>
          </p>
        </div>
      );
    }
    case "lt-letter-shape":
      return (
        <div className={`${frame} grid place-items-center`} style={{ background: bg }}>
          <span className="grid h-[60%] aspect-square place-items-center rounded-full text-[42px] leading-none" style={{ ...display, background: primary, color: bg, boxShadow: `0 0 0 5px ${bg}, 0 0 0 8px ${fg}` }}>
            {initials[0]}
          </span>
        </div>
      );
    case "lt-stencil":
      return (
        <div className={`${frame} grid place-items-center px-4`} style={{ background: bg }}>
          <p
            className="text-center text-[30px] uppercase leading-none"
            style={{ ...display, fontWeight: 900, color: fg, maskImage: "repeating-linear-gradient(90deg, #000 0 15px, transparent 15px 17px)", WebkitMaskImage: "repeating-linear-gradient(90deg, #000 0 15px, transparent 15px 17px)" }}
          >
            {name}
          </p>
        </div>
      );
    case "lt-hand-drawn":
      return (
        <div className={frame} style={{ background: bg }}>
          <svg viewBox="0 0 100 100" className="absolute left-1/2 top-[8%] h-[62%] -translate-x-1/2">
            <path d="M50 16 C 74 18, 86 40, 80 62 C 74 84, 40 90, 24 72 C 10 54, 22 22, 50 16 Z" fill="none" stroke={fg} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M38 54 c6 9 18 9 24 0" stroke={primary} strokeWidth="5" fill="none" strokeLinecap="round" />
            <circle cx="40" cy="40" r="3.5" fill={fg} />
            <circle cx="60" cy="40" r="3.5" fill={fg} />
          </svg>
          <p className="absolute inset-x-0 bottom-[10%] truncate px-4 text-center text-[11px] font-semibold" style={{ ...display, color: fg }}>
            {name}
          </p>
        </div>
      );
    case "lt-gradient-mark":
      return (
        <div className={`${frame} grid place-items-center`} style={{ background: bg }}>
          <span className="h-[54%] aspect-square rotate-45 rounded-[28%]" style={{ background: `linear-gradient(135deg, ${primary}, ${accent})`, boxShadow: `0 12px 26px ${primary}44` }} />
        </div>
      );
    case "lt-dynamic":
      return (
        <div className={`${frame} grid place-items-center`} style={{ background: bg }}>
          <div className="grid grid-cols-3 gap-2">
            {[0, 1, 2].map((i) => (
              <svg key={i} viewBox="0 0 40 40" className="h-12 w-12">
                <rect width="40" height="40" rx="10" fill={i === 1 ? primary : fg} />
                {i === 0 && <circle cx="20" cy="20" r="9" fill={bg} />}
                {i === 1 && <path d="M10 30 L20 10 L30 30 Z" fill={bg} />}
                {i === 2 && <rect x="11" y="11" width="18" height="18" rx="3" fill={accent} />}
              </svg>
            ))}
          </div>
        </div>
      );
    default:
      return null;
  }
}

/* ── Mascots: SVG art inside the shared 100 × 100 frame ──────────────── */

export function moreMascotArt(id: string, body: string, feat: string): React.ReactNode {
  const eyes = (y = 50, gap = 11, r = 4.5) => (
    <>
      <circle cx={50 - gap} cy={y} r={r} fill={feat} />
      <circle cx={50 + gap} cy={y} r={r} fill={feat} />
      <circle cx={50 - gap + 1.4} cy={y - 1.4} r={r / 2.6} fill="#fff" />
      <circle cx={50 + gap + 1.4} cy={y - 1.4} r={r / 2.6} fill="#fff" />
    </>
  );
  const smile = (y = 62) => <path d={`M43 ${y} q7 6 14 0`} stroke={feat} strokeWidth="2.5" fill="none" strokeLinecap="round" />;
  switch (id) {
    case "ms-food":
      return (
        <>
          <circle cx="50" cy="54" r="34" fill={body} />
          <path d="M18 50 q8 -26 32 -28 q24 2 32 28 q-6 8 -12 2 q-6 8 -12 0 q-8 8 -16 0 q-6 8 -12 0 q-6 6 -12 -2 Z" fill="#FF8FB1" />
          <circle cx="50" cy="62" r="9" fill="#fff" opacity=".9" />
          {[[34, 36, 20], [62, 32, -30], [72, 44, 60], [44, 30, 80]].map(([x, y, r], i) => (
            <rect key={i} x={x} y={y} width="6" height="2.4" rx="1.2" fill={i % 2 ? "#FFE14D" : "#5CE1E6"} transform={`rotate(${r} ${x} ${y})`} />
          ))}
          {eyes(46, 13, 4)}
          <path d="M44 74 q6 5 12 0" stroke={feat} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </>
      );
    case "ms-letter":
      return (
        <>
          <path d="M26 88 L46 14 h10 L76 88 h-14 l-4 -16 h-16 l-4 16 Z M45 60 h12 l-6 -24 Z" fill={body} />
          <path d="M26 70 l-12 -6 M76 70 l12 -6" stroke={body} strokeWidth="5" strokeLinecap="round" />
          <circle cx="46" cy="44" r="3.5" fill="#fff" />
          <circle cx="56" cy="44" r="3.5" fill="#fff" />
          <circle cx="46.5" cy="44.5" r="1.8" fill={feat} />
          <circle cx="56.5" cy="44.5" r="1.8" fill={feat} />
        </>
      );
    case "ms-geometric":
      return (
        <>
          <rect x="26" y="36" width="48" height="48" rx="6" fill={body} />
          <path d="M30 36 L50 10 L70 36 Z" fill={body} opacity=".7" />
          <circle cx="26" cy="64" r="8" fill={body} opacity=".7" />
          <circle cx="74" cy="64" r="8" fill={body} opacity=".7" />
          {eyes(56, 10, 4)}
          {smile(68)}
        </>
      );
    case "ms-space":
      return (
        <>
          <circle cx="50" cy="50" r="30" fill={body} />
          <ellipse cx="50" cy="52" rx="50" ry="9" fill="none" stroke={body} strokeWidth="3" opacity=".7" transform="rotate(-14 50 52)" />
          {eyes(46)}
          {smile(58)}
          <circle cx="86" cy="16" r="2" fill={body} />
          <circle cx="14" cy="24" r="1.5" fill={body} />
        </>
      );
    case "ms-vehicle":
      return (
        <>
          <path d="M14 70 v-14 q0 -6 6 -8 l12 -4 l10 -16 h26 l12 18 q8 2 8 10 v14 Z" fill={body} />
          <circle cx="30" cy="74" r="9" fill={feat} />
          <circle cx="70" cy="74" r="9" fill={feat} />
          <circle cx="30" cy="74" r="3.5" fill="#fff" />
          <circle cx="70" cy="74" r="3.5" fill="#fff" />
          <rect x="46" y="32" width="18" height="12" rx="3" fill="#fff" opacity=".85" />
          <circle cx="52" cy="38" r="2.2" fill={feat} />
          <circle cx="60" cy="38" r="2.2" fill={feat} />
          <path d="M42 58 q8 5 16 0" stroke={feat} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </>
      );
    case "ms-plush":
      return (
        <>
          <circle cx="28" cy="26" r="11" fill={body} />
          <circle cx="72" cy="26" r="11" fill={body} />
          <ellipse cx="50" cy="56" rx="34" ry="32" fill={body} />
          <path d="M50 26 v60" stroke={feat} strokeWidth="1.2" strokeDasharray="3 3" opacity=".5" />
          <ellipse cx="50" cy="64" rx="12" ry="9" fill="#fff" opacity=".6" />
          {eyes(50, 13, 4)}
          <path d="M46 62 l4 3 l4 -3" stroke={feat} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </>
      );
    default:
      return null;
  }
}
