import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";
import { inflateRawSync, inflateSync } from "node:zlib";
import { APPLICATIONS, NO_DESIGNS, PATTERNS, PLAIN_DESIGN, designIdeas, emptySpec, type BrandSpec } from "@brand-anything/core";
import { encodePng } from "@brand-anything/vectorize";
import {
  PRINTABLE,
  rasterizePage,
  encodeJpeg,
  makeCtx,
  patternNodes,
  photoPicture,
  productPages,
  pictureFrom,
  renderBrandbook,
  contrast,
  fontkitOutliner,
  markFromSvg,
  pageToSvg,
  pagesToPdf,
  pathOps,
  renderPrintDocs,
  symbolOf,
  trimMark,
  zip,
  type Node,
  type Outliner,
  type Page,
} from "./index";

/** Every glyph is a box 0.6em wide and 0.7em tall: lets layout be tested without font files. */
const boxes: Outliner = {
  measure: (t, _f, size) => t.length * 0.6 * size,
  outline: (t, _f, size, x, y) =>
    [...t].map((_, i) => `M${x + i * 0.6 * size} ${y}h${0.5 * size}v${-0.7 * size}h${-0.5 * size}Z`).join(""),
  capHeight: () => 0.7,
};

const palette = [
  { name: "Cream", hex: "#FFF7E8", role: "background" as const },
  { name: "Ink", hex: "#1B1A17", role: "text" as const },
  { name: "Tomato", hex: "#FF4B3E", role: "primary" as const },
];
const spec: BrandSpec = {
  ...emptySpec(),
  name: "Pati Kahve",
  idea: "Kedilerin de hoş karşılandığı küçük bir mahalle kahvecisi; sabah erkenden açılır.",
  palette: { colors: palette },
  typography: { display: { family: "Nunito", source: "google:Nunito", weight: 900 }, body: { family: "Nunito Sans", source: "google:Nunito Sans", weight: 400 } },
  applications: [...PRINTABLE, "favicon"],
};
const symbol = markFromSvg(`<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="30" fill="#1B1A17"/><circle cx="50" cy="50" r="10" fill="#FF4B3E"/></svg>`);
const reverse = markFromSvg(`<svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="30" fill="#FFF7E8"/><circle cx="50" cy="50" r="10" fill="#FF4B3E"/></svg>`);
const assets = { spec, logo: symbol, logoOnDark: reverse };

function fills(nodes: Node[]): string[] {
  return nodes.flatMap((n) => (n.kind === "group" ? fills(n.children) : n.kind === "image" ? [] : [n.fill]));
}
const textPaths = (p: Page) => p.nodes.filter((n) => n.kind === "path").length;

test("every selected application with a template is rendered at its real size", () => {
  const docs = renderPrintDocs(assets, boxes);
  assert.deepEqual(
    docs.map((d) => d.id),
    PRINTABLE,
    "digital applications are not print files",
  );
  for (const doc of docs) {
    const app = APPLICATIONS.find((a) => a.id === doc.id)!;
    for (const p of doc.pages) {
      assert.equal(p.w, app.size!.w, `${doc.id} width`);
      assert.equal(p.h, app.size!.h, `${doc.id} height`);
      assert.ok(p.nodes.length > 0, `${doc.id}/${p.name} draws something`);
      // Ink goes on paper in palette colours only; the showcase board is a screen image with tinted ground and shadows.
      if (doc.id !== "showcase-3d" && p.name !== "dieline") for (const c of fills(p.nodes)) assert.ok(palette.some((x) => x.hex === c), `${doc.id}: ${c} is a palette color`);
    }
  }
  const card = docs.find((d) => d.id === "business-card")!;
  assert.deepEqual(card.pages.map((p) => p.name), ["front", "back"]);
  assert.equal(card.pages[0].bleed, 3);
  const tee = docs.find((d) => d.id === "tshirt")!;
  assert.ok(tee.pages.every((p) => p.bleed === 0 && !p.nodes.some((n) => n.kind === "rect")), "tee print areas are transparent");
});

test("the name is set next to a symbol, not next to a wordmark", () => {
  const front = (logo = symbol) => renderPrintDocs({ ...assets, logo }, boxes, ["business-card"])[0].pages[0];
  const wordmark = markFromSvg(`<svg viewBox="0 0 400 100"><rect x="10" y="30" width="380" height="40" fill="#1B1A17"/></svg>`);
  assert.equal(textPaths(front()), 1, "symbol: name added");
  assert.equal(textPaths(front(wordmark)), 0, "wordmark: logo alone");
});

