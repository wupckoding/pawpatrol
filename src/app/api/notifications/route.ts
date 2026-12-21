import { getUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { inbox } from "@/lib/data";

/** Lista os avisos de quem está logado e marca todos como vistos (o sino chama ao abrir). */
export async function POST(req: Request) {
  if (req.headers.get("sec-fetch-site") && req.headers.get("sec-fetch-site") !== "same-origin") {
    return new Response(null, { status: 403 });
  }
  const user = await getUser();
  if (!user) return new Response(null, { status: 401 });
  const box = await inbox(user, 20);
  if (box.last > box.seen) await q("update users set notif_seen = $2 where id = $1", [user.id, box.last]);
  return Response.json(box, { headers: { "Cache-Control": "no-store" } });
}
