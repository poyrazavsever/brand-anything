/**
 * The brand book: an A4 landscape guide built from the approved kit. Cover,
 * the brand in words, logo (clear space, variants), colours (HEX/RGB/CMYK,
 * contrast), type, mascot, app icon, applications (mockups) and what the kit
 * holds. Deterministic and local, like the print templates. Copy is Turkish:
 * this is a document for the user, not a prompt.
 */
import { AXES, axisLabel, referencesFor, type BrandColor } from "@brand-anything/core";
import type { Node, Page, Picture, PrintDoc } from "./ir";
import { ellipsePath, placeMark, trimMark, type Mark } from "./mark";
import { contrast, fit, makeCtx, on, text, type BrandAssets, type Ctx } from "./templates";
import { wrap, type Outliner } from "./text";

export interface BrandbookAssets extends BrandAssets {
  logoMono?: Mark;
  mascotMono?: Mark;
  mascotOnDark?: Mark;
  /** The app icon: the vector version when there is one, else the picture. */
  icon?: Mark | Picture;
  /** Applications in kit order: the mockup, or the flat design when there is no mockup yet. */
  applications: { name: string; detail?: string; picture: Picture }[];
  /** What the kit folder holds, for the closing page. */
  contents: { path: string; label: string }[];
}

const W = 297;
const H = 210;
const M = 18;
const WHITE = "#FFFFFF";
/** Where page content starts, below the section title. */
const TOP = 46;

const ROLE: Record<BrandColor["role"], string> = {
  background: "Zemin",
  text: "Metin",
  primary: "Ana renk",
  accent: "Vurgu",
  support: "Destek",
};

function rgbOf(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

/** Between two colours, t = 0 → a, 1 → b. */
function mix(a: string, b: string, t: number): string {
  const [x, y] = [rgbOf(a), rgbOf(b)];
  return "#" + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, "0")).join("").toUpperCase();
}

/** Naive RGB → CMYK, a starting point for the printer (no ICC profile). */
function cmyk(hex: string): string {
  const [r, g, b] = rgbOf(hex).map((v) => v / 255);
  const k = 1 - Math.max(r, g, b);
  if (k >= 1) return "0 0 0 100";
  return [(1 - r - k) / (1 - k), (1 - g - k) / (1 - k), (1 - b - k) / (1 - k), k].map((v) => Math.round(v * 100)).join(" ");
}

const isPicture = (x: Mark | Picture): x is Picture => "bytes" in x;

class Book {
  pages: Page[] = [];
  constructor(
    readonly ctx: Ctx,
    readonly a: BrandbookAssets,
  ) {}

  get muted() {
    return mix(this.ctx.c.ink, WHITE, 0.45);
  }

  t(s: string, o: Parameters<typeof text>[2]): Node {
    return text(this.ctx, s, o);
  }

  /** Wrapped body text; returns the nodes and the y below the last line. */
  para(s: string, x: number, y: number, width: number, size: number, fill = this.ctx.c.ink, font = this.ctx.body): { nodes: Node[]; y: number } {
    const lines = s.trim() ? wrap(this.ctx.o, s.trim(), font, size, width) : [];
    const lh = size * 1.45;
    return { nodes: lines.map((l, i) => this.t(l, { font, size, x, y: y + i * lh, fill })), y: y + lines.length * lh };
  }

  /** A content page: white ground, section number and title, running footer. */
  page(no: string, title: string, body: Node[]) {
    const { ctx } = this;
    const n = this.pages.length + 1;
    this.pages.push({
      name: String(n).padStart(2, "0"),
      w: W,
      h: H,
      bleed: 0,
      nodes: [
        { kind: "rect", x: 0, y: 0, w: W, h: H, fill: WHITE },
        { kind: "rect", x: M, y: M, w: 8, h: 1.2, fill: ctx.c.primary },
        this.t(no, { font: ctx.body, size: 3, x: M + 11, y: M + 1.3, fill: this.muted, tracking: 0.08 }),
        this.t(title, { font: ctx.display, size: 11, x: M, y: M + 15, fill: ctx.c.ink }),
        ...body,
        this.t(ctx.spec.name, { font: ctx.body, size: 2.6, x: M, y: H - 10, fill: this.muted }),
        this.t(`Marka kılavuzu · ${n}`, { font: ctx.body, size: 2.6, x: W - M, y: H - 10, fill: this.muted, anchor: "end" }),
      ],
    });
  }

  label(s: string, x: number, y: number): Node {
    return this.t(s.toLocaleUpperCase("tr"), { font: this.ctx.body, size: 2.7, x, y, fill: this.muted, tracking: 0.12 });
  }