test("marks are trimmed to what they draw", () => {
  const m = trimMark(symbol);
  assert.deepEqual([m.x, m.y, m.w, m.h].map(Math.round), [20, 20, 60, 60]);
});

test("SVG pages are real size with bleed", () => {
  const p = renderPrintDocs(assets, boxes, ["business-card"])[0].pages[0];
  assert.match(pageToSvg(p), /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="91mm" height="61mm" viewBox="-3 -3 91 61">/);
});

test("PDF has one page per page, correct boxes, valid xref", () => {
  const card = renderPrintDocs(assets, boxes, ["business-card"])[0];
  const pdf = pagesToPdf(card.pages, "Pati Kahve · Kartvizit");
  const text = pdf.toString("latin1");
  assert.ok(text.startsWith("%PDF-1.7"));
  assert.equal(text.match(/\/Type \/Page\b/g)?.length, 2);
  // xref offsets point at their objects
  const start = Number(text.match(/startxref\n(\d+)/)![1]);
  const rows = text.slice(start).split("\n").slice(3).filter((r) => / n $/.test(r));
  rows.forEach((r, i) => assert.ok(text.startsWith(`${i + 1} 0 obj`, Number(r.slice(0, 10))), `object ${i + 1}`));
  // 85 × 55 mm trim, 3 mm bleed, 10 mm for crop marks: trim starts 13 mm in
  const mm = (v: number) => String(Math.round((v * 72) / 25.4 * 1000) / 1000);
  assert.ok(text.includes(`/TrimBox [${mm(13)} ${mm(13)} ${mm(98)} ${mm(68)}]`), "TrimBox");
  assert.ok(text.includes(`/BleedBox [${mm(10)} ${mm(10)} ${mm(101)} ${mm(71)}]`), "BleedBox");
  // content streams draw in palette colors and carry crop marks
  const streams = [...pdf.toString("latin1").matchAll(/(?<!end)stream\n/g)].map((m) => {
    const from = m.index! + m[0].length;
    const to = text.indexOf("\nendstream", from);
    return inflateSync(pdf.subarray(from, to)).toString("latin1");
  });
  assert.equal(streams.length, 2);
  assert.match(streams[0], /1 0.969 0.91 rg/, "cream");
  assert.match(streams[0], /\nS\nQ$/, "crop marks stroked last");
  assert.equal(pagesToPdf(card.pages, "x").toString("hex"), pagesToPdf(card.pages, "x").toString("hex"), "deterministic");
});

test("path data converts to PDF operators: relative, quadratic, arcs", () => {
  assert.equal(pathOps("M1 2 l3 0 v4 z"), "1 2 m\n4 2 l\n4 6 l\nh");
  assert.match(pathOps("M0 0 Q 3 3 6 0"), /^0 0 m\n2 2 4 2 6 0 c$/);
  const arc = pathOps("M0 0 A10 10 0 0 1 20 0");
  assert.match(arc, / c$/);
  assert.ok(arc.trim().endsWith("20 0 c"), arc);
});

test("zip round-trips its entries", () => {
  const files = [
    { name: "brand.json", data: JSON.stringify(spec) },
    { name: "print/kartvizit.pdf", data: Buffer.from([1, 2, 3]) },
    { name: "logo/çay ş.svg", data: "<svg/>" },
  ];
  const z = zip(files);
  const end = z.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  assert.equal(z.readUInt16LE(end + 10), 3);
  let at = z.readUInt32LE(end + 16);
  for (const f of files) {
    const method = z.readUInt16LE(at + 10);
    const size = z.readUInt32LE(at + 20);
    const nameLen = z.readUInt16LE(at + 28);
    const local = z.readUInt32LE(at + 42);
    assert.equal(z.subarray(at + 46, at + 46 + nameLen).toString("utf8"), f.name);
    const dataAt = local + 30 + z.readUInt16LE(local + 26);
    const body = z.subarray(dataAt, dataAt + size);
    const raw = method === 8 ? inflateRawSync(body) : body;
    assert.deepEqual(raw, typeof f.data === "string" ? Buffer.from(f.data) : f.data);
    at += 46 + nameLen;
  }
});

