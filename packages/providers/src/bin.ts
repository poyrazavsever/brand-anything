#!/usr/bin/env -S npx tsx
/**
 * brand-anything — run a brand kit from the terminal (and from agent skills).
 *
 *   catalog [--json]                          every valid option id, read from code
 *   init    <brand.json> [--kits kits] [--logo file]   copy a studio export into kits/<slug>/
 *   logo    <kit> <logo.svg|png> [--spells-name]       use the brand's existing logo (no candidates)
 *   status  <kit>                              what is generated, what waits for approval
 *   run     <kit> [--dry-run] [--only a,b] [--force] [--concurrency n]
 *   approve <kit> <logo-2|mascot-1>           pick a candidate; unlocks the kit phase
 *   print   <kit>                              print-ready PDF/SVG and the digital files from the approved logo (local, free)
 *   brandbook <kit>                            the brand book PDF from what the kit holds (local, free)
 *   export  <kit> [--out file.zip]             the finished kit as one zip
 *
 * --demo uses a placeholder provider that spends nothing (use a separate --kits folder).
 * <kit> is a kit folder (kits/pati-kahve) or a brand.json (imported first).
 * `run` generates whatever the plan holds: candidates first; once logo (and
 * mascot) are approved, the app icon and mockups. Always --dry-run first:
 * it prints the credit estimate and creates no jobs.
 */
import { existsSync, statSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { basename, dirname, isAbsolute, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import {
  APPLICATIONS,
  AXES,
  BrandSpecSchema,
  GROUP_LABELS,
  PALETTES,
  ProductTypeSchema,
  PATTERNS,
  STEPS,
  TYPE_PAIRS,
  defaultApplications,
  planJobs,
  referencesFor,
  withStarterDesigns,
  type ApprovalSlot,
  type ReferenceCategory,
} from "@brand-anything/core";
import { DemoProvider } from "./demo";
import { PROVIDER_LABELS, PROVIDER_UNITS, createProvider, providerName } from "./select";
import { runReferenceImages } from "./refs";
import { approve, exportKit, kitSlug, kitStatus, readSpec, renderBrandbookFile, renderDigital, renderPrint, runKit, setExistingLogo, writeSpec } from "./kit";

// Resolve paths from where the user typed the command: ba.mjs passes BA_CWD;
// `pnpm ba …` runs inside packages/providers and pnpm passes INIT_CWD.
const callerDir = process.env.BA_CWD ?? process.env.INIT_CWD;
if (callerDir) process.chdir(callerDir);

const USAGE = `Kullanım:
  brand-anything catalog [--json]              geçerli seçenekler ve id'ler (agent'lar için)
  brand-anything init    <brand.json> [--kits klasör] [--logo logo.svg|png]
  brand-anything logo    <kit> <logo.svg|png> [--spells-name]
                         markanın mevcut logosunu kullan: logo adayı üretilmez, kit onun üzerine kurulur
  brand-anything status  <kit> [--json]
  brand-anything run     <kit> [--dry-run] [--only id,id] [--force] [--concurrency n]
                         [--provider higgsfield|fal|replicate|demo]   (ya da BRAND_PROVIDER; --demo = --provider demo)
                         fal: FAL_KEY, Replicate: REPLICATE_API_TOKEN ortam değişkeni
  brand-anything approve <kit> <aday-id>      (ör. logo-2, mascot-1)
  brand-anything print   <kit>                baskıya hazır PDF/SVG ve dijital dosyalar (yerel, kredi harcamaz)
  brand-anything brandbook <kit>              marka kılavuzu PDF (yerel, kredi harcamaz)
  brand-anything export  <kit> [--out kit.zip] kitin tamamı tek zip
  brand-anything refs    [--only id,id] [--category style-universe,mascot,…] [--dry-run] [--force]
                         referans kartlarına görsel üretir (bakımcılar için; apps/web/public/refs)`;

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    kits: { type: "string", default: "kits" },
    "dry-run": { type: "boolean" },
    only: { type: "string" },
    force: { type: "boolean" },
    concurrency: { type: "string" },
    json: { type: "boolean" },
    demo: { type: "boolean" },
    provider: { type: "string" },
    out: { type: "string" },
    category: { type: "string" },
    logo: { type: "string" },
    "spells-name": { type: "boolean" },
    help: { type: "boolean", short: "h" },
  },
});

const [command, target, arg] = positionals;

