import { BrandSpecSchema } from "@brand-anything/core";
import { kitSlug, readSpec, writeSpec } from "@brand-anything/providers";
import { guard, kitDir, status } from "@/lib/kits";

/**
 * POST { spec } → saves the studio's spec as kits/<slug>/brand.json.
 * Approvals live in the kit (they are made against generated files), so the
 * kit's approvals win over whatever the browser sent.
 */
export async function POST(req: Request) {
  const denied = guard(req);
  if (denied) return denied;
  const parsed = BrandSpecSchema.safeParse((await req.json().catch(() => ({})))?.spec);
  if (!parsed.success) return Response.json({ error: "Geçersiz brand.json", issues: parsed.error.issues }, { status: 400 });
  const slug = kitSlug(parsed.data.name);
  const prev = await readSpec(kitDir(slug)).catch(() => undefined);
  await writeSpec(kitDir(slug), { ...parsed.data, approvals: prev?.approvals ?? {} });
  return Response.json(await status(slug));
}
