import type { BrandSpec, ReferenceCard } from "@brand-anything/core";
import IMAGES from "@/lib/reference-images.json";
import { MoreLogoTypePreview, MoreStylePreview, moreMascotArt } from "./previews-more";

/** Generated preview images (`pnpm ba refs`), by card id. Cards without one are drawn in code. */
const REFERENCE_IMAGES: Record<string, string> = IMAGES;
/** These cards are drawn with the user's own name, palette and font; a generic picture would hide that. */
const PERSONAL = new Set<ReferenceCard["category"]>(["logo-type", "app-icon"]);

/*
 * Original, code-drawn previews for reference cards: no third-party imagery.
 * Each category gets its own illustration; logo types and app icons are
 * drawn with the user's own name, palette and display font.
 */

export interface BrandLook {
  name: string;
  initials: string;
  bg: string;
  fg: string;
  primary: string;
  accent: string;
  font: string;
}

export function brandLook(spec: BrandSpec): BrandLook {
  const role = (r: string, fallback: string) => spec.palette.colors.find((c) => c.role === r)?.hex ?? fallback;
  const name = spec.name.trim() || "Brand Anything";
  const initials =
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toLocaleUpperCase("tr"))
      .join("") || "B";
  return {
    name,
    initials,
    bg: role("background", "#F4F1EA"),
    fg: role("text", "#111111"),
    primary: role("primary", "#FF5B1F"),
    accent: role("accent", role("support", "#C9C3B6")),
    font: spec.typography.display ? `'${spec.typography.display.family}', var(--font-display)` : "var(--font-display)",
  };
}

const frame = "relative aspect-[4/3] w-full overflow-hidden rounded-2xl";