  cover() {
    const { ctx } = this;
    const ground = ctx.c.bg;
    const fg = on(ctx, ground);
    const nodes: Node[] = [{ kind: "rect", x: 0, y: 0, w: W, h: H, fill: ground }];
    const hasMascot = !!ctx.mascot;
    const logoBox = { x: M + 4, y: 34, w: hasMascot ? 150 : 200, h: ctx.nameInLogo ? 110 : 84 };
    nodes.push(placeMark(ctx.logo, logoBox, { x: "start", y: "end" }).node);
    if (!ctx.nameInLogo) {
      const size = fit(ctx, ctx.spec.name, ctx.display, 24, logoBox.w);
      nodes.push(this.t(ctx.spec.name, { font: ctx.display, size, x: M + 4, y: 140, fill: fg }));
    }
    if (ctx.mascot) nodes.push(placeMark(ctx.mascot, { x: 190, y: 30, w: 90, h: 110 }, { x: "end", y: "end" }).node);
    nodes.push(this.t("MARKA KILAVUZU", { font: ctx.body, size: 3.2, x: M + 4, y: 166, fill: fg, tracking: 0.16 }));
    nodes.push(...this.para(ctx.spec.idea, M + 4, 174, 160, 3.6, mix(fg, ground, 0.25)).nodes.slice(0, 3));
    nodes.push({ kind: "rect", x: 0, y: H - 8, w: W, h: 8, fill: ctx.c.primary });
    this.pages.push({ name: "01", w: W, h: H, bleed: 0, nodes });
  }

  story(no: string) {
    const { ctx } = this;
    const { spec } = ctx;
    const nodes: Node[] = [];
    let y = 52;
    nodes.push(this.label("Fikir", M, y));
    const idea = this.para(spec.idea || "—", M, y + 9, 118, 5);
    nodes.push(...idea.nodes);
    y = idea.y + 8;
    if (spec.audience.trim()) {
      nodes.push(this.label("Hedef kitle", M, y));
      const aud = this.para(spec.audience, M, y + 8, 118, 4);
      nodes.push(...aud.nodes);
      y = aud.y + 6;
    }
    const styles = referencesFor("style-universe").filter((r) => spec.styleUniverse.ids.includes(r.id)).map((r) => r.title);
    if (styles.length && y < 160) {
      nodes.push(this.label("Stil", M, y));
      let x = M;
      let cy = y + 5;
      for (const s of styles) {
        const w = ctx.o.measure(s, ctx.body, 3.2) + 8;
        if (x + w > M + 118) [x, cy] = [M, cy + 10];
        nodes.push({ kind: "rect", x, y: cy, w, h: 7.5, r: 3.75, fill: mix(ctx.c.primary, WHITE, 0.8) });
        nodes.push(this.t(s, { font: ctx.body, size: 3.2, x: x + 4, y: cy + 5, fill: ctx.c.ink }));
        x += w + 3;
      }
    }

    // Personality: one track per axis, the brand's position as a dot.
    const x0 = 160;
    const x1 = W - M;
    nodes.push(this.label("Kişilik", x0, 52));
    AXES.forEach((axis, i) => {
      const ty = 66 + i * 21;
      const v = spec.axes[axis.key];
      nodes.push(this.t(axis.left, { font: ctx.body, size: 3, x: x0, y: ty, fill: this.muted }));
      nodes.push(this.t(axis.right, { font: ctx.body, size: 3, x: x1, y: ty, fill: this.muted, anchor: "end" }));
      nodes.push({ kind: "rect", x: x0, y: ty + 4, w: x1 - x0, h: 0.7, fill: mix(ctx.c.ink, WHITE, 0.82) });
      const dx = x0 + ((x1 - x0) * v) / 100;
      nodes.push({ kind: "path", d: ellipsePath(dx, ty + 4.35, 2.6, 2.6), fill: ctx.c.primary });
      nodes.push(this.t(axisLabel(axis.key, v), { font: ctx.display, size: 3.4, x: x0 + (x1 - x0) / 2, y: ty + 11.5, fill: ctx.c.ink, anchor: "middle" }));
    });
    this.page(no, "Marka", nodes);
  }