/** Every option an agent may put in brand.json, straight from the code so it never drifts. */
function catalog() {
  const refs = (c: Parameters<typeof referencesFor>[0]) => referencesFor(c).map((r) => ({ id: r.id, title: r.title, description: r.prompt }));
  return {
    steps: STEPS.map((s) => ({ id: s.id, title: s.title, question: s.question, multi: !!s.multi })),
    productTypes: ProductTypeSchema.options,
    axes: AXES.map((a) => ({ key: a.key, question: a.question, left: a.left, right: a.right, leftHint: a.leftHint, rightHint: a.rightHint, range: "0 = left … 100 = right" })),
    styleUniverse: refs("style-universe"),
    palettes: PALETTES.map((p) => ({ id: p.id, name: p.name, premise: p.premise, colors: p.colors })),
    typePairs: TYPE_PAIRS.map((t) => ({ id: t.id, name: t.name, premise: t.premise, display: t.display, body: t.body })),
    logoType: refs("logo-type"),
    mascot: refs("mascot"),
    appIcon: refs("app-icon"),
    patterns: PATTERNS,
    applications: APPLICATIONS.map((a) => ({ id: a.id, name: a.name, group: GROUP_LABELS[a.group], size: a.size, bleed: a.bleed })),
    defaultApplications: Object.fromEntries(ProductTypeSchema.options.map((t) => [t, defaultApplications(t)])),
  };
}

if (command === "catalog") {
  const c = catalog();
  if (values.json) console.log(JSON.stringify(c, null, 2));
  else {
    const list = (title: string, items: { id: string; title?: string; name?: string; description?: string; premise?: string }[]) =>
      console.log(`\n## ${title}\n` + items.map((i) => `- ${i.id}: ${i.title ?? i.name}${i.description || i.premise ? ` (${i.description ?? i.premise})` : ""}`).join("\n"));
    console.log(`productType: ${c.productTypes.join(", ")}`);
    console.log(`axes (0-100): ${c.axes.map((a) => `${a.key} = ${a.left}↔${a.right}`).join("; ")}`);
    list("styleUniverse (çoklu)", c.styleUniverse);
    list("palette (palette.pickId + palette.colors)", c.palettes);
    list("typography (typography.pickId + display + body)", c.typePairs);
    list("logoType (çoklu, en fazla 3)", c.logoType);
    list("mascot (tek; ms-none = yok)", c.mascot);
    list("appIcon (çoklu)", c.appIcon);
    list("applications", c.applications);
    list("patterns (products.<application>[].pattern)", c.patterns);
    console.log("\nTam değerler (renkler, fontlar, ölçüler): brand-anything catalog --json");
  }
  process.exit(0);
}

if (values.help || !command || (!target && command !== "refs")) {
  console.log(USAGE);
  process.exit(values.help ? 0 : 1);
}

/** Resolves <kit>: a folder with brand.json, or a brand.json to import into kits/<slug>/. */
async function resolveKit(path: string, importFile = false): Promise<string> {
  if (existsSync(path) && statSync(path).isDirectory()) {
    if (!existsSync(join(path, "brand.json"))) throw new Error(`${path} içinde brand.json yok`);
    return path;
  }
  if (!existsSync(path)) throw new Error(`Bulunamadı: ${path}`);
  const spec = BrandSpecSchema.parse(JSON.parse(await readFile(path, "utf8")));
  const dir = join(values.kits!, kitSlug(spec.name));
  if (importFile || !existsSync(join(dir, "brand.json"))) {
    // Keep approvals (and an imported logo) made in the kit unless the file brings its own.
    const prev = await readSpec(dir).catch(() => undefined);
    // brand.json may point at a logo file next to it: "existingLogo": { "file": "public/logo.svg" }.
    const logoPath = values.logo ? resolve(values.logo) : spec.existingLogo?.file ? resolve(dirname(path), spec.existingLogo.file) : undefined;
    const inKit = prev?.existingLogo && spec.existingLogo?.file === prev.existingLogo.file;
    await writeSpec(dir, {
      ...spec,
      // The logo set is (re)built by importLogo below; a brand.json without one goes back to generated candidates.
      existingLogo: inKit ? { ...prev!.existingLogo!, spellsName: spec.existingLogo!.spellsName } : undefined,
      // Designs made in the kit stay; applications new to it start with a mix of plain and patterned ones.
      products: withStarterDesigns({ ...spec, products: { ...prev?.products, ...spec.products } }, prev?.applications).products,
      approvals: Object.keys(spec.approvals).length ? spec.approvals : (prev?.approvals ?? {}),
    });
    if (logoPath && !inKit) await importLogo(dir, logoPath, values["spells-name"] ?? spec.existingLogo?.spellsName);
  }
  return dir;
}

