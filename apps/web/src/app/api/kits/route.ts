import { connection } from "next/server";
import { BrandSpecSchema, withStarterDesigns } from "@brand-anything/core";
import { kitSlug, readSpec, setExistingLogo, writeSpec } from "@brand-anything/providers";
import { guard, kitDir, listKits, status } from "@/lib/kits";
import { decodeDataUri } from "@/lib/logo";

/** GET → every kit, newest first (the kit list page). */
export async function GET(req: Request) {
  await connection();
  const denied = guard(req);
  if (denied) return denied;
  return Response.json(await listKits());
}

/**
 * POST { spec, logo? } → saves the studio's spec as kits/<slug>/brand.json.
 * Approvals live in the kit (they are made against generated files), so the
 * kit's approvals win over whatever the browser sent. `logo` ({ data, png? },
 * data URIs) is the brand's existing logo: stored and turned into the logo
 * set when its content differs from the kit's.
 */
export async function POST(req: Request) {
  const denied = guard(req);
  if (denied) return denied;
  const body = (await req.json().catch(() => ({}))) as { spec?: unknown; logo?: { data?: string; png?: string } };
  const parsed = BrandSpecSchema.safeParse(body?.spec);
  if (!parsed.success) return Response.json({ error: "Geçersiz brand.json", issues: parsed.error.issues }, { status: 400 });
  const slug = kitSlug(parsed.data.name);
  const dir = kitDir(slug);
  // A read error must not pass for "new kit": that would wipe the approvals.
  const prev = await readSpec(dir);
  const incoming = parsed.data.existingLogo;
  const same = !!incoming && !!prev?.existingLogo?.file && prev.existingLogo.hash === incoming.hash;
  await writeSpec(dir, {
    ...parsed.data,
    existingLogo: incoming && (same ? { ...prev!.existingLogo!, spellsName: incoming.spellsName } : { ...incoming, file: "" }),
    approvals: prev?.approvals ?? {},
    // Designs are edited on the kit page. Applications new to the kit start with a mix of plain and patterned ones.
    products: withStarterDesigns({ ...parsed.data, products: prev?.products ?? parsed.data.products }, prev?.applications).products,
  });
  const bytes = decodeDataUri(body.logo?.data);
  if (incoming && !same && bytes) {
    try {
      await setExistingLogo(dir, bytes, { spellsName: incoming.spellsName, fallbackPng: decodeDataUri(body.logo?.png) });
    } catch (e) {
      return Response.json({ error: `Logo işlenemedi: ${e instanceof Error ? e.message : e}` }, { status: 422 });
    }
  }
  return Response.json(await status(slug));
}
