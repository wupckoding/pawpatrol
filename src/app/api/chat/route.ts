import { z } from "zod";
import { getUser } from "@/lib/auth";
import { chatPeers, chatThread } from "@/lib/data";

/**
 * Conversa de quem está logado. A tela de chat chama a cada poucos segundos.
 *   ?with=<id>&after=<id da última mensagem que a tela já tem>
 * Devolve a lista de pessoas e, se `with` vier, as mensagens novas dessa conversa (que ficam marcadas como lidas).
 */
export async function GET(req: Request) {
  const user = await getUser();
  if (!user || user.must_change_password) return new Response(null, { status: 401 });
  const url = new URL(req.url);
  const peer = z.string().uuid().safeParse(url.searchParams.get("with")).data;
  const after = z.coerce.number().int().min(0).safeParse(url.searchParams.get("after") ?? 0).data ?? 0;
  const thread = peer && peer !== user.id ? await chatThread(user.id, peer, after) : null;
  return Response.json({ peers: await chatPeers(user.id), ...thread }, { headers: { "Cache-Control": "no-store" } });
}