const OUTFIT = new URL("../../../brandkit/fonts/Outfit.ttf", import.meta.url);
test("fontkit outlines real letters, Turkish included", { skip: !existsSync(OUTFIT) && "brandkit/fonts/Outfit.ttf not present" }, () => {
  const o = fontkitOutliner(new Map([["Outfit@800", readFileSync(OUTFIT)]]));
  const font = { family: "Outfit", weight: 800 };
  const w = o.measure("Şığ", font, 10);
  assert.ok(w > 10 && w < 30, `width ${w}`);
  assert.match(o.outline("Şığ", font, 10, 0, 10), /^M[\d.]+ [\d.]+/);
  assert.ok(o.measure("Şığ", { family: "Missing", weight: 400 }, 10) > 0, "falls back to a loaded font");
});

test("contact details come from the brief; empty ones leave no gaps or placeholders", () => {
  const back = (contact: Partial<BrandSpec["contact"]>) =>
    renderPrintDocs({ ...assets, spec: { ...spec, contact: { ...spec.contact, ...contact } } }, boxes, ["business-card"])[0].pages[1];
  assert.equal(textPaths(back({})), 1, "only the brand name");
  assert.equal(textPaths(back({ person: "Deniz Yılmaz", role: "Kurucu", email: "a@b.c", phone: "1", web: "b.c" })), 5);
  // the info block hugs the bottom: with one line it sits on the last baseline
  const lone = back({ web: "patikahve.com" }).nodes.filter((n) => n.kind === "path");
  assert.match((lone.at(-1) as { d: string }).d, /^M6 47\.5/);
  const letter = (contact: Partial<BrandSpec["contact"]>) =>
    textPaths(renderPrintDocs({ ...assets, spec: { ...spec, contact: { ...spec.contact, ...contact } } }, boxes, ["letterhead"])[0].pages[0]);
  assert.equal(letter({}), 2, "name beside the symbol + footer");
  assert.equal(letter({ web: "x.com", email: "a@x.com", phone: "1" }), 5);
});

test("pages rasterize to the trim area, transparent where nothing prints", () => {
  const page = { name: "x", w: 20, h: 10, bleed: 3, nodes: [
    { kind: "rect" as const, x: -3, y: -3, w: 26, h: 16, fill: "#FF0000" },
    { kind: "group" as const, x: 10, y: 0, scale: 2, children: [{ kind: "path" as const, d: "M0 0h5v5h-5Z", fill: "#0000ff" }] },
  ] };
  const img = rasterizePage(page, 200);
  assert.deepEqual([img.width, img.height], [200, 100]);
  const at = (x: number, y: number) => [...img.data.subarray((y * img.width + x) * 4, (y * img.width + x) * 4 + 4)];
  assert.deepEqual(at(0, 0), [255, 0, 0, 255], "bleed is cut off, trim corner is red");
  assert.deepEqual(at(150, 50), [0, 0, 255, 255], "group transform applied");
  assert.deepEqual(at(99, 50), [255, 0, 0, 255]);
  const edge = at(100, 50); // exactly on the square's left edge: fully covered
  assert.deepEqual(edge, [0, 0, 255, 255]);
  const tee = rasterizePage({ name: "t", w: 10, h: 10, bleed: 0, nodes: [{ kind: "path", d: "M2 2h2v2h-2Z", fill: "#000" }] }, 10);
  assert.equal(tee.data[3], 0, "empty area stays transparent");
  assert.equal(tee.data[(3 * 10 + 3) * 4 + 3], 255);
});

test("every print template is flagged in the catalog, and only those", () => {
  assert.deepEqual(APPLICATIONS.filter((a) => a.print).map((a) => a.id).sort(), [...PRINTABLE].sort());
});