export function Preview({ card, brand }: { card: ReferenceCard; brand: BrandLook }) {
  const image = PERSONAL.has(card.category) ? undefined : REFERENCE_IMAGES[card.id];
  if (image)
    return (
      <div className={`${frame} bg-paper`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      </div>
    );
  switch (card.category) {
    case "style-universe":
      return <StylePreview card={card} />;
    case "logo-type":
      return <LogoTypePreview card={card} brand={brand} />;
    case "mascot":
      return <MascotPreview card={card} />;
    case "app-icon":
      return <AppIconPreview card={card} brand={brand} />;
    case "ui-style":
      return <UiPreview card={card} />;
  }
}

/* ── Style universes: a tiny moodboard per world ─────────────────────── */

function StylePreview({ card }: { card: ReferenceCard }) {
  const [a, b = "#111", c = b, d = c] = card.swatch;
  const bar = (w: string, h = 6, color = b, extra: React.CSSProperties = {}) => (
    <span className="block rounded-full" style={{ width: w, height: h, background: color, ...extra }} />
  );
  switch (card.id) {
    case "su-corporate-clean":
      return (
        <div className={frame} style={{ background: a }}>
          <div className="absolute inset-x-[8%] top-[10%] flex items-center justify-between">
            {bar("22%", 7)}
            <span className="flex gap-1.5">{bar("14px", 4, `${b}33`)}{bar("14px", 4, `${b}33`)}{bar("14px", 4, `${b}33`)}</span>
          </div>
          <div className="absolute left-[8%] top-[30%] w-[52%] space-y-2">{bar("70%", 10)}{bar("50%", 10)}{bar("38%", 5, `${b}55`)}</div>
          <span className="absolute bottom-[12%] left-[8%] rounded-md px-3 py-1.5 text-[10px] font-semibold text-white" style={{ background: c }}>Başla</span>
          <div className="absolute bottom-[12%] right-[8%] grid w-[34%] grid-cols-2 gap-1.5">
            {[0, 1, 2, 3].map((i) => <span key={i} className="aspect-square rounded-md border" style={{ borderColor: `${b}22`, background: i === 0 ? `${c}22` : "transparent" }} />)}
          </div>
        </div>
      );
    case "su-playful-mascot":
      return (
        <div className={frame} style={{ background: a }}>
          <span className="absolute -right-[6%] -top-[10%] h-[70%] w-[50%] rounded-full" style={{ background: d }} />
          <span className="absolute bottom-[10%] left-[8%] grid h-[52%] aspect-square place-items-center rounded-[40%] text-xl font-black" style={{ background: c, color: a, transform: "rotate(-8deg)" }}>◕‿◕</span>
          <span className="absolute right-[10%] bottom-[16%] rotate-6 rounded-full border-2 px-3 py-1 text-[10px] font-bold" style={{ borderColor: b, background: "#fff", color: b }}>merhaba!</span>
          <span className="absolute left-[50%] top-[18%] text-lg" style={{ color: b }}>✦</span>
        </div>
      );
    case "su-liquid-glass":
      return (
        <div className={frame} style={{ background: a }}>
          <span className="absolute left-[8%] top-[6%] h-[60%] aspect-square rounded-full blur-xl" style={{ background: b }} />
          <span className="absolute bottom-[2%] right-[8%] h-[55%] aspect-square rounded-full blur-xl" style={{ background: c }} />
          <div className="absolute inset-[16%] rounded-2xl border backdrop-blur-md" style={{ background: `${d}22`, borderColor: `${d}55`, boxShadow: `inset 0 1px 0 ${d}88` }}>
            <div className="absolute left-[10%] top-[18%] space-y-2">{bar("60px", 6, `${d}cc`)}{bar("40px", 4, `${d}77`)}</div>
            <span className="absolute bottom-[14%] right-[10%] h-6 w-10 rounded-full" style={{ background: `${d}55` }} />
          </div>
        </div>
      );
    case "su-editorial":
      return (
        <div className={frame} style={{ background: a, color: b }}>
          <p className="absolute left-[8%] top-[8%] text-[9px] uppercase tracking-[0.3em]" style={{ color: c }}>Sayı 04</p>
          <p className="absolute left-[8%] top-[18%] font-serif text-[28px] italic leading-none">Sessiz</p>
          <p className="absolute left-[8%] top-[40%] font-serif text-[28px] leading-none">güç.</p>
          <div className="absolute bottom-[10%] left-[8%] w-[40%] space-y-1">{bar("100%", 3, `${b}44`)}{bar("90%", 3, `${b}44`)}{bar("70%", 3, `${b}44`)}</div>
          <span className="absolute bottom-[10%] right-[8%] top-[12%] w-[34%] rounded-sm" style={{ background: c }} />
        </div>
      );
    case "su-neo-brutal":
      return (
        <div className={frame} style={{ background: a }}>
          <div className="absolute left-[8%] top-[12%] w-[56%] border-[3px] p-2" style={{ borderColor: b, background: c, boxShadow: `5px 5px 0 ${b}` }}>
            <p className="text-[15px] font-black uppercase leading-none" style={{ color: b }}>Ham & net</p>
          </div>
          <span className="absolute bottom-[12%] left-[8%] border-[3px] px-3 py-1 text-[10px] font-black" style={{ borderColor: b, background: d, color: b, boxShadow: `4px 4px 0 ${b}` }}>TIKLA →</span>
          <span className="absolute bottom-[12%] right-[8%] h-[40%] aspect-square rotate-12 border-[3px]" style={{ borderColor: b, background: "#fff", boxShadow: `4px 4px 0 ${b}` }} />
        </div>
      );
    case "su-retro":
      return (
        <div className={frame} style={{ background: `linear-gradient(180deg, ${a}, ${b})` }}>
          <div className="absolute inset-x-0 bottom-0 h-[45%]" style={{ backgroundImage: `linear-gradient(${c}88 1px, transparent 1px), linear-gradient(90deg, ${c}88 1px, transparent 1px)`, backgroundSize: "14px 10px", transform: "perspective(120px) rotateX(55deg)", transformOrigin: "bottom" }} />
          <span className="absolute left-1/2 top-[14%] h-[44%] aspect-square -translate-x-1/2 rounded-full" style={{ background: `repeating-linear-gradient(180deg, ${d} 0 6px, transparent 6px 9px)` }} />
          <p className="absolute inset-x-0 top-[36%] text-center text-[22px] font-black italic" style={{ color: "#fff", textShadow: `2px 2px 0 ${c}` }}>Y2K</p>
        </div>
      );
    case "su-organic-craft":
      return (
        <div className={frame} style={{ background: a }}>
          <svg viewBox="0 0 160 120" className="absolute inset-0 h-full w-full">
            <path d="M20 80 C 30 30, 70 20, 90 45 S 140 60, 135 90 S 60 115, 20 80 Z" fill={c} opacity="0.85" />
            <path d="M40 30 q 10 -14 22 -2 q 10 10 22 -4" stroke={b} strokeWidth="2.5" fill="none" strokeLinecap="round" />
            <path d="M100 25 c 6 10 0 18 -6 22 M100 25 c -6 10 0 18 6 22" stroke={b} strokeWidth="2" fill="none" />
            <circle cx="120" cy="96" r="6" fill={d} />
          </svg>
        </div>
      );
    case "su-dark-tech":
      return (
        <div className={frame} style={{ background: a, color: c, fontFamily: "ui-monospace, monospace" }}>
          <div className="absolute inset-0" style={{ backgroundImage: `linear-gradient(${c}14 1px, transparent 1px), linear-gradient(90deg, ${c}14 1px, transparent 1px)`, backgroundSize: "16px 16px" }} />
          <p className="absolute left-[8%] top-[10%] text-[10px]">$ deploy --prod</p>
          <p className="absolute left-[8%] top-[24%] text-[10px]" style={{ color: d }}>✓ 142ms</p>
          <svg viewBox="0 0 100 30" className="absolute bottom-[12%] left-[8%] w-[84%]" preserveAspectRatio="none">
            <polyline points="0,25 15,20 30,22 45,10 60,14 75,4 100,8" fill="none" stroke={b} strokeWidth="2" style={{ filter: `drop-shadow(0 0 3px ${b})` }} />
          </svg>
        </div>
      );
    case "su-gamified":
      return (
        <div className={frame} style={{ background: a }}>
          <span className="absolute left-[8%] top-[12%] grid h-[38%] aspect-square place-items-center rounded-full text-2xl font-black" style={{ background: "#fff", color: c, boxShadow: `inset 0 -5px 0 #0002` }}>★</span>
          <div className="absolute right-[8%] top-[16%] w-[48%] space-y-1.5">
            <p className="text-[10px] font-black" style={{ color: d }}>LVL 7</p>
            <span className="block h-3 rounded-full" style={{ background: `${d}22` }}>
              <span className="block h-full w-[70%] rounded-full" style={{ background: c }} />
            </span>
          </div>
          <span className="absolute bottom-[12%] inset-x-[8%] rounded-2xl py-2 text-center text-[11px] font-black text-white" style={{ background: c, boxShadow: `inset 0 -5px 0 #0003` }}>DEVAM ET</span>
        </div>
      );
    case "su-clay-3d":
      return (
        <div className={frame} style={{ background: a }}>
          {[
            { l: "10%", t: "30%", s: "38%", bg: b },
            { l: "42%", t: "14%", s: "30%", bg: c },
            { l: "58%", t: "48%", s: "34%", bg: d },
          ].map((o, i) => (
            <span key={i} className="absolute rounded-[42%] aspect-square" style={{ left: o.l, top: o.t, width: o.s, background: o.bg, boxShadow: `inset -8px -10px 16px #0002, inset 8px 8px 14px #fff8, 0 10px 18px #0002` }} />
          ))}
        </div>
      );
    case "su-swiss":
      return (
        <div className={frame} style={{ background: a, color: b }}>
          <div className="absolute inset-0" style={{ backgroundImage: `linear-gradient(90deg, ${b}10 1px, transparent 1px)`, backgroundSize: "25% 100%" }} />
          <span className="absolute right-0 top-0 h-[55%] w-[50%]" style={{ background: c }} />
          <p className="absolute bottom-[10%] left-[6%] text-[34px] font-black leading-[0.85] tracking-tight">Grid<br />01</p>
          <p className="absolute right-[6%] bottom-[12%] text-right text-[8px] uppercase leading-tight">Asimetri<br />Ritim<br />Netlik</p>
        </div>
      );
    case "su-luxury-mono":
      return (
        <div className={frame} style={{ background: a, color: b }}>
          <span className="absolute inset-[8%] border" style={{ borderColor: `${b}44` }} />
          <p className="absolute inset-x-0 top-[34%] text-center font-serif text-[24px] tracking-[0.35em]">MAISON</p>
          <p className="absolute inset-x-0 top-[60%] text-center text-[8px] uppercase tracking-[0.5em] opacity-60">est. 2026</p>
        </div>
      );
    default:
      return MoreStylePreview({ card }) ?? <div className={frame} style={{ background: `linear-gradient(135deg, ${a}, ${b})` }} />;
  }
}

/* ── Logo types: drawn with the user's own brand ─────────────────────── */

function LogoTypePreview({ card, brand }: { card: ReferenceCard; brand: BrandLook }) {
  const { name, initials, bg, fg, primary, accent, font } = brand;
  const display: React.CSSProperties = { fontFamily: font, fontWeight: 800 };
  const caption = <p className="absolute inset-x-0 bottom-[10%] truncate px-4 text-center text-[11px] font-semibold" style={{ ...display, color: fg }}>{name}</p>;
  switch (card.id) {
    case "lt-wordmark":
      return (
        <div className={`${frame} grid place-items-center px-4`} style={{ background: bg }}>
          <p className="text-center text-[26px] leading-none tracking-tight" style={{ ...display, color: fg }}>
            {name}
            <span style={{ color: primary }}>.</span>
          </p>
        </div>
      );
    case "lt-lettermark":
      return (
        <div className={`${frame} grid place-items-center`} style={{ background: bg }}>
          <span className="grid h-[58%] aspect-square place-items-center rounded-2xl text-[40px] leading-none tracking-tighter" style={{ ...display, background: fg, color: bg }}>
            {initials}
          </span>
        </div>
      );
    case "lt-symbol":
      return (
        <div className={frame} style={{ background: bg }}>
          <svg viewBox="0 0 100 100" className="absolute left-1/2 top-[12%] h-[55%] -translate-x-1/2">
            <circle cx="40" cy="50" r="28" fill={primary} />
            <rect x="46" y="22" width="40" height="56" rx="20" fill={fg} style={{ mixBlendMode: "multiply" }} />
          </svg>
          {caption}
        </div>
      );
    case "lt-mascot":
      return (
        <div className={frame} style={{ background: bg }}>
          <svg viewBox="0 0 100 100" className="absolute left-1/2 top-[10%] h-[58%] -translate-x-1/2">
            <path d="M22 40 L30 14 L44 32 Z M78 40 L70 14 L56 32 Z" fill={fg} />
            <circle cx="50" cy="56" r="34" fill={fg} />
            <circle cx="38" cy="54" r="7" fill={bg} /><circle cx="62" cy="54" r="7" fill={bg} />
            <circle cx="39" cy="55" r="3" fill={fg} /><circle cx="63" cy="55" r="3" fill={fg} />
            <path d="M44 70 q6 5 12 0" stroke={primary} strokeWidth="3" fill="none" strokeLinecap="round" />
          </svg>
          {caption}
        </div>
      );
    case "lt-emblem":
      return (
        <div className={`${frame} grid place-items-center`} style={{ background: bg }}>
          <svg viewBox="0 0 120 120" className="h-[86%]">
            <defs>
              <path id="emblem-ring" d="M60 60 m-40 0 a40 40 0 1 1 80 0 a40 40 0 1 1 -80 0" />
            </defs>
            <circle cx="60" cy="60" r="54" fill={fg} />
            <circle cx="60" cy="60" r="48" fill="none" stroke={bg} strokeWidth="1.5" strokeDasharray="2 3" />
            <text fontSize="11" fill={bg} letterSpacing="3" style={{ ...display, textTransform: "uppercase" }}>
              <textPath href="#emblem-ring" startOffset="2%">{`${name} · est. 2026 · `.repeat(2).slice(0, 44)}</textPath>
            </text>
            <circle cx="60" cy="60" r="24" fill={primary} />
            <text x="60" y="67" textAnchor="middle" fontSize="20" fill={bg} style={display}>{initials}</text>
          </svg>
        </div>
      );
    case "lt-combination":
      return (
        <div className={`${frame} flex items-center justify-center gap-2.5 px-4`} style={{ background: bg }}>
          <svg viewBox="0 0 40 40" className="h-10 w-10 shrink-0">
            <rect width="40" height="40" rx="11" fill={primary} />
            <circle cx="20" cy="20" r="9" fill={bg} />
            <circle cx="27" cy="13" r="4" fill={fg} />
          </svg>
          <p className="truncate text-[19px] leading-none tracking-tight" style={{ ...display, color: fg }}>{name}</p>
        </div>
      );
    case "lt-pictorial":
      return (
        <div className={frame} style={{ background: bg }}>
          <svg viewBox="0 0 100 100" className="absolute left-1/2 top-[10%] h-[58%] -translate-x-1/2">
            <path d="M24 38 h44 l-5 42 a8 8 0 0 1 -8 7 h-18 a8 8 0 0 1 -8 -7 Z" fill={fg} />
            <path d="M68 48 q14 0 14 12 q0 12 -14 12" fill="none" stroke={fg} strokeWidth="7" />
            <path d="M38 30 q-5 -8 0 -16 M50 30 q-5 -8 0 -16" fill="none" stroke={primary} strokeWidth="5" strokeLinecap="round" />
            <path d="M34 56 h24" stroke={primary} strokeWidth="6" strokeLinecap="round" />
          </svg>
          {caption}
        </div>
      );
    case "lt-negative-space":
      return (
        <div className={frame} style={{ background: bg }}>
          <svg viewBox="0 0 100 100" className="absolute left-1/2 top-[10%] h-[58%] -translate-x-1/2">
            <circle cx="50" cy="50" r="40" fill={fg} />
            <path d="M36 30 h12 q20 0 20 20 q0 20 -20 20 h-12 Z" fill={bg} />
            <path d="M48 42 l10 8 l-10 8 Z" fill={fg} />
          </svg>
          {caption}
        </div>
      );
    case "lt-monoline":
      return (
        <div className={frame} style={{ background: bg }}>
          <svg viewBox="0 0 100 100" className="absolute left-1/2 top-[10%] h-[58%] -translate-x-1/2">
            <path
              d="M18 70 C 18 30, 50 22, 50 50 S 82 72, 82 40 S 58 14, 40 30"
              fill="none"
              stroke={fg}
              strokeWidth="6"
              strokeLinecap="round"
            />
            <circle cx="82" cy="40" r="5" fill={primary} />
          </svg>
          {caption}
        </div>
      );
    case "lt-signature":
      return (
        <div className={`${frame} grid place-items-center px-4`} style={{ background: bg }}>
          <p className="-rotate-6 text-center text-[38px] leading-none" style={{ fontFamily: "var(--font-script), cursive", fontWeight: 700, color: fg }}>
            {name}
          </p>
          <svg viewBox="0 0 100 10" className="absolute bottom-[22%] left-1/2 w-[46%] -translate-x-1/2" preserveAspectRatio="none">
            <path d="M2 7 Q 40 1 98 4" fill="none" stroke={primary} strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
      );
    case "lt-app-tile":
      return (
        <div className={`${frame} grid place-items-center`} style={{ background: `${accent}55` }}>
          <span
            className="grid h-[62%] aspect-square place-items-center rounded-[24%] text-[38px] leading-none"
            style={{ ...display, color: bg, background: `linear-gradient(160deg, ${primary}, ${fg})`, boxShadow: `inset 0 2px 0 #fff6, 0 10px 24px ${fg}44` }}
          >
            {initials[0]}
          </span>
        </div>
      );
    default:
      return MoreLogoTypePreview({ card, brand }) ?? <div className={frame} style={{ background: bg }} />;
  }
}

/* ── Mascots: one small character per archetype ─────────────────────── */

/** Relative luminance, 0 (black) to 1 (white). */
function luminance(hex: string) {
  const n = parseInt(hex.replace("#", "").slice(0, 6), 16);
  const [r, g, bl] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const x = v / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
}

function MascotPreview({ card }: { card: ReferenceCard }) {
  const [a, b = "#111"] = card.swatch;
  // Eyes, mouth and details: dark on a light body, background colour on a dark one.
  const feat = luminance(b) > 0.5 ? "#1B1A17" : a;
  const eyes = (y = 52, gap = 12, r = 5) => (
    <>
      <circle cx={50 - gap} cy={y} r={r} fill={feat} />
      <circle cx={50 + gap} cy={y} r={r} fill={feat} />
      <circle cx={50 - gap + 1.6} cy={y - 1.6} r={r / 2.6} fill="#fff" />
      <circle cx={50 + gap + 1.6} cy={y - 1.6} r={r / 2.6} fill="#fff" />
    </>
  );
  let art: React.ReactNode;
  switch (card.id) {
    case "ms-animal":
      art = (
        <>
          <circle cx="26" cy="30" r="12" fill={b} /><circle cx="74" cy="30" r="12" fill={b} />
          <circle cx="26" cy="30" r="5.5" fill="#FF9EB5" /><circle cx="74" cy="30" r="5.5" fill="#FF9EB5" />
          <ellipse cx="50" cy="56" rx="32" ry="29" fill={b} />
          <ellipse cx="50" cy="66" rx="15" ry="11" fill={a} />
          {eyes(50, 12, 4.5)}
          <ellipse cx="50" cy="61" rx="5" ry="3.5" fill={b} />
          <path d="M45 69 q5 4 10 0" stroke={b} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </>
      );
      break;
    case "ms-human":
      art = (
        <>
          <path d="M20 92 v-8 q0 -18 30 -20 q30 2 30 20 v8 Z" fill="#FF5B1F" />
          <rect x="43" y="54" width="14" height="12" fill="#E8B48E" />
          <ellipse cx="50" cy="40" rx="21" ry="23" fill="#F3C9A6" />
          <path d="M28 40 q-2 -26 24 -26 q22 0 20 24 q-8 -12 -26 -12 q-10 4 -18 14 Z" fill={b} />
          <circle cx="42" cy="44" r="3" fill={b} /><circle cx="58" cy="44" r="3" fill={b} />
          <path d="M44 53 q6 5 12 0" stroke={b} strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <circle cx="36" cy="51" r="3" fill="#FF9EB5" opacity="0.7" /><circle cx="64" cy="51" r="3" fill="#FF9EB5" opacity="0.7" />
        </>
      );
      break;
    case "ms-nature":
      art = (
        <>
          <path d="M50 92 v-26" stroke="#3E8E5A" strokeWidth="4" strokeLinecap="round" />
          <path d="M50 78 q-18 -2 -22 -14 q16 -2 22 14 Z M50 74 q16 -4 22 -16 q-16 0 -22 16 Z" fill="#7FD1AE" stroke="#3E8E5A" strokeWidth="1.5" />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((r) => (
            <ellipse key={r} cx="50" cy="16" rx="8" ry="12" fill="#FFC93C" transform={`rotate(${r} 50 36)`} />
          ))}
          <circle cx="50" cy="36" r="15" fill="#FF8A3D" />
          <circle cx="45" cy="34" r="2.5" fill={b} /><circle cx="55" cy="34" r="2.5" fill={b} />
          <path d="M45 41 q5 4 10 0" stroke={b} strokeWidth="2.2" fill="none" strokeLinecap="round" />
        </>
      );
      break;
    case "ms-abstract":
      art = (
        <>
          <path d="M20 62 C 14 34, 40 18, 58 24 S 90 40, 84 64 S 60 92, 40 86 S 24 80, 20 62 Z" fill={b} opacity="0.9" />
          <path d="M30 40 C 36 30, 48 28, 54 30" stroke="#fff" strokeOpacity="0.6" strokeWidth="4" fill="none" strokeLinecap="round" />
          {eyes(56, 11, 5)}
          <path d="M44 68 q6 6 12 0" stroke={feat} strokeWidth="3" fill="none" strokeLinecap="round" />
        </>
      );
      break;
    case "ms-tech":
      art = (
        <>
          <line x1="50" y1="14" x2="50" y2="26" stroke={b} strokeWidth="3" />
          <circle cx="50" cy="12" r="5" fill="#FF5B8A" />
          <rect x="20" y="26" width="60" height="50" rx="16" fill={b} />
          <rect x="28" y="38" width="44" height="22" rx="10" fill={feat} />
          <circle cx="40" cy="49" r="5" fill={a} style={{ filter: `drop-shadow(0 0 3px ${a})` }} />
          <circle cx="60" cy="49" r="5" fill={a} style={{ filter: `drop-shadow(0 0 3px ${a})` }} />
          <rect x="40" y="66" width="20" height="4" rx="2" fill={feat} />
        </>
      );
      break;
    case "ms-object":
      art = (
        <>
          <path d="M28 30 H72 L68 82 Q66 88 60 88 H40 Q34 88 32 82 Z" fill={b} />
          <path d="M72 40 q14 2 12 16 q-2 12 -14 12" stroke={b} strokeWidth="6" fill="none" />
          <path d="M40 22 q4 -8 0 -14 M52 22 q4 -8 0 -14" stroke={b} strokeWidth="3" fill="none" strokeLinecap="round" />
          <circle cx="42" cy="54" r="4" fill={a} /><circle cx="58" cy="54" r="4" fill={a} />
          <path d="M44 64 q6 6 12 0" stroke={a} strokeWidth="3" fill="none" strokeLinecap="round" />
        </>
      );
      break;
    case "ms-fantasy":
      art = (
        <>
          <path d="M30 36 q-6 -16 -2 -24 q8 8 12 20 Z M70 36 q6 -16 2 -24 q-8 8 -12 20 Z" fill="#FFC93C" />
          <path d="M22 88 V52 a28 28 0 0 1 56 0 V88 l-9 -7 l-9 7 l-10 -7 l-10 7 l-9 -7 Z" fill={b} style={{ filter: `drop-shadow(0 0 10px ${b})` }} />
          <path d="M14 58 q-6 -12 6 -16 q0 10 6 14 Z M86 58 q6 -12 -6 -16 q0 10 -6 14 Z" fill={b} opacity="0.85" />
          <circle cx="50" cy="50" r="11" fill="#fff" />
          <circle cx="50" cy="51" r="6" fill={feat} />
          <circle cx="52" cy="49" r="2" fill="#fff" />
          <path d="M40 68 q10 6 20 0" stroke={feat} strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <path d="M44 69 l2 4 l2 -3.5 M52 69.5 l2 3.5 l2 -4" fill="#fff" />
        </>
      );
      break;
    case "ms-pixel": {
      const map = ["..XXXX..", ".XXXXXX.", "XX.XX.XX", "XXXXXXXX", "XXX..XXX", ".X.XX.X.", "X......X"];
      art = map.flatMap((row, y) =>
        [...row].map((ch, x) => (ch === "X" ? <rect key={`${x}-${y}`} x={18 + x * 8} y={20 + y * 8} width="8" height="8" fill={b} /> : null)),
      );
      break;
    }
    case "ms-none":
      art = (
        <>
          <circle cx="50" cy="50" r="30" fill="none" stroke={b} strokeWidth="3" strokeDasharray="5 6" />
          <path d="M30 70 L70 30" stroke={b} strokeWidth="3" strokeLinecap="round" />
        </>
      );
      break;
  }
  art ??= moreMascotArt(card.id, b, feat);
  const bg = card.look === "glass" ? `radial-gradient(90% 80% at 50% 30%, ${b}44, ${a})` : a;
  return (
    <div className={`${frame} grid place-items-center`} style={{ background: bg, imageRendering: card.look === "pixel" ? "pixelated" : undefined }}>
      <svg viewBox="0 0 100 100" className="h-[84%]" shapeRendering={card.look === "pixel" ? "crispEdges" : undefined}>
        <ellipse cx="50" cy="92" rx="26" ry="4" fill="#000" opacity="0.08" />
        {art}
      </svg>
    </div>
  );
}

