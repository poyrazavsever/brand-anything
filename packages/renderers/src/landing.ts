/**
 * Landing page template: one self-contained index.html (inline CSS, inline
 * SVG logo and mascot, a few lines of JS for reveal-on-scroll) styled by the
 * brand's palette, type pair and first UI style pick. Images are referenced
 * relatively (assets/…), so the folder works as is on any static host.
 * Deterministic: the same kit gives the same file. Copy is Turkish, from the
 * brief; the user edits it like any HTML.
 */
import { AXES, PRODUCT_TYPES, axisLabel, logoSpellsName, type BrandSpec } from "@brand-anything/core";
import { contrast } from "./templates";

export interface LandingInput {
  spec: BrandSpec;
  /** Approved logo, transparent background (SVG markup). */
  logoSvg: string;
  /** The logo for dark grounds, background stripped (SVG markup). */
  logoOnDarkSvg: string;
  mascotSvg?: string;
  /** Favicon path relative to the page (assets/icon.png). */
  icon?: string;
  /** Mockups, relative paths. */
  gallery: { name: string; src: string }[];
}

export interface Look {
  radius: string;
  card: string;
  button: string;
  dark: boolean;
  extra: string;
}

/** CSS for each UI style card id (references.ts, category "ui-style"). */
export const LOOKS: Record<string, Look> = {
  "ui-minimal": {
    radius: "14px",
    card: "border:1px solid var(--line);",
    button: "",
    dark: false,
    extra: "",
  },
  "ui-glassy": {
    radius: "26px",
    card: "background:color-mix(in srgb,var(--surface) 55%,transparent);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);border:1px solid color-mix(in srgb,var(--surface) 70%,transparent);box-shadow:0 20px 60px -30px color-mix(in srgb,var(--ink) 45%,transparent);",
    button: "box-shadow:0 10px 30px -12px var(--primary);",
    dark: false,
    extra:
      "body{background:radial-gradient(60% 50% at 15% 10%,color-mix(in srgb,var(--primary) 35%,transparent),transparent),radial-gradient(50% 45% at 90% 30%,color-mix(in srgb,var(--accent) 30%,transparent),transparent),var(--bg);background-attachment:fixed}",
  },
  "ui-gamified": {
    radius: "22px",
    card: "border:2px solid var(--line);border-bottom-width:5px;",
    button: "border-bottom:5px solid color-mix(in srgb,var(--primary) 60%,var(--ink));transform:translateY(0);font-weight:800;",
    dark: false,
    extra: ".btn:active{border-bottom-width:2px;transform:translateY(3px)}",
  },
  "ui-neo-brutal": {
    radius: "8px",
    card: "border:2.5px solid var(--ink);box-shadow:6px 6px 0 var(--ink);",
    button: "border:2.5px solid var(--ink);box-shadow:4px 4px 0 var(--ink);",
    dark: false,
    extra: ".btn:hover{transform:translate(-2px,-2px);box-shadow:6px 6px 0 var(--ink)}",
  },
  "ui-skeuo": {
    radius: "24px",
    card: "box-shadow:0 1px 0 color-mix(in srgb,white 70%,transparent) inset,0 18px 40px -20px color-mix(in srgb,var(--ink) 40%,transparent),0 2px 6px -2px color-mix(in srgb,var(--ink) 20%,transparent);",
    button: "box-shadow:0 1px 0 color-mix(in srgb,white 50%,transparent) inset,0 8px 20px -8px color-mix(in srgb,var(--ink) 55%,transparent);",
    dark: false,
    extra: "",
  },
  "ui-editorial": {
    radius: "2px",
    card: "border-top:2px solid var(--ink);background:transparent;padding-left:0;padding-right:0;",
    button: "border-radius:0;letter-spacing:.04em;text-transform:uppercase;font-size:13px;",
    dark: false,
    extra: "h1,h2{font-weight:500;letter-spacing:-.03em}",
  },
  "ui-bento": {
    radius: "22px",
    card: "",
    button: "",
    dark: false,
    extra: ".about{grid-template-columns:1fr 1fr}.about>div{background:var(--surface);border-radius:var(--radius);padding:32px}.gallery{grid-template-columns:repeat(auto-fill,minmax(200px,1fr));grid-auto-flow:dense}.gallery figure:first-child{grid-column:span 2;grid-row:span 2}",
  },
  "ui-playful": {
    radius: "28px",
    card: "border:2px solid var(--line);",
    button: "border-radius:999px;font-weight:800;",
    dark: false,
    extra: ".btn:hover{transform:translateY(-2px) rotate(-1.5deg)}.chip{background:var(--accent);color:var(--ink)}",
  },
  "ui-retro-os": {
    radius: "0",
    card: "border:2px solid;border-color:#fff #555 #555 #fff;background:#C0C0C0;color:#000;",
    button: "border-radius:0;border:2px solid;border-color:#fff #555 #555 #fff;",
    dark: false,
    extra: ".btn:active{border-color:#555 #fff #fff #555}.card .meta{color:#000}",
  },
  "ui-material": {
    radius: "16px",
    card: "box-shadow:0 1px 3px color-mix(in srgb,var(--ink) 18%,transparent),0 4px 12px -4px color-mix(in srgb,var(--ink) 22%,transparent);",
    button: "border-radius:999px;box-shadow:0 2px 6px -2px color-mix(in srgb,var(--ink) 40%,transparent);",
    dark: false,
    extra: "",
  },
  "ui-swiss": {
    radius: "0",
    card: "border-left:6px solid var(--primary);",
    button: "border-radius:0;",
    dark: false,
    extra: "h1{font-size:clamp(56px,10vw,128px);letter-spacing:-.04em}.eyebrow{color:var(--primary)}",
  },
  "ui-luxury": {
    radius: "0",
    card: "border:1px solid color-mix(in srgb,var(--accent) 60%,transparent);background:transparent;",
    button: "border-radius:0;background:transparent;color:var(--ink);box-shadow:inset 0 0 0 1px var(--accent);letter-spacing:.18em;text-transform:uppercase;font-size:12px;",
    dark: true,
    extra: "h1,h2{font-weight:400;letter-spacing:.02em}section{padding:120px 0}",
  },
  "ui-pastel": {
    radius: "30px",
    card: "background:color-mix(in srgb,var(--primary) 14%,var(--bg));",
    button: "border-radius:999px;",
    dark: false,
    extra: ".art-box{background:color-mix(in srgb,var(--accent) 18%,var(--bg))}",
  },
  "ui-dark-pro": {
    radius: "10px",
    card: "border:1px solid var(--line);",
    button: "",
    dark: true,
    extra: ".eyebrow,.chip,.meta{font-family:ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.02em}",
  },
};