/** Copies an existing logo into the kit and builds the logo set from it. */
async function importLogo(dir: string, file: string, spellsName?: boolean) {
  if (!existsSync(file)) throw new Error(`Logo dosyası bulunamadı: ${file}`);
  const { inspection } = await setExistingLogo(dir, await readFile(file), { spellsName });
  console.log(`Mevcut logo: ${file} (${inspection.kind.toUpperCase()}, ${inspection.colors.length} renk: ${inspection.colors.map((c) => c.hex).join(" ")})`);
  for (const w of inspection.warnings) console.log(`  Not: ${w}`);
}

const label: Record<string, string> = {
  completed: "✓", failed: "✗", submitted: "…", queued: "…", in_progress: "…", skipped: "–",
};

async function printStatus(dir: string) {
  const s = (await kitStatus(dir, dir.split(/[\\/]/).pop()!))!;
  if (values.json) return console.log(JSON.stringify(s, null, 2));
  console.log(`${s.spec.name} (${dir})`);
  if (s.spec.existingLogo)
    console.log(`Logo: mevcut logo (${s.spec.existingLogo.file || "dosya yok"})${s.spec.existingLogo.spellsName ? ", adı içeriyor" : ""}; logo adayı üretilmez.`);
  console.log(`Palet: ${s.spec.palette.colors.map((c) => `${c.role} ${c.hex}`).join(", ") || "seçilmedi"}`);
  for (const { job, record, upToDate } of s.jobs) {
    const mark = record?.status === "completed" && !upToDate ? "~" : record ? (label[record.status] ?? "?") : " ";
    const approved = Object.values(s.spec.approvals).includes(job.id) ? "  ← onaylı" : "";
    console.log(`  ${mark} ${job.id.padEnd(24)} ${job.phase.padEnd(10)} ${record?.file ?? record?.error ?? ""}${approved}`);
  }
  if (s.pending.length) {
    const ready = (slot: ApprovalSlot) =>
      s.jobs.filter((j) => j.job.stage === slot && j.record?.status === "completed").map((j) => j.job.id);
    for (const slot of s.pending)
      console.log(ready(slot).length ? `Onay bekliyor: ${slot} → ${ready(slot).join(", ")} arasından seç: brand-anything approve ${dir} <id>` : `Önce ${slot} adaylarını üret: brand-anything run ${dir}`);
  } else console.log("Tüm onaylar tamam; kit aşaması planda.");
  if (s.jobs.some((j) => j.record?.status === "completed" && !j.upToDate)) console.log("~ = girdileri değişti, run yeniden üretir.");
  if (s.logoSet.length) console.log(`Logo seti: ${s.logoSet.join(", ")}`);
  if (s.mascotSet.length) console.log(`Maskot seti: ${s.mascotSet.join(", ")}`);
  if (s.iconVector) console.log(`Uygulama ikonu (vektör): ${s.iconVector}`);
  if (s.print.printable.length)
    console.log(
      s.print.files.length && s.print.upToDate
        ? `Baskı dosyaları: ${s.print.files.length} uygulama → print/`
        : s.print.ready
          ? `Baskı dosyaları güncel değil: brand-anything print ${dir}`
          : "Baskı dosyaları logo onayından sonra hazırlanır.",
    );
  if (s.digital.selected.length)
    console.log(
      s.digital.outputs.length && s.digital.upToDate
        ? `Dijital dosyalar: ${s.digital.outputs.length} uygulama → digital/`
        : s.digital.ready
          ? `Dijital dosyalar güncel değil: brand-anything print ${dir}`
          : "Dijital dosyalar logo hazır olunca üretilir.",
    );
  if (s.brandbook.ready)
    console.log(
      s.brandbook.pdf && s.brandbook.upToDate
        ? `Marka kılavuzu: ${s.brandbook.pdf} (${s.brandbook.pages.length} sayfa)`
        : `Marka kılavuzu güncel değil: brand-anything brandbook ${dir}`,
    );
}

