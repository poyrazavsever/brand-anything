import { connection } from "next/server";
import { BrandSpecSchema } from "@brand-anything/core";
import { kitSlug, readSpec, writeSpec } from "@brand-anything/providers";
import { guard, kitDir, listKits, status } from "@/lib/kits";

/** GET → every kit, newest first (the kit list page). */
export async function GET(req: Request) {
  await connection();
  const denied = guard(req);
  if (denied) return denied;
  return Response.json(await listKits());
}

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
  // A read error must not pass for "new kit": that would wipe the approvals.
  const prev = await readSpec(kitDir(slug));
  await writeSpec(kitDir(slug), { ...parsed.data, approvals: prev?.approvals ?? {} });
  return Response.json(await status(slug));
}
