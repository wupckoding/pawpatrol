import { getUser } from "@/lib/auth";
import { chatSearch, resolveTarget } from "@/lib/chat";

/** Busca dentro de uma conversa: ?with=<pessoa> ou ?sala=<grupo> e &q=<texto>. */
export async function GET(req: Request) {
  const user = await getUser();
  if (!user || user.must_change_password) return new Response(null, { status: 401 });
  const url = new URL(req.url);
  const text = (url.searchParams.get("q") ?? "").trim().slice(0, 80);
  const target = await resolveTarget(user, url.searchParams.get("sala") ?? url.searchParams.get("with"));
  if (!target) return new Response(null, { status: 404 });
  return Response.json({ found: text.length < 2 ? [] : await chatSearch(user, target, text) }, { headers: { "Cache-Control": "no-store" } });
}