/* ── App icons: the user's initial on a home screen ──────────────────── */

export function IconTile({ card, brand, size = "100%" }: { card: ReferenceCard; brand: BrandLook; size?: string }) {
  const [a, b = "#111", c = b] = card.swatch;
  const tile: React.CSSProperties = { width: size, background: a, color: b, fontFamily: brand.font, fontWeight: 800 };
  switch (card.look) {
    case "glass":
      Object.assign(tile, { background: `radial-gradient(120% 90% at 30% 10%, #ffffff88, transparent 55%), linear-gradient(160deg, ${a}, ${b})`, boxShadow: `inset 0 1px 0 #fff9, inset 0 -10px 20px ${b}66`, color: "#fff" });
      break;
    case "gradient":
      Object.assign(tile, { background: `linear-gradient(135deg, ${a}, ${b})`, color: "#fff" });
      break;
    case "clay":
      Object.assign(tile, { boxShadow: `inset -6px -8px 12px ${b}33, inset 6px 6px 10px #fff9`, color: c });
      break;
    case "line":
      Object.assign(tile, { background: a, boxShadow: `inset 0 0 0 3px ${b}` });
      break;
    case "pixel":
      Object.assign(tile, { fontFamily: "ui-monospace, monospace", backgroundImage: `linear-gradient(45deg, ${b}18 25%, transparent 25%, transparent 75%, ${b}18 75%)`, backgroundSize: "8px 8px" });
      break;
    case "mono":
      Object.assign(tile, { color: b, textShadow: `0 0 6px ${b}, 0 0 14px ${b}` });
      break;
    case "paper":
      Object.assign(tile, { backgroundImage: `linear-gradient(225deg, ${c} 0 16%, ${b}22 16% 19%, ${a} 19%)` });
      break;
  }
  // Styles that share a look get their own detail.
  let glyph: React.ReactNode = brand.initials[0];
  switch (card.id) {
    case "ai-duotone":
      tile.background = `linear-gradient(135deg, ${a} 50%, ${b} 50%)`;
      tile.color = "#fff";
      break;
    case "ai-isometric":
      Object.assign(tile, { background: `linear-gradient(160deg, ${b}, ${a})`, boxShadow: `inset 0 -8px 0 ${a}cc, 0 6px 0 ${a}66`, color: "#fff" });
      break;
    case "ai-emboss":
      Object.assign(tile, { color: a, textShadow: `-1px -1px 0 #fff, 1px 1px 2px ${b}` });
      break;
    case "ai-mesh":
      tile.background = `radial-gradient(70% 70% at 20% 20%, ${a}, transparent), radial-gradient(70% 70% at 80% 80%, ${b}, transparent), #FFE14D`;
      tile.color = "#fff";
      break;
    case "ai-skeuo":
      Object.assign(tile, { background: `linear-gradient(180deg, #fff6, transparent 50%), linear-gradient(160deg, ${a}, ${b}aa)`, boxShadow: `inset 0 1px 0 #fff, inset 0 -6px 10px ${b}55`, color: b });
      break;
    case "ai-mascot-face":
      glyph = (
        <svg viewBox="0 0 40 40" className="block h-[1.1em] w-[1.1em]">
          <circle cx="13" cy="18" r="4.5" fill={b} />
          <circle cx="27" cy="18" r="4.5" fill={b} />
          <circle cx="14.5" cy="16.5" r="1.5" fill="#fff" />
          <circle cx="28.5" cy="16.5" r="1.5" fill="#fff" />
          <path d="M14 27 q6 5 12 0" stroke={b} strokeWidth="2.5" fill="none" strokeLinecap="round" />
        </svg>
      );
      break;
  }
  return (
    <span className="grid aspect-square place-items-center rounded-[24%] text-[34px] leading-none shadow-md" style={tile}>
      <span className={card.look === "line" ? "font-light" : ""} style={card.look === "line" ? { WebkitTextStroke: `1.5px ${b}`, color: "transparent" } : undefined}>
        {glyph}
      </span>
    </span>
  );
}

