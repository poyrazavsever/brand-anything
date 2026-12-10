import { approve } from "@brand-anything/providers";
import { guard, kitDir, status, validSlug } from "@/lib/kits";

/** POST { jobId } → approves a logo-* or mascot-* candidate. */
export async function POST(req: Request, ctx: RouteContext<"/api/kits/[slug]/approve">) {
  const denied = guard(req);
  if (denied) return denied;
  const { slug } = await ctx.params;
  if (!validSlug(slug)) return Response.json({ error: "Geçersiz kit" }, { status: 400 });
  const { jobId } = (await req.json().catch(() => ({}))) as { jobId?: string };
  const slot = jobId?.split("-")[0];
  if (!jobId || (slot !== "logo" && slot !== "mascot")) return Response.json({ error: "jobId logo-* ya da mascot-* olmalı" }, { status: 400 });
  try {
    await approve(kitDir(slug), slot, jobId);
    return Response.json(await status(slug));
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 409 });
  }
}