/**
 * The page's only script: reveal on scroll. Exported so a server can allow
 * exactly this script by its hash (CSP) and nothing else in the file.
 */
export const LANDING_SCRIPT =
  'document.documentElement.classList.add("js");const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add("in");io.unobserve(e.target)}}),{threshold:.12});addEventListener("DOMContentLoaded",()=>document.querySelectorAll(".reveal").forEach(el=>io.observe(el)));';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** An SVG for inlining: no XML prolog, sized by CSS, decorative. */
function inline(svg: string, cls: string): string {
  return svg
    .replace(/<\?xml[^>]*>\s*/g, "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<svg\b([^>]*)>/, (_, attrs: string) => `<svg${attrs.replace(/\s(width|height|class)="[^"]*"/g, "")} class="${cls}" aria-hidden="true" focusable="false">`);
}

function googleFonts(spec: BrandSpec): string {
  const fams = new Map<string, Set<number>>();
  for (const t of [spec.typography.display, spec.typography.body]) {
    if (!t) continue;
    const set = fams.get(t.family) ?? new Set<number>();
    set.add(t.weight);
    fams.set(t.family, set);
  }
  if (!fams.size) return "";
  const q = [...fams].map(([f, w]) => `family=${encodeURIComponent(f).replace(/%20/g, "+")}:wght@${[...w].sort((a, b) => a - b).join(";")}`).join("&");
  return `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link rel="stylesheet" href="https://fonts.googleapis.com/css2?${q}&display=swap">`;
}

/** First sentence of the idea, for the hero; the rest goes below. */
function splitIdea(idea: string): [string, string] {
  const t = idea.trim();
  const m = t.match(/^([^]+?[.!?])\s+([^]+)$/);
  return m && m[1].length > 24 ? [m[1], m[2]] : [t, ""];
}

export function renderLanding(input: LandingInput): string {
  const { spec } = input;
  const role = (r: string) => spec.palette.colors.find((c) => c.role === r)?.hex.toUpperCase();
  let bg = role("background") ?? "#FFFFFF";
  let ink = role("text") ?? "#111111";
  const primary = role("primary") ?? ink;
  const accent = role("accent") ?? primary;
  const look = LOOKS[spec.uiStyle.ids.find((id) => LOOKS[id]) ?? "ui-minimal"];
  if (look.dark && contrast(bg, "#000000") > contrast(ink, "#000000")) [bg, ink] = [ink, bg]; // dark ground
  const onPrimary = contrast(ink, primary) >= contrast(bg, primary) ? ink : bg;
  const display = spec.typography.display;
  const body = spec.typography.body ?? display;
  const font = (t: typeof display) => (t ? `'${t.family}',` : "");

  const name = esc(spec.name);
  const [lead, rest] = splitIdea(spec.idea || spec.name);
  const productType = PRODUCT_TYPES.find((p) => p.id === spec.productType)?.label;
  const traits = AXES.map((a) => axisLabel(a.key, spec.axes[a.key])).filter((l) => l !== "Dengeli");
  const c = spec.contact;
  const mail = c.email.trim();
  const cta = mail ? `mailto:${esc(mail)}` : "#iletisim";
  const darkGround = contrast(bg, "#000000") < contrast(bg, "#FFFFFF");
  const logo = inline(darkGround ? input.logoOnDarkSvg : input.logoSvg, "logo");
  // A wide logo already spells the name (wordmark, combination); a symbol gets the name beside it.
  const vb = input.logoSvg.match(/viewBox="\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/);
  const nameInLogo = (!!vb && Number(vb[1]) / Number(vb[2]) > 1.8) || logoSpellsName(spec);
  const heroArt = input.mascotSvg ? inline(input.mascotSvg, "art") : inline(darkGround ? input.logoOnDarkSvg : input.logoSvg, "art");
  const contacts = [
    c.email && { label: "E-posta", value: c.email, href: `mailto:${c.email}` },
    c.phone && { label: "Telefon", value: c.phone, href: `tel:${c.phone.replace(/[^\d+]/g, "")}` },
    c.web && { label: "Web", value: c.web, href: /^https?:\/\//.test(c.web) ? c.web : `https://${c.web}` },
    c.address && { label: "Adres", value: c.address },
  ].filter(Boolean) as { label: string; value: string; href?: string }[];

  const css = `
:root{--bg:${bg};--ink:${ink};--primary:${primary};--accent:${accent};--on-primary:${onPrimary};
--surface:color-mix(in srgb,var(--bg) 88%,var(--ink) 4%);--line:color-mix(in srgb,var(--ink) 14%,transparent);--muted:color-mix(in srgb,var(--ink) 62%,var(--bg));
--radius:${look.radius};--display:${font(display)}system-ui,sans-serif;--body:${font(body)}system-ui,sans-serif}
*{box-sizing:border-box;margin:0}
html{scroll-behavior:smooth}
body{background:var(--bg);color:var(--ink);font:400 17px/1.6 var(--body);-webkit-font-smoothing:antialiased}
a{color:inherit}
img{max-width:100%;display:block}
.wrap{width:min(1120px,100% - 40px);margin-inline:auto}
header{position:sticky;top:0;z-index:10;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);background:color-mix(in srgb,var(--bg) 82%,transparent);border-bottom:1px solid var(--line)}
nav{display:flex;align-items:center;gap:28px;height:72px}
nav .brand{display:flex;align-items:center;gap:10px;text-decoration:none;font:800 19px/1 var(--display);margin-right:auto}
.logo{height:38px;width:auto;max-width:180px}
nav .links{display:flex;gap:24px;font-size:15px}
nav .links a{text-decoration:none;color:var(--muted)}
nav .links a:hover{color:var(--ink)}
.btn{display:inline-flex;align-items:center;gap:8px;padding:13px 22px;border-radius:calc(var(--radius) * .75 + 4px);background:var(--primary);color:var(--on-primary);font:700 15px/1 var(--body);text-decoration:none;border:0;transition:transform .15s,box-shadow .15s;${look.button}}
.btn:hover{transform:translateY(-1px)}
.btn.ghost{background:transparent;color:var(--ink);box-shadow:inset 0 0 0 1.5px var(--line)}
.hero{display:grid;grid-template-columns:1.1fr .9fr;gap:56px;align-items:center;padding:96px 0 88px}
.eyebrow{display:inline-block;font-size:13px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--muted);margin-bottom:18px}
h1{font:${display?.weight ?? 800} clamp(44px,7vw,88px)/.98 var(--display);letter-spacing:-.02em}
.lead{font-size:clamp(19px,2vw,23px);line-height:1.5;color:var(--muted);margin:22px 0 34px;max-width:34ch}
.actions{display:flex;flex-wrap:wrap;gap:12px}
.art-box{aspect-ratio:1;border-radius:calc(var(--radius) * 2);background:var(--surface);display:grid;place-items:center;padding:12%;${look.card}}
.art{width:100%;height:100%}
section{padding:88px 0}
h2{font:${display?.weight ?? 800} clamp(32px,4vw,48px)/1.05 var(--display);letter-spacing:-.01em;margin-bottom:28px}
.about{display:grid;grid-template-columns:1fr 1fr;gap:56px;align-items:start}
.about p{font-size:19px;color:var(--muted)}
.chips{display:flex;flex-wrap:wrap;gap:10px;margin-top:22px}
.chip{padding:8px 14px;border-radius:999px;background:color-mix(in srgb,var(--primary) 22%,var(--bg));font-size:14px;font-weight:600}
.card{background:var(--surface);border-radius:var(--radius);padding:28px;${look.card}}
.card .meta{font-size:13px;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
.gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:20px}
.gallery figure{overflow:hidden;border-radius:var(--radius);background:var(--surface);${look.card}}
.gallery img{aspect-ratio:3/4;width:100%;object-fit:cover;transition:transform .5s}
.gallery figure:hover img{transform:scale(1.04)}
.gallery figcaption{padding:14px 18px;font-weight:600;font-size:15px}
.band{background:var(--primary);color:var(--on-primary);border-radius:calc(var(--radius) * 2);padding:64px clamp(24px,6vw,72px);display:grid;grid-template-columns:1.2fr 1fr;gap:40px;align-items:center}
.band h2{margin:0}
.band .btn{background:var(--ink);color:var(--bg)}
.contacts{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;margin-top:8px}
.contacts a{text-decoration:none}
.contacts .value{display:block;font:700 18px/1.4 var(--display);margin-top:6px;overflow-wrap:anywhere}
footer{padding:40px 0 56px;color:var(--muted);font-size:14px;border-top:1px solid var(--line)}
footer .wrap{display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap}
.js .reveal{opacity:0;transform:translateY(18px);transition:opacity .7s ease,transform .7s ease}
.js .reveal.in{opacity:1;transform:none}
@media (prefers-reduced-motion:reduce){.js .reveal{opacity:1;transform:none;transition:none}html{scroll-behavior:auto}}
@media (max-width:860px){.hero,.about,.band{grid-template-columns:1fr}.hero{padding:56px 0}nav .links{display:none}section{padding:64px 0}}
${look.extra}`.trim();

  const links = [
    ["#hakkinda", "Hakkında"],
    ...(input.gallery.length ? [["#galeri", "Galeri"]] : []),
    ...(contacts.length ? [["#iletisim", "İletişim"]] : []),
  ];

  const html = `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${name}${lead ? ` · ${esc(lead.replace(/[.!?]$/, ""))}` : ""}</title>
<meta name="description" content="${esc(spec.idea.trim().slice(0, 160))}">
<meta property="og:title" content="${name}">
<meta property="og:description" content="${esc(lead)}">
${input.gallery[0] ? `<meta property="og:image" content="${esc(input.gallery[0].src)}">\n` : ""}<meta name="theme-color" content="${primary}">
${input.icon ? `<link rel="icon" href="${esc(input.icon)}">\n` : ""}${googleFonts(spec)}
<style>${css}</style>
<script>${LANDING_SCRIPT}</script>
</head>
<body>
<header><nav class="wrap" aria-label="Ana menü">
<a class="brand" href="#">${logo}<span${nameInLogo ? ' class="sr"' : ""}>${name}</span></a>
<div class="links">${links.map(([h, t]) => `<a href="${h}">${t}</a>`).join("")}</div>
<a class="btn" href="${cta}">İletişime geç</a>
</nav></header>
<main>
<section class="wrap hero">
<div class="reveal">
${productType ? `<span class="eyebrow">${esc(productType)}</span>` : ""}
<h1>${name}</h1>
<p class="lead">${esc(lead)}</p>
<div class="actions"><a class="btn" href="${cta}">İletişime geç →</a><a class="btn ghost" href="#hakkinda">Daha fazlası</a></div>
</div>
<div class="art-box reveal">${heroArt}</div>
</section>

<section id="hakkinda" class="wrap about">
<div class="reveal"><h2>Biz kimiz</h2>${traits.length ? `<div class="chips">${traits.map((t) => `<span class="chip">${esc(t)}</span>`).join("")}</div>` : ""}</div>
<div class="reveal">
<p>${esc(rest || spec.idea || spec.name)}</p>
${spec.audience.trim() ? `<div class="card" style="margin-top:28px"><span class="meta">Kimin için</span><p style="margin-top:8px;color:var(--ink)">${esc(spec.audience)}</p></div>` : ""}
</div>
</section>
${
  input.gallery.length
    ? `
