import { connection } from "next/server";
import { guard, status, validSlug } from "@/lib/kits";

/** GET → plan, per-job state, pending approvals and the current run. The studio polls this. */
export async function GET(req: Request, ctx: RouteContext<"/api/kits/[slug]">) {
  await connection();
  const denied = guard(req);
  if (denied) return denied;
  const { slug } = await ctx.params;
  if (!validSlug(slug)) return Response.json({ error: "Geçersiz kit" }, { status: 400 });
  const s = await status(slug);
  return s ? Response.json(s) : Response.json({ error: "Kit yok" }, { status: 404 });
}