function AppIconPreview({ card, brand }: { card: ReferenceCard; brand: BrandLook }) {
  return (
    <div className={`${frame} grid place-items-center`} style={{ background: "linear-gradient(160deg, #e9e4da, #d8d1c3)" }}>
      <div className="grid w-[64%] grid-cols-3 gap-[9%]">
        {Array.from({ length: 6 }, (_, i) =>
          i === 1 ? (
            <div key={i} className="relative">
              <IconTile card={card} brand={brand} />
              <p className="absolute -bottom-4 left-1/2 w-[170%] -translate-x-1/2 truncate text-center text-[9px] font-medium text-ink">{brand.name}</p>
            </div>
          ) : (
            <span key={i} className="aspect-square rounded-[24%] bg-white/50" />
          ),
        )}
      </div>
    </div>
  );
}

/* ── UI styles: the same tiny screen in each skin ────────────────────── */

function UiPreview({ card }: { card: ReferenceCard }) {
  const [a, b = "#111", c = b, d = c] = card.swatch;
  const id = card.id;
  const brutal = id === "ui-neo-brutal";
  const glass = id === "ui-glassy";
  const game = id === "ui-gamified";
  const skeuo = id === "ui-skeuo";
  const dark = id === "ui-dark-pro" || id === "ui-luxury";
  const serif = id === "ui-editorial" || id === "ui-luxury";
  const square = ["ui-editorial", "ui-swiss", "ui-luxury", "ui-retro-os"].includes(id);
  const extra: Record<string, { panel: React.CSSProperties; button: React.CSSProperties }> = {
    "ui-editorial": { panel: { background: "transparent", borderTop: `2px solid ${b}` }, button: { background: b, color: a, letterSpacing: "0.12em" } },
    "ui-bento": { panel: { background: "#fff", borderRadius: 16 }, button: { background: c, color: "#fff", borderRadius: 10 } },
    "ui-playful": { panel: { background: "#fff", borderRadius: 22, border: `2px solid ${b}22` }, button: { background: c, color: "#fff", borderRadius: 999, transform: "rotate(-2deg)" } },
    "ui-retro-os": { panel: { background: a, border: "2px solid", borderColor: "#fff #555 #555 #fff" }, button: { background: a, color: b, border: "2px solid", borderColor: "#fff #555 #555 #fff" } },
    "ui-material": { panel: { background: "#fff", borderRadius: 14, boxShadow: `0 2px 4px ${b}22, 0 8px 18px -6px ${b}33` }, button: { background: c, color: "#fff", borderRadius: 999 } },
    "ui-swiss": { panel: { background: "#fff", borderLeft: `5px solid ${c}` }, button: { background: c, color: "#fff" } },
    "ui-luxury": { panel: { background: "transparent", border: `1px solid ${c}88` }, button: { background: "transparent", color: c, border: `1px solid ${c}`, letterSpacing: "0.2em" } },
    "ui-pastel": { panel: { background: "#fff", borderRadius: 22 }, button: { background: c, color: b, borderRadius: 999 } },
  };
  const panel: React.CSSProperties = extra[id]
    ? extra[id].panel
    : brutal
    ? { background: "#fff", border: `2.5px solid ${b}`, boxShadow: `4px 4px 0 ${b}` }
    : glass
      ? { background: "#ffffff30", border: "1px solid #ffffff66", backdropFilter: "blur(8px)" }
      : skeuo
        ? { background: a, boxShadow: `6px 6px 12px ${b}22, -6px -6px 12px #ffffffcc` }
        : dark
          ? { background: "#ffffff08", border: `1px solid ${c}33` }
          : game
            ? { background: "#fff", borderRadius: 18, boxShadow: `inset 0 -4px 0 ${b}22` }
            : { background: "#fff", border: `1px solid ${b}18` };
  const button: React.CSSProperties = extra[id]
    ? extra[id].button
    : brutal
    ? { background: c, border: `2.5px solid ${b}`, boxShadow: `3px 3px 0 ${b}`, color: b }
    : game
      ? { background: c, boxShadow: `inset 0 -4px 0 #0003`, color: "#fff", borderRadius: 12 }
      : skeuo
        ? { background: `linear-gradient(180deg, ${c}, ${b})`, boxShadow: `0 3px 6px ${b}44, inset 0 1px 0 #fff6`, color: "#fff" }
        : glass
          ? { background: "#ffffffcc", color: b }
          : dark
            ? { background: c, color: a }
            : { background: b, color: a };
  return (
    <div className={frame} style={{ background: glass ? `radial-gradient(60% 70% at 20% 20%, ${c}, transparent), radial-gradient(60% 70% at 90% 90%, ${d}, ${a})` : a, fontFamily: serif ? "Georgia, serif" : dark ? "ui-monospace, monospace" : id === "ui-retro-os" ? "ui-monospace, monospace" : undefined }}>
      {id === "ui-bento" && (
        <div className="absolute inset-[6%] grid grid-cols-3 grid-rows-2 gap-[4%]">
          <span className="col-span-2 row-span-2 flex flex-col justify-between rounded-2xl bg-white p-[8%]">
            <span className="text-[10px] font-bold" style={{ color: b }}>Profil</span>
            <span className="block h-2 w-2/3 rounded-full" style={{ background: `${b}18` }} />
            <span className="rounded-lg py-1 text-center text-[9px] font-bold text-white" style={{ background: b }}>Kaydet</span>
          </span>
          <span className="rounded-2xl" style={{ background: c }} />
          <span className="rounded-2xl" style={{ background: `${b}18` }} />
        </div>
      )}
      {id === "ui-bento" ? null : (
      <div className={`absolute inset-[10%] flex flex-col gap-[8%] p-[6%] ${square ? "" : "rounded-xl"}`} style={panel}>
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold" style={{ color: dark ? c : luminance(b) > 0.5 ? "#1B1A17" : b }}>{dark ? "MRR $48.2k" : game ? "★ 12 gün" : "Profil"}</span>
          <span className="relative h-3.5 w-6 rounded-full" style={{ background: dark ? `${c}55` : game ? d : `${c}88` }}>
            <span className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full bg-white" />
          </span>
        </div>
        {dark ? (
          <svg viewBox="0 0 100 24" className="w-full" preserveAspectRatio="none">
            <polyline points="0,20 20,14 35,16 55,6 75,9 100,3" fill="none" stroke={c} strokeWidth="2" />
          </svg>
        ) : game ? (
          <span className="block h-2.5 rounded-full" style={{ background: `${b}18` }}>
            <span className="block h-full w-2/3 rounded-full" style={{ background: d }} />
          </span>
        ) : (
          <span className="block h-5 rounded-md" style={{ background: brutal ? "#fff" : `${b}0c`, border: brutal ? `2px solid ${b}` : skeuo ? "none" : `1px solid ${b}14`, boxShadow: skeuo ? `inset 2px 2px 4px ${b}22, inset -2px -2px 4px #fff` : undefined }} />
        )}
        <span className={`mt-auto py-1.5 text-center text-[10px] font-bold ${square ? "" : "rounded-md"}`} style={button}>Kaydet</span>
      </div>
      )}
    </div>
  );
}