<section id="galeri" class="wrap">
<h2 class="reveal">Markamız hayatta</h2>
<div class="gallery">
${input.gallery.map((g) => `<figure class="reveal"><img src="${esc(g.src)}" alt="${esc(`${spec.name} · ${g.name}`)}" loading="lazy" width="600" height="800"><figcaption>${esc(g.name)}</figcaption></figure>`).join("\n")}
</div>
</section>`
    : ""
}

<section class="wrap">
<div class="band reveal"><h2>${name} ile tanışın.</h2><div><p style="margin-bottom:22px">${esc(lead)}</p><a class="btn" href="${cta}">İletişime geç →</a></div></div>
</section>
${
  contacts.length
    ? `
<section id="iletisim" class="wrap">
<h2 class="reveal">İletişim</h2>
<div class="contacts">
${contacts
  .map((k) => `<div class="card reveal"><span class="meta">${k.label}</span>${k.href ? `<a class="value" href="${esc(k.href)}">${esc(k.value)}</a>` : `<span class="value">${esc(k.value)}</span>`}</div>`)
  .join("\n")}
</div>
</section>`
    : ""
}
</main>
<footer><div class="wrap"><span>© ${name}${c.person ? ` · ${esc(c.person)}` : ""}</span><span>Brand Anything ile üretildi</span></div></footer>
<style>.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}</style>
</body>
</html>
`;
  return html;
}
