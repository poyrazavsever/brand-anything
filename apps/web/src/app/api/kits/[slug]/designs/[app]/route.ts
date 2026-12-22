import { ProductEditSchema } from "@brand-anything/core";
import { previewDesign, removeDesign, saveDesigns } from "@brand-anything/providers";
import { changeDesigns, guard, kitDir, status, validSlug } from "@/lib/kits";

type Ctx = RouteContext<"/api/kits/[slug]/designs/[app]">;

async function open(req: Request, ctx: Ctx) {
  const denied = guard(req);
  if (denied) return { denied };
  const { slug, app } = await ctx.params;
  if (!validSlug(slug)) return { denied: Response.json({ error: "Geçersiz kit" }, { status: 400 }) };
  return { slug, app, body: (await req.json().catch(() => ({}))) as { edit?: unknown; designs?: unknown; index?: unknown } };
}
const failed = (e: unknown) => Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 409 });

/** POST { edit } → the design's print pages as PNG data URIs. Saves nothing, costs nothing. */
export async function POST(req: Request, ctx: Ctx) {
  const o = await open(req, ctx);
  if (o.denied) return o.denied;
  const edit = ProductEditSchema.safeParse(o.body.edit);
  if (!edit.success) return Response.json({ error: "Geçersiz tasarım" }, { status: 400 });
  try {
    const pages = await previewDesign(kitDir(o.slug), o.app, edit.data);
    return Response.json({ pages: pages.map((p) => ({ name: p.name, src: `data:image/png;base64,${p.png.toString("base64")}` })) });
  } catch (e) {
    return failed(e);
  }
}

/** PUT { designs } → saves the product's designs and renders their print files (local, no credits). */
export async function PUT(req: Request, ctx: Ctx) {
  const o = await open(req, ctx);
  if (o.denied) return o.denied;
  try {
    await changeDesigns(o.slug, (dir) => saveDesigns(dir, o.app, o.body.designs));
    return Response.json(await status(o.slug));
  } catch (e) {
    return failed(e);
  }
}

/** DELETE { index } → removes one design; the others keep their mockups. */
export async function DELETE(req: Request, ctx: Ctx) {
  const o = await open(req, ctx);
  if (o.denied) return o.denied;
  if (!Number.isInteger(o.body.index)) return Response.json({ error: "Hangi tasarım?" }, { status: 400 });
  try {
    await changeDesigns(o.slug, (dir) => removeDesign(dir, o.app, o.body.index as number));
    return Response.json(await status(o.slug));
  } catch (e) {
    return failed(e);
  }
}