  /** Main mark with its clear space, and its variants on their grounds. */
  markPage(no: string, title: string, main: Mark, mono: Mark | undefined, onDark: Mark, notes: string[], clearSpace = true) {
    const { ctx } = this;
    const nodes: Node[] = [];
    const panel = { x: M, y: TOP, w: 160, h: 118 };
    nodes.push({ kind: "rect", ...panel, r: 4, fill: ctx.c.bg });
    const placed = placeMark(main, { x: panel.x + 30, y: panel.y + 26, w: panel.w - 60, h: panel.h - 52 });
    nodes.push(placed.node);
    if (clearSpace) {
      // Clear space: a quarter of the mark's height on every side.
      const q = Math.min(placed.w, placed.h) / 4;
      const guide = mix(ctx.c.ink, ctx.c.bg, 0.55);
      const [gx, gy, gw, gh] = [placed.x - q, placed.y - q, placed.w + 2 * q, placed.h + 2 * q];
      const line = 0.3;
      nodes.push(
        { kind: "rect", x: gx, y: gy, w: gw, h: line, fill: guide },
        { kind: "rect", x: gx, y: gy + gh - line, w: gw, h: line, fill: guide },
        { kind: "rect", x: gx, y: gy, w: line, h: gh, fill: guide },
        { kind: "rect", x: gx + gw - line, y: gy, w: line, h: gh, fill: guide },
      );
      nodes.push(this.t("koruma alanı", { font: ctx.body, size: 2.6, x: gx, y: gy - 2, fill: guide }));
    }

    const tiles: { mark: Mark; ground: string; label: string }[] = [
      { mark: main, ground: ctx.c.bg, label: "Ana" },
      ...(mono ? [{ mark: mono, ground: WHITE, label: "Tek renk" }] : []),
      { mark: onDark, ground: ctx.c.ink, label: "Koyu zeminde" },
    ];
    const tx = panel.x + panel.w + 8;
    const tw = W - M - tx;
    const th = (panel.h - 6 * (tiles.length - 1)) / tiles.length;
    tiles.forEach((tile, i) => {
      const ty = panel.y + i * (th + 6);
      if (tile.ground === WHITE) nodes.push({ kind: "rect", x: tx - 0.3, y: ty - 0.3, w: tw + 0.6, h: th + 0.6, r: 4, fill: mix(ctx.c.ink, WHITE, 0.88) });
      nodes.push({ kind: "rect", x: tx, y: ty, w: tw, h: th, r: 4, fill: tile.ground });
      nodes.push(placeMark(tile.mark, { x: tx + 12, y: ty + 8, w: tw - 24, h: th - 18 }).node);
      nodes.push(this.t(tile.label, { font: ctx.body, size: 2.6, x: tx + 4, y: ty + th - 3.5, fill: on(ctx, tile.ground) }));
    });
    notes.forEach((n, i) => nodes.push(this.t(n, { font: ctx.body, size: 3, x: M, y: panel.y + panel.h + 8 + i * 5, fill: this.muted })));
    this.page(no, title, nodes);
  }

  colors(no: string) {
    const { ctx } = this;
    const colors = ctx.spec.palette.colors;
    const nodes: Node[] = [];
    const gap = 5;
    const cw = (W - 2 * M - gap * (colors.length - 1)) / colors.length;
    colors.forEach((c, i) => {
      const x = M + i * (cw + gap);
      const hex = c.hex.toUpperCase();
      if (contrast(hex, WHITE) < 1.15) nodes.push({ kind: "rect", x: x - 0.3, y: TOP - 0.3, w: cw + 0.6, h: 70.6, r: 3, fill: mix(ctx.c.ink, WHITE, 0.88) });
      nodes.push({ kind: "rect", x, y: TOP, w: cw, h: 70, r: 3, fill: hex });
      const fg = contrast(ctx.c.ink, hex) >= contrast(WHITE, hex) ? ctx.c.ink : WHITE;
      nodes.push(this.t(c.name, { font: ctx.display, size: fit(ctx, c.name, ctx.display, 5, cw - 8), x: x + 4, y: TOP + 59, fill: fg }));
      nodes.push(this.t(ROLE[c.role] ?? c.role, { font: ctx.body, size: 2.8, x: x + 4, y: TOP + 65, fill: fg }));
      const [r, g, b] = rgbOf(hex);
      [`HEX  ${hex}`, `RGB  ${r} ${g} ${b}`, `CMYK  ${cmyk(hex)}`].forEach((l, j) =>
        nodes.push(this.t(l, { font: ctx.body, size: 3, x, y: TOP + 79 + j * 5.5, fill: ctx.c.ink })),
      );
    });

    // Contrast: the pairs the brand will actually set text in.
    nodes.push(this.label("Okunabilirlik (WCAG)", M, 148));
    const pairs: [string, string, string][] = [
      ["Metin, zeminde", ctx.c.ink, ctx.c.bg],
      ["Zemin, ana renkte", ctx.c.bg, ctx.c.primary],
      ["Metin, ana renkte", ctx.c.ink, ctx.c.primary],
    ];
    const pw = (W - 2 * M - 2 * gap) / 3;
    pairs.forEach(([name, fg, ground], i) => {
      const x = M + i * (pw + gap);
      const ratio = contrast(fg, ground);
      const grade = ratio >= 7 ? "AAA" : ratio >= 4.5 ? "AA" : ratio >= 3 ? "AA büyük metin" : "Metin için uygun değil";
      if (contrast(ground, WHITE) < 1.15) nodes.push({ kind: "rect", x: x - 0.3, y: 153.7, w: 22.6, h: 16.6, r: 3, fill: mix(ctx.c.ink, WHITE, 0.88) });
      nodes.push({ kind: "rect", x, y: 154, w: 22, h: 16, r: 3, fill: ground });
      nodes.push(this.t("Aa", { font: ctx.display, size: 7, x: x + 11, y: 165, fill: fg, anchor: "middle" }));
      nodes.push(this.t(name, { font: ctx.body, size: 3, x: x + 27, y: 159.5, fill: ctx.c.ink }));
      nodes.push(this.t(`${ratio.toFixed(1)}:1 · ${grade}`, { font: ctx.display, size: 3.4, x: x + 27, y: 166, fill: ctx.c.ink }));
    });
    this.page(no, "Renkler", nodes);
  }

