import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { APPLICATIONS } from "./catalog";
import { FIXED_POSITION, NO_DESIGNS, ON_PRODUCT, PLAIN_DESIGN, designId, designIdeas, parseDesignId, withStarterDesigns } from "./products";
import { initials, logoCandidates, logoSpellsName, pendingApprovals, planJobs } from "./prompts";
import { REFERENCES } from "./references";
import { referenceImageJobs } from "./reference-images";
import { PALETTES, TYPE_PAIRS, palettesFor } from "./foundations";
import { axisLabel } from "./steps";
import { BrandSpecSchema, emptySpec, type BrandSpec } from "./spec";

const spec = (patch: Partial<BrandSpec> = {}): BrandSpec => ({
  ...emptySpec(),
  name: "Pati Kahve",
  idea: "Mahalle kahvecisi, kedi dostu",
  styleUniverse: { ids: ["su-playful-mascot", "su-clay-3d"], note: "" },
  palette: { colors: [{ name: "Cream", hex: "#FFF7E8", role: "background" }, { name: "Ink", hex: "#1B1A17", role: "text" }] },
  logoType: { ids: ["lt-wordmark", "lt-lettermark", "lt-symbol"], note: "" },
  mascot: { ids: ["ms-animal"], note: "" },
  appIcon: { ids: ["ai-clay"], note: "" },
  applications: APPLICATIONS.map((a) => a.id),
  approvals: { logo: "logo-1", mascot: "mascot-2" },
  ...patch,
});

// Turkish-only letters: UI copy that leaked into a prompt would show up here.
// (Brand name and the user's own text may contain them, so those are removed first.)
const TURKISH = /[çğıöşüÇĞİÖŞÜ]/;

test("prompts carry the brand name and the idea", () => {
  for (const job of planJobs(spec())) {
    assert.match(job.prompt, /Brand name: "Pati Kahve"/, job.id);
    assert.match(job.prompt, /What it is: Mahalle kahvecisi/, job.id);
  }
});

test("no Turkish UI copy leaks into prompts", () => {
  const s = spec();
  for (const job of planJobs(s)) {
    const generated = job.prompt.replaceAll(s.name, "").replaceAll(s.idea, "");
    assert.doesNotMatch(generated, TURKISH, `${job.id}: ${generated}`);
  }
});

test("every reference and application has English prompt text", () => {
  for (const r of REFERENCES) assert.ok(r.prompt && !TURKISH.test(r.prompt), r.id);
  for (const a of APPLICATIONS) assert.ok(a.prompt && !TURKISH.test(a.prompt), a.id);
});

test("wordmark and lettermark logos ask for their letters; symbols ask for no text", () => {
  const [wordmark, lettermark, symbol] = planJobs(spec()).filter((j) => j.stage === "logo");
  assert.match(wordmark.prompt, /brand name "Pati Kahve" in custom lettering/);
  assert.doesNotMatch(wordmark.prompt, /no text\b/);
  assert.match(lettermark.prompt, /letters "PK"/);
  assert.match(symbol.prompt, /^Abstract geometric symbol logo mark\./);
  assert.match(symbol.prompt, /no text\. Direction: /);
});

test("signature and combination logos carry the brand name", () => {
  const [signature, combination] = planJobs(spec({ logoType: { ids: ["lt-signature", "lt-combination"], note: "" } })).filter((j) => j.stage === "logo");
  assert.match(signature.prompt, /"Pati Kahve" written by hand/);
  assert.match(combination.prompt, /symbol beside the brand name "Pati Kahve"/);
  for (const j of [signature, combination]) assert.doesNotMatch(j.prompt, /no text\b/);
});

test("renamed mascot ids are read with their new names", () => {
  const parsed = BrandSpecSchema.parse({ ...emptySpec(), name: "X", mascot: { ids: ["ms-cat"], note: "" } });
  assert.deepEqual(parsed.mascot.ids, ["ms-animal"]);
});

test("empty user notes leave no gaps", () => {
  for (const job of planJobs(spec())) assert.doesNotMatch(job.prompt, / {2}|\.\./, job.id);
});

test("initials", () => {
  assert.equal(initials("Pati Kahve"), "PK");
  assert.equal(initials("brand anything co"), "BAC");
  assert.equal(initials("Notion"), "NO");
});

test("without approvals the plan holds only candidates", () => {
  const s = spec({ approvals: {} });
  const plan = planJobs(s);
  assert.ok(plan.every((j) => j.phase === "candidates"));
  assert.deepEqual(plan.map((j) => j.id), ["logo-1", "logo-2", "logo-3", "logo-4", "logo-5", "logo-6", "mascot-1", "mascot-2"]);
  assert.deepEqual(pendingApprovals(s), ["logo", "mascot"]);
});

