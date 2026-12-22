import { guard, startRun, validSlug } from "@/lib/kits";

/** POST { only?, force? } → starts generating (spends credits). Returns at once; poll the kit. */
export async function POST(req: Request, ctx: RouteContext<"/api/kits/[slug]/run">) {
  const denied = guard(req);
  if (denied) return denied;
  const { slug } = await ctx.params;
  if (!validSlug(slug)) return Response.json({ error: "Geçersiz kit" }, { status: 400 });
  const body = (await req.json().catch(() => ({}))) as { only?: unknown; force?: unknown };
  const only = Array.isArray(body.only) ? body.only.filter((x): x is string => typeof x === "string") : undefined;
  try {
    return Response.json(await startRun(slug, { only, force: body.force === true }), { status: 202 });
  } catch (e) {
    return Response.json({ error: e instanceof Error ? e.message : String(e) }, { status: 409 });
  }
}