  type(no: string) {
    const { ctx } = this;
    const nodes: Node[] = [];
    const col = (W - 2 * M - 14) / 2;
    const fonts = [
      { label: "Başlık", font: ctx.display, source: ctx.spec.typography.display },
      { label: "Metin", font: ctx.body, source: ctx.spec.typography.body },
    ];
    fonts.forEach(({ label, font }, i) => {
      const x = M + i * (col + 14);
      nodes.push(this.label(`${label} · ${font.family} ${font.weight}`, x, TOP));
      nodes.push(this.t("Aa", { font, size: 40, x: x - 1, y: TOP + 40, fill: ctx.c.ink }));
      nodes.push(this.t("Ğğ Şş İı Öö Üü Çç", { font, size: 5, x: x + 62, y: TOP + 28, fill: ctx.c.primary === WHITE ? ctx.c.ink : mix(ctx.c.ink, ctx.c.primary, 0.6) }));
      const upper = this.para("ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ", x, TOP + 54, col, 5.2, ctx.c.ink, font);
      const lower = this.para("abcçdefgğhıijklmnoöprsştuüvyz 0123456789 .,;:!?&@", x, upper.y + 1, col, 5.2, ctx.c.ink, font);
      nodes.push(...upper.nodes, ...lower.nodes);
    });
    // A hierarchy sample in the brand's own words.
    const y0 = 148;
    nodes.push({ kind: "rect", x: M, y: y0 - 6, w: W - 2 * M, h: 0.3, fill: mix(ctx.c.ink, WHITE, 0.82) });
    nodes.push(this.t(ctx.spec.name, { font: ctx.display, size: fit(ctx, ctx.spec.name, ctx.display, 13, col), x: M, y: y0 + 9, fill: ctx.c.ink }));
    nodes.push(...this.para(ctx.spec.idea || "Markanın hikâyesi burada metin fontuyla akar.", M + col + 14, y0 + 2, col, 3.8).nodes.slice(0, 5));
    nodes.push(this.t("H1 · başlık fontu", { font: ctx.body, size: 2.6, x: M, y: y0 + 16, fill: this.muted }));
    this.page(no, "Tipografi", nodes);
  }

  iconPage(no: string, icon: Mark | Picture) {
    const { ctx } = this;
    const nodes: Node[] = [];
    const sizes = [90, 45, 22];
    let x = M;
    for (const s of sizes) {
      const y = TOP + (90 - s);
      if (isPicture(icon)) nodes.push({ kind: "image", x, y, w: s, h: s, fit: "contain", image: icon });
      else nodes.push(placeMark(trimMark(icon), { x, y, w: s, h: s }).node);
      nodes.push(this.t(`${s} mm`, { font: ctx.body, size: 2.8, x, y: TOP + 97, fill: this.muted }));
      x += s + 12;
    }
    nodes.push(...this.para("Uygulama ikonu ana ekranda, mağazada ve sekme simgesi olarak kullanılır. Küçük boyutlarda da okunur kalması için ayrıntı eklemeyin; köşeleri platform kendisi yuvarlar.", M, TOP + 112, 180, 3.6).nodes);
    this.page(no, "Uygulama ikonu", nodes);
  }