test("the kit waits for every approval, then builds on the picks", () => {
  assert.ok(planJobs(spec({ approvals: { logo: "logo-3" } })).every((j) => j.phase === "candidates"));
  const plan = planJobs(spec({ approvals: { logo: "logo-3", mascot: "mascot-2" } }));
  const icon = plan.find((j) => j.id === "app-icon")!;
  assert.deepEqual(icon.dependsOn, ["mascot-2"]);
  const mockups = plan.filter((j) => j.stage === "mockup");
  assert.ok(mockups.length > 0);
  assert.ok(mockups.every((j) => j.dependsOn?.[0] === "logo-3"));
});

test("without a mascot the icon builds on the logo", () => {
  const plan = planJobs(spec({ mascot: { ids: ["ms-none"], note: "" }, approvals: { logo: "logo-2" } }));
  assert.ok(!plan.some((j) => j.stage === "mascot"));
  assert.deepEqual(plan.find((j) => j.id === "app-icon")!.dependsOn, ["logo-2"]);
});

test("an approval that no longer matches a candidate is ignored", () => {
  const s = spec({ logoType: { ids: ["lt-symbol"], note: "" }, approvals: { logo: "logo-5", mascot: "mascot-1" } });
  assert.deepEqual(pendingApprovals(s), ["logo"]);
});

test("candidate counts: 3 for one type, 2 per type otherwise", () => {
  assert.equal(logoCandidates(spec({ logoType: { ids: ["lt-symbol"], note: "" } })).length, 3);
  assert.equal(logoCandidates(spec({ logoType: { ids: ["lt-symbol", "lt-mascot"], note: "" } })).length, 4);
  const c = logoCandidates(spec({ logoType: { ids: ["lt-symbol"], note: "" } }));
  const prompts = planJobs(spec({ logoType: { ids: ["lt-symbol"], note: "" } })).filter((j) => j.stage === "logo").map((j) => j.prompt);
  assert.equal(new Set(prompts).size, c.length, "each candidate gets its own direction");
});

test("axis labels follow the slider", () => {
  assert.equal(axisLabel("familiarExperimental", 0), "Çok tanıdık");
  assert.equal(axisLabel("familiarExperimental", 35), "Biraz tanıdık");
  assert.equal(axisLabel("familiarExperimental", 50), "Dengeli");
  assert.equal(axisLabel("familiarExperimental", 80), "Deneysel");
  assert.equal(axisLabel("luxuryAccessible", 100), "Çok erişilebilir");
});

test("palettes are ranked for the product and personality", () => {
  const tech = palettesFor({ ...emptySpec(), productType: "saas", axes: { ...emptySpec().axes, seriousPlayful: 10 } });
  assert.ok(tech[0].option.tags.includes("technical") || tech[0].option.tags.includes("digital"), tech[0].option.id);
  const cafe = palettesFor({ ...emptySpec(), productType: "food-beverage", axes: { ...emptySpec().axes, geometricOrganic: 90 } });
  assert.ok(cafe[0].option.tags.includes("organic"), cafe[0].option.id);
  assert.equal(palettesFor(emptySpec()).every((r) => r.score === 0), true);
});

test("contact details default to empty, older specs still parse, and they never reach prompts", () => {
  const { contact: _drop, ...old } = emptySpec();
  const parsed = BrandSpecSchema.parse({ ...old, name: "Pati Kahve" });
  assert.deepEqual(parsed.contact, { person: "", role: "", email: "", phone: "", web: "", address: "" });
  const spec = { ...parsed, contact: { ...parsed.contact, person: "Deniz Yılmaz", email: "deniz@patikahve.com" }, logoType: { ids: ["lt-symbol"], note: "" } };
  for (const job of planJobs(spec)) assert.doesNotMatch(job.prompt, /Deniz|patikahve\.com/);
});

test("the 3D showcase is rendered from the flat board, landscape, after the logo", () => {
  const job = planJobs(spec()).find((j) => j.id === "mockup-showcase-3d")!;
  assert.equal(job.artwork, "showcase-3d");
  assert.equal(job.params.aspect_ratio, "4:3");
  assert.deepEqual(job.dependsOn, ["logo-1"]);
  assert.match(job.prompt, /^Turn the supplied flat brand board into a 3D rendered brand showcase/);
  assert.ok(!planJobs(spec({ applications: ["mug"] })).some((j) => j.id === "mockup-showcase-3d"), "only when selected");
});

