import { getUser } from "@/lib/auth";
import { boardCached } from "@/lib/board";
import { chatRooms, chatThread, resolveTarget, threadKey, typingIn } from "@/lib/chat";
import { chatPeers } from "@/lib/data";

/**
 * Conversa de quem está logado. A tela de chat chama a cada poucos segundos.
 *   ?with=<id da pessoa> ou ?sala=<grupo> · &after=<id da última mensagem que a tela já tem> · &typing=1 (digitando) ou 2 (gravando)
 * Devolve as pessoas, os grupos e, se houver conversa aberta, as mensagens novas (que ficam marcadas como lidas),
 * as reações, o fixado e quem está digitando.
 */
export async function GET(req: Request) {
  const user = await getUser();
  if (!user || user.must_change_password) return new Response(null, { status: 401 });
  const url = new URL(req.url);
  const after = Math.max(0, Math.floor(Number(url.searchParams.get("after")) || 0));
  const kind = url.searchParams.get("typing");
  const target = await resolveTarget(user, url.searchParams.get("sala") ?? url.searchParams.get("with"));
  const [peers, rooms, board, thread] = await Promise.all([chatPeers(user.id), chatRooms(user), boardCached().catch(() => null), target ? chatThread(user, target, after) : null]);
  return Response.json(
    {
      peers: peers.map((p) => {
        const s = board?.players.find((x) => x.id === p.id);
        return s ? { ...p, elo: s.elo, streak: s.streak } : p;
      }),
      rooms,
      ...thread,
      ...(target ? { typing: typingIn(threadKey(user.id, target), user, kind === "1" ? 1 : kind === "2" ? 2 : 0) } : {}),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