try {
  if (command === "init") {
    const dir = await resolveKit(target, true);
    console.log(`Kit hazır: ${dir}`);
    await printStatus(dir);
  } else if (command === "logo") {
    if (!arg) throw new Error("Hangi dosya? ör. brand-anything logo kits/x public/logo.svg");
    const dir = await resolveKit(target);
    await importLogo(dir, isAbsolute(arg) ? arg : resolve(arg), values["spells-name"]);
    await printStatus(dir);
  } else if (command === "status") {
    await printStatus(await resolveKit(target));
  } else if (command === "approve") {
    if (!arg) throw new Error("Hangi aday? ör. brand-anything approve kits/x logo-2");
    const dir = await resolveKit(target);
    const slot = arg.split("-")[0] as ApprovalSlot;
    if (slot !== "logo" && slot !== "mascot") throw new Error(`Onaylanabilir adaylar logo-* ve mascot-*: ${arg}`);
    await approve(dir, slot, arg);
    console.log(`${arg} onaylandı.`);
    await printStatus(dir);
  } else if (command === "run") {
    const dir = await resolveKit(target);
    const spec = (await readSpec(dir))!;
    const plan = planJobs(spec);
    console.log(`${spec.name}: ${plan.length} iş${values["dry-run"] ? " (dry run, iş oluşturulmuyor)" : ` → ${dir}`}`);
    const name = values.demo ? "demo" : providerName(values.provider);
    const unit = PROVIDER_UNITS[name];
    console.log(`Sağlayıcı: ${PROVIDER_LABELS[name]}`);
    const summary = await runKit(dir, name === "demo" ? new DemoProvider(300) : createProvider(name), {
      dryRun: values["dry-run"],
      only: values.only?.split(",").map((s) => s.trim()).filter(Boolean),
      force: values.force,
      concurrency: values.concurrency ? Number(values.concurrency) : undefined,
      renderPrint: true,
      log: (l) => console.log("  " + l),
    });
    if (summary.estimate) {
      const total = unit.label === "USD" ? `${unit.approximate ? "≈ " : ""}$${summary.estimate.total.toFixed(2)} (liste fiyatı)` : `${summary.estimate.total} kredi`;
      console.log(`Toplam tahmini maliyet: ${total}` + (summary.cached.length ? ` (${summary.cached.length} iş zaten güncel)` : ""));
    } else {
      for (const slot of summary.revoked) console.log(`  Onaylı ${slot} yeniden üretildi; onayı tekrar ver.`);
      console.log(`Bitti: ${summary.done.length} yeni, ${summary.cached.length} güncel, ${summary.failed.length} hatalı, ${summary.skipped.length} atlandı.`);
      await printStatus(dir);
    }
    process.exitCode = summary.failed.length ? 1 : 0;
  } else if (command === "print") {
    const dir = await resolveKit(target);
    const files = await renderPrint(dir);
    const digital = (await kitStatus(dir, ""))!.digital.selected.length ? await renderDigital(dir) : [];
    if (!files.length && !digital.length) console.log("Seçili uygulamalar arasında baskı ya da dijital şablonu olan yok.");
    for (const f of files) console.log(`  ${f.name.padEnd(18)} ${f.size.padEnd(26)} ${[f.pdf, ...f.svgs].join(", ")}`);
    for (const d of digital) console.log(`  ${d.name.padEnd(18)} ${d.size.padEnd(26)} ${d.files.length} dosya → digital/${d.id}/`);
  } else if (command === "brandbook") {
    const dir = await resolveKit(target);
    const book = await renderBrandbookFile(dir);
    console.log(`Marka kılavuzu: ${join(dir, book.pdf!)} (${book.pages.length} sayfa)`);
  } else if (command === "refs") {
    const name = values.demo ? "demo" : providerName(values.provider);
    const unit = PROVIDER_UNITS[name];
    const list = (v?: string) => v?.split(",").map((x) => x.trim()).filter(Boolean);
    console.log(`Sağlayıcı: ${PROVIDER_LABELS[name]}`);
    const summary = await runReferenceImages(name === "demo" ? new DemoProvider(300) : createProvider(name), {
      ids: list(values.only),
      categories: list(values.category) as ReferenceCategory[] | undefined,
      // Demo images never go into the studio: they'd be shipped as if real.
      ...(name === "demo" ? { outDir: resolve(values.out ?? "refs-demo"), manifest: resolve(values.out ?? "refs-demo", "manifest.json") } : {}),
      dryRun: values["dry-run"],
      force: values.force,
      concurrency: values.concurrency ? Number(values.concurrency) : undefined,
      log: (l) => console.log("  " + l),
    });
    if (summary.estimate) {
      const n = Object.keys(summary.estimate.perJob).length;
      const total = unit.label === "USD" ? `≈ $${summary.estimate.total.toFixed(2)}` : `${summary.estimate.total} kredi`;
      console.log(`${n} görsel üretilecek, tahmini maliyet: ${total}` + (summary.cached.length ? ` (${summary.cached.length} zaten hazır)` : ""));
    } else {
      console.log(`Bitti: ${summary.done.length} yeni, ${summary.cached.length} hazır, ${summary.failed.length} hatalı.`);
    }
    process.exitCode = summary.failed.length ? 1 : 0;
  } else if (command === "export") {
    const dir = await resolveKit(target);
    const slug = basename(dir);
    const out = resolve(values.out ?? `${slug}-kit.zip`);
    await writeFile(out, await exportKit(dir, slug));
    console.log(`Kit paketi: ${out}`);
  } else {
    console.log(USAGE);
    process.exitCode = 1;
  }
} catch (e) {
  console.error(`Hata: ${e instanceof Error ? e.message : e}`);
  process.exitCode = 1;
}