test("the brand book has its sections, sized pages and embedded pictures", () => {
  const png = encodePng({ width: 2, height: 2, data: new Uint8Array([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 128]) });
  const picture = pictureFrom(png)!;
  assert.deepEqual([picture.format, picture.width, picture.height], ["png", 2, 2]);
  const doc = renderBrandbook(
    { ...assets, mascot: symbol, icon: picture, applications: [{ name: "Kupa", picture }], contents: [{ path: "print/", label: "Baskı" }] },
    boxes,
  );
  // cover, brand, logo, colours, type, mascot, icon, applications, contents
  assert.equal(doc.pages.length, 9);
  assert.ok(doc.pages.every((p) => p.w === 297 && p.h === 210 && p.bleed === 0));
  const pdf = pagesToPdf(doc.pages, "Kılavuz");
  assert.equal((pdf.toString("latin1").match(/\/Subtype \/Image/g) ?? []).length, 2, "one picture object (+ its alpha mask), shared by both pages");
  assert.match(pdf.toString("latin1"), /\/SMask \d+ 0 R/);
  assert.match(pageToSvg(doc.pages[7]), /<image [^>]*href="data:image\/png;base64,/);
  const wideArt = pictureFrom(encodePng({ width: 5, height: 1, data: new Uint8Array(20).fill(255) }))!;
  const many = renderBrandbook({ ...assets, applications: Array.from({ length: 9 }, (_, i) => ({ name: `Tabela ${i}`, picture: wideArt })), contents: [] }, boxes);
  assert.equal(many.pages.length, 7, "eight flat artworks a page");
  assert.ok(many.pages[5].nodes.every((n) => n.kind !== "image" || n.fit === "contain"), "flat artwork is never cropped");
  const without = renderBrandbook({ ...assets, applications: [], contents: [] }, boxes);
  assert.equal(without.pages.length, 5, "sections without material are left out");
});

test("the showcase board is a bento grid with the business card inside, cut to its trim", () => {
  const [doc] = renderPrintDocs({ ...assets, spec: { ...assets.spec, applications: ["showcase-3d"] } }, boxes);
  const [board] = doc.pages;
  assert.equal(board.name, "board");
  const tiles = board.nodes.filter((n) => n.kind === "rect" && n.r === 7);
  assert.equal(tiles.length, 14, "seven tiles, each with its shadow");
  const cards = board.nodes.filter((n): n is Extract<typeof n, { kind: "group" }> => n.kind === "group" && n.children.some((c) => c.kind === "rect"));
  assert.equal(cards.length, 2, "card front and back");
  for (const g of cards)
    for (const r of g.children) if (r.kind === "rect") assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= 85 + 1e-9 && r.y + r.h <= 55 + 1e-9, "no bleed inside the board");
});