  /** Mockups (3:4 photos) fill tall tiles, four a page; flat artwork of any shape is shown whole, eight a page. */
  applications(no: string) {
    const { ctx } = this;
    const per = 4;
    const gap = 7;
    const tw = (W - 2 * M - gap * (per - 1)) / per;
    const isPhoto = (p: Picture) => Math.abs(p.width / p.height - 3 / 4) < 0.02;
    const photos = this.a.applications.filter((a) => isPhoto(a.picture));
    const flats = this.a.applications.filter((a) => !isPhoto(a.picture));
    let first = true;
    const pages = (apps: typeof photos, rows: number, th: number, photo: boolean) => {
      for (let p = 0; p < apps.length; p += per * rows) {
        const nodes: Node[] = [];
        apps.slice(p, p + per * rows).forEach((app, i) => {
          const x = M + (i % per) * (tw + gap);
          const y = TOP + Math.floor(i / per) * (th + 21);
          const pad = photo ? 0 : 5;
          nodes.push({ kind: "rect", x, y, w: tw, h: th, r: 3, fill: photo ? mix(ctx.c.bg, WHITE, 0.4) : mix(ctx.c.ink, WHITE, 0.92) });
          nodes.push({ kind: "image", x: x + pad, y: y + pad, w: tw - 2 * pad, h: th - 2 * pad, fit: photo ? "cover" : "contain", image: app.picture });
          nodes.push(this.t(app.name, { font: ctx.display, size: fit(ctx, app.name, ctx.display, 3.6, tw), x, y: y + th + 7, fill: ctx.c.ink }));
          if (app.detail) nodes.push(this.t(app.detail, { font: ctx.body, size: fit(ctx, app.detail, ctx.body, 2.8, tw), x, y: y + th + 12, fill: this.muted }));
        });
        this.page(no, first ? "Uygulamalar" : "Uygulamalar (devam)", nodes);
        first = false;
      }
    };
    pages(photos, 1, tw * (4 / 3), true);
    pages(flats, 2, 50, false);
  }

  contents(no: string) {
    const { ctx } = this;
    const nodes: Node[] = [];
    this.a.contents.forEach((c, i) => {
      const y = TOP + 4 + i * 11;
      nodes.push(this.t(c.path, { font: ctx.display, size: 3.6, x: M, y, fill: ctx.c.ink }));
      nodes.push(this.t(c.label, { font: ctx.body, size: 3.4, x: M + 80, y, fill: ctx.c.ink }));
      nodes.push({ kind: "rect", x: M, y: y + 4, w: W - 2 * M, h: 0.25, fill: mix(ctx.c.ink, WHITE, 0.85) });
    });
    this.page(no, "Kitte neler var", nodes);
  }
}

/** The brand book as one document of A4 landscape pages. */
export function renderBrandbook(a: BrandbookAssets, o: Outliner): PrintDoc {
  const ctx = makeCtx(a, o);
  const book = new Book(ctx, a);
  const sections: ((no: string) => void)[] = [
    (no) => book.story(no),
    (no) =>
      book.markPage(no, "Logo", ctx.logo, a.logoMono && trimMark(a.logoMono), ctx.logoOnDark, [
        "Koruma alanı: logonun kısa kenarının dörtte biri; bu alana başka öğe girmez.",
        "En küçük boyut: baskıda 20 mm, ekranda 80 px genişlik. Logoyu döndürmeyin, oranını bozmayın, rengini değiştirmeyin.",
      ]),
    (no) => book.colors(no),
    (no) => book.type(no),
  ];
  if (ctx.mascot)
    sections.push((no) =>
      book.markPage(no, "Maskot", ctx.mascot!, a.mascotMono && trimMark(a.mascotMono), a.mascotOnDark ? trimMark(a.mascotOnDark) : ctx.mascot!, [
        "Maskot markanın sesi: sticker'da, ambalajda, boş ekranlarda ve sosyal medyada kullanılır.",
        "Logonun yerine geçmez; ikisi aynı yüzeyde yan yana değil, ayrı alanlarda durur.",
      ], false),
    );
  if (a.icon) sections.push((no) => book.iconPage(no, a.icon!));
  if (a.applications.length) sections.push((no) => book.applications(no));
  if (a.contents.length) sections.push((no) => book.contents(no));

  book.cover();
  sections.forEach((s, i) => s(String(i + 1).padStart(2, "0")));
  return { id: "brandbook", name: "Marka kılavuzu", pages: book.pages };
}