test("the reference library: unique ids, every style world steers palettes and type", () => {
  const ids = REFERENCES.map((r) => r.id);
  assert.equal(new Set(ids).size, ids.length, "ids are unique");
  assert.ok(REFERENCES.length >= 80);
  const known = new Set([...PALETTES, ...TYPE_PAIRS].flatMap((o) => o.tags));
  for (const r of REFERENCES.filter((x) => x.category === "style-universe")) {
    assert.ok(r.tags.length >= 2, `${r.id} has tags`);
    for (const t of r.tags) assert.ok(known.has(t) || t === "tactile", `${r.id}: tag ${t} matches a palette or type pair`);
  }
  for (const r of REFERENCES) assert.ok(r.swatch.length >= 2 && r.swatch.every((c) => /^#[0-9A-F]{6}$/.test(c)), `${r.id} swatch`);
});

test("typographic logo types spell the name; their prompts carry it", () => {
  const s = spec({ logoType: { ids: ["lt-stacked", "lt-symbol"], note: "" } });
  const [stacked, symbol] = logoCandidates(s);
  assert.ok(logoSpellsName({ ...s, approvals: { logo: stacked.id } }));
  assert.ok(!logoSpellsName({ ...s, approvals: { logo: symbol.id } }));
  assert.match(planJobs(s).find((j) => j.id === stacked.id)!.prompt, /"Pati Kahve" set as a tight block/);
});

test("reference image jobs: one per card, English prompts with the card's palette, cheap params", () => {
  const all = referenceImageJobs();
  assert.equal(all.length, REFERENCES.length - 1); // not "ms-none"
  for (const job of all) {
    const card = REFERENCES.find((c) => c.id === job.id)!;
    assert.doesNotMatch(job.prompt, TURKISH, job.id);
    assert.ok(!job.prompt.includes(card.blurb), job.id);
    assert.ok(card.swatch.every((h) => job.prompt.includes(h)), job.id);
    assert.equal(job.stage, "reference");
    assert.deepEqual(job.params, { aspect_ratio: "4:3", quality: "medium", resolution: "1k" });
  }
  assert.deepEqual(referenceImageJobs({ ids: ["su-swiss", "ms-food"] }).map((j) => j.id), ["su-swiss", "ms-food"]);
  assert.ok(referenceImageJobs({ categories: ["mascot"] }).every((j) => j.id.startsWith("ms-")));
  assert.throws(() => referenceImageJobs({ ids: ["nope"] }), /Bilinmeyen/);
});

test("dropped applications are removed from older brand.json files", () => {
  const old = BrandSpecSchema.parse({ ...spec(), applications: ["mug", "landing-page"] });
  assert.deepEqual(old.applications, ["mug"]);
  assert.ok(!APPLICATIONS.some((a) => a.id === "landing-page"));
});

test("the agent skill Claude Code loads is the same as the published one", () => {
  const root = new URL("../../../", import.meta.url);
  const read = (p: string) => readFileSync(new URL(p, root), "utf8").replace(/\r\n/g, "\n");
  assert.equal(read(".claude/skills/brand-anything/SKILL.md"), read("skills/brand-anything/SKILL.md"), "copy skills/brand-anything/SKILL.md to .claude/skills/");
});

const ready = (patch: Partial<BrandSpec> = {}) => spec({ logoType: { ids: ["lt-symbol"], note: "" }, mascot: { ids: ["ms-none"], note: "" }, approvals: { logo: "logo-1" }, applications: ["hoodie", "mug"], ...patch });

test("every design of a product gets its own mockup job, made from its own print files", () => {
  const plain = planJobs(ready()).filter((j) => j.stage === "mockup");
  assert.deepEqual(plain.map((j) => [j.id, j.artwork]), [["mockup-hoodie", "hoodie"], ["mockup-mug", "mug"]]);
  const idea = designIdeas(ready(), "hoodie")[0];
  const jobs = planJobs(ready({ products: { hoodie: [PLAIN_DESIGN, idea] } })).filter((j) => j.stage === "mockup");
  assert.deepEqual(jobs.map((j) => j.artwork), ["hoodie", "hoodie-2", "mug"]);
  // The plain design's job is untouched: a paid mockup stays valid.
  assert.deepEqual(jobs[0], plain[0]);
  assert.match(jobs[1].prompt, /seamless pattern tile/);
  assert.ok(!TURKISH.test(jobs[1].prompt.replace(ready().name, "").replace(ready().idea, "").replace(ready().audience, "")));
});

test("design ids round-trip and never collide with application ids", () => {
  for (const a of APPLICATIONS) {
    assert.equal(parseDesignId(a.id)?.app, a.id);
    assert.deepEqual([parseDesignId(designId(a.id, 1))?.app, parseDesignId(designId(a.id, 1))?.index], [a.id, 1]);
  }
  assert.equal(parseDesignId("nope"), undefined);
});

test("a new kit starts with a mix of plain and patterned products; existing choices stay", () => {
  const s = spec({ applications: APPLICATIONS.map((a) => a.id), palette: { colors: PALETTES[0].colors } });
  const w = withStarterDesigns(s);
  assert.equal(w.products.hoodie.length, 2);
  assert.ok(new Set(Object.values(w.products).flat().map((d) => d.pattern)).size > 8);
  assert.deepEqual(withStarterDesigns(w), w);
  assert.deepEqual(withStarterDesigns(s, s.applications).products, {});
  assert.ok(BrandSpecSchema.safeParse(w).success);
  for (const id of [...ON_PRODUCT, ...FIXED_POSITION, ...NO_DESIGNS]) assert.ok(APPLICATIONS.some((a) => a.id === id), id);
});