test("every digital application renders real files: icons at their sizes, ICO, deck PDF, tokens", async () => {
  const { DIGITAL, digitalGaps, renderDigitalDocs } = await import("./index");
  assert.deepEqual(digitalGaps(), []);
  const docs = renderDigitalDocs({ ...assets, spec: { ...spec, applications: [...DIGITAL, "business-card"] } }, boxes);
  assert.deepEqual(docs.map((d) => d.id).sort(), [...DIGITAL].sort());
  const png = (d: string, f: string) => {
    const data = docs.find((x) => x.id === d)!.files.find((x) => x.path === f)!.data as Uint8Array;
    const b = Buffer.from(data);
    assert.equal(b.subarray(1, 4).toString(), "PNG", `${d}/${f}`);
    return [b.readUInt32BE(16), b.readUInt32BE(20)];
  };
  assert.deepEqual(png("favicon", "favicon-16.png"), [16, 16]);
  assert.deepEqual(png("favicon", "apple-touch-icon.png"), [180, 180]);
  assert.deepEqual(png("app-icon-set", "ios/AppIcon-1024.png"), [1024, 1024]);
  assert.deepEqual(png("app-icon-set", "android/mipmap-mdpi/ic_launcher.png"), [48, 48]);
  assert.deepEqual(png("og-image", "og-image.png"), [1200, 630]);
  assert.deepEqual(png("social-story", "story-1.png"), [1080, 1920]);
  assert.deepEqual(png("slide-deck", "01-kapak.png"), [1920, 1080]);

  const ico = Buffer.from(docs.find((d) => d.id === "favicon")!.files.find((f) => f.path === "favicon.ico")!.data as Uint8Array);
  assert.equal(ico.readUInt16LE(2), 1);
  assert.equal(ico.readUInt16LE(4), 3);
  assert.equal(ico.subarray(ico.readUInt32LE(6 + 12) + 1, ico.readUInt32LE(6 + 12) + 4).toString(), "PNG");

  const pdf = Buffer.from(docs.find((d) => d.id === "slide-deck")!.files.find((f) => f.path === "sunum.pdf")!.data as Uint8Array).toString("latin1");
  assert.equal(pdf.match(/\/Type \/Page\b/g)?.length, 5);

  const ui = docs.find((d) => d.id === "ui-kit")!;
  const tokens = JSON.parse(ui.files.find((f) => f.path === "tokens.json")!.data as string);
  assert.equal(tokens.color.primary, "#FF4B3E");
  assert.equal(tokens.font.display.family, "Nunito");
  assert.match(ui.files.find((f) => f.path === "tokens.css")!.data as string, /--color-primary: #FF4B3E;/);
  for (const d of docs) for (const p of d.previews) assert.ok(d.files.some((f) => f.path === p), `${d.id} preview ${p}`);
  const svg = docs.find((d) => d.id === "og-image")!.files.find((f) => f.path === "og-image.svg")!.data as string;
  assert.match(svg, /width="1200px" height="630px"/);
});

test("every physical application has a print template", () => {
  assert.deepEqual(APPLICATIONS.filter((a) => a.group !== "digital" && !PRINTABLE.includes(a.id)).map((a) => a.id), []);
});

test("a logo color that vanishes on the primary ground switches the mark to one color", () => {
  const logo = markFromSvg(`<svg viewBox="0 0 100 100"><rect width="40" height="100" fill="#FF4B3E"/><rect x="60" width="40" height="100" fill="#1B1A17"/></svg>`);
  const logoOnDark = markFromSvg(`<svg viewBox="0 0 100 100"><rect width="40" height="100" fill="#FF4B3E"/><rect x="60" width="40" height="100" fill="#FFF7E8"/></svg>`);
  const logoMono = markFromSvg(`<svg viewBox="0 0 100 100"><rect width="40" height="100" fill="#1B1A17"/><rect x="60" width="40" height="100" fill="#1B1A17"/></svg>`);
  const [sign] = renderPrintDocs({ ...assets, logo, logoOnDark, logoMono }, boxes, ["storefront"])[0].pages;
  const mark = sign.nodes.find((n) => n.kind === "group")!;
  assert.ok(!fills([mark]).includes("#FF4B3E"), "no primary on primary");
  assert.equal(new Set(fills([mark])).size, 1);
});

test("the carton: panels add up to the flat size and the guide stays inside the sheet", async () => {
  const { CARTON } = await import("./index");
  const [art, guide] = renderPrintDocs(assets, boxes, ["box"])[0].pages;
  assert.equal(CARTON.glue + 2 * (CARTON.w + CARTON.d), art.w);
  assert.equal(CARTON.h + 2 * (CARTON.d + CARTON.tuck), art.h);
  for (const n of guide.nodes) {
    assert.ok(n.kind === "rect");
    assert.ok(n.x >= -1e-6 && n.y >= -1e-6 && n.x + n.w <= guide.w + 1e-6 && n.y + n.h <= guide.h + 1e-6, JSON.stringify(n));
  }
});

test("the email signature is live text with escaped contact details", async () => {
  const { DIGITAL_TEMPLATES, makeCtx } = await import("./index");
  const doc = DIGITAL_TEMPLATES["email-signature"](makeCtx({ ...assets, spec: { ...spec, contact: { ...spec.contact, person: "A & B", phone: "+90 212", web: "pati.com" } } }, boxes));
  const html = doc.files.find((f) => f.path === "signature.html")!.data as string;
  assert.match(html, /A &amp; B/);
  assert.match(html, /href="tel:\+90212"/);
  assert.match(html, /href="https:\/\/pati.com"/);
  assert.ok(!html.includes("mailto:"), "an empty field is left out");
});

test("the symbol of a horizontal lockup is found, a wordmark's first letter is not", () => {
  const box = (x: number, y: number, w: number, h: number) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#891635"/>`;
  const of = (...shapes: string[]) => symbolOf(markFromSvg(`<svg viewBox="0 0 300 100">${shapes.join("")}</svg>`));
  const symbol = of(box(0, 0, 50, 100), box(40, 0, 50, 100), box(120, 25, 80, 50), box(210, 25, 80, 50))!;
  assert.deepEqual([symbol.x, symbol.y, symbol.w, symbol.h, symbol.nodes.length], [0, 0, 90, 100, 2]);
  assert.equal(of(box(0, 0, 60, 70), box(70, 0, 60, 70), box(140, 0, 60, 70)), undefined);
  assert.equal(of(box(0, 0, 290, 90)), undefined);
});

test("every pattern fills its tile, stays in the palette and repeats without a seam", () => {
  const ctx = makeCtx(assets, boxes);
  for (const { id } of PATTERNS) {
    const nodes = patternNodes(ctx, { id, ground: "#FFF7E8", w: 120, h: 120, tone: "bold", repeat: true });
    assert.ok(nodes.length, id);
    const page: Page = { name: "p", w: 120, h: 120, bleed: 0, nodes: [{ kind: "rect", x: 0, y: 0, w: 120, h: 120, fill: "#FFF7E8" }, ...nodes] };
    // These change color exactly on their cell borders, the tile's edge included.
    if (["checker", "grid", "arcs"].includes(id)) continue;
    const { data, width, height } = rasterizePage(page, 240);
    const px = (x: number, y: number) => data[(y * width + x) * 4 + 1];
    // Left meets right and top meets bottom.
    let [seam, inside] = [0, 0];
    for (let i = 0; i < width; i++) {
      seam += Math.abs(px(0, i) - px(width - 1, i)) + Math.abs(px(i, 0) - px(i, height - 1));
      inside = Math.max(inside, Math.abs(px(0, i) - px(1, i)) + Math.abs(px(i, 0) - px(i, 1)));
    }
    assert.ok(seam / (2 * width) < 45, `${id}: seam ${seam / (2 * width)}`);
  }
});

test("a design changes every product it can, and no design leaves the default pages as they are", () => {
  const ctx = makeCtx(assets, boxes);
  for (const id of PRINTABLE) {
    const plain = JSON.stringify(productPages(ctx, id));
    assert.equal(JSON.stringify(productPages(ctx, id, PLAIN_DESIGN)), plain, id);
    if (NO_DESIGNS.has(id)) continue;
    for (const d of designIdeas(spec, id).slice(0, 3)) assert.notEqual(JSON.stringify(productPages(ctx, id, d)), plain, `${id} ${d.pattern}`);
  }
  const hoodie = productPages(ctx, "hoodie", { ...PLAIN_DESIGN, pattern: "dots" }).map((p) => p.name);
  assert.deepEqual(hoodie, ["front", "back", "fabric"]);
  assert.deepEqual(productPages(ctx, "hoodie", { ...PLAIN_DESIGN, pattern: "dots", bare: true }).map((p) => p.name), ["fabric"]);
  // The carton's cut guide is never printed over.
  const guide = (d = PLAIN_DESIGN) => JSON.stringify(productPages(ctx, "box", d).find((p) => p.name === "dieline"));
  assert.equal(guide({ ...PLAIN_DESIGN, pattern: "stripes" }), guide());
});

test("a logo on a pattern is the only one: no marks in the pattern, and oversize on cloth is one big symbol", () => {
  const ctx = makeCtx(assets, boxes);
  const stamps = (d: Partial<typeof PLAIN_DESIGN>) => (JSON.stringify(productPages(ctx, "tote-bag", { ...PLAIN_DESIGN, ...d }).at(-1)).match(/"scale":0\.\d+/g) ?? []).length;
  for (const pattern of ["repeat", "arcs", "scatter", "checker", "grid"] as const) {
    assert.equal(stamps({ pattern }), 0, pattern);
    assert.ok(stamps({ pattern, bare: true }) > 1, `${pattern} alone is a logo print`);
  }
  assert.deepEqual(productPages(ctx, "tote-bag", { ...PLAIN_DESIGN, pattern: "oversize", bare: true }).map((p) => p.name), ["print"]);
  for (const d of designIdeas(spec, "tote-bag")) assert.ok(!d.bare || d.pattern === "oversize", "bags start with one mark");
});

test("clipped patterns reach every output: PDF, SVG and pixels stay inside the clip", () => {
  const page: Page = { name: "p", w: 100, h: 100, bleed: 0, nodes: [{ kind: "group", x: 10, y: 10, scale: 1, clip: "M0 0L40 0L40 40L0 40Z", children: [{ kind: "rect", x: -10, y: -10, w: 100, h: 100, fill: "#FF4B3E" }] }] };
  const img = rasterizePage(page, 100);
  const alpha = (x: number, y: number) => img.data[(y * 100 + x) * 4 + 3];
  assert.deepEqual([alpha(5, 5), alpha(30, 30), alpha(70, 30)], [0, 255, 0]);
  assert.match(pageToSvg(page), /<clipPath id="c0"/);
  const pdf = pagesToPdf([page]);
  const at = pdf.indexOf("stream\n") + 7;
  assert.match(inflateSync(pdf.subarray(at, pdf.indexOf("\nendstream", at))).toString("latin1"), /W n/);
});

test("a photo is embedded as a smaller JPEG with its size readable", () => {
  const data = new Uint8Array(400 * 300 * 4).map((_, i) => (i % 4 === 3 ? 255 : (i * 7) % 256));
  const pic = photoPicture(encodePng({ width: 400, height: 300, data }), 200);
  assert.deepEqual([pic.format, pic.width, pic.height], ["jpeg", 200, 150]);
  const read = pictureFrom(encodeJpeg({ width: 400, height: 300, data }))!;
  assert.deepEqual([read.format, read.width, read.height], ["jpeg", 400, 300]);
});
