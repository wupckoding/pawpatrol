import { getUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { celebrate } from "@/lib/board";
import { chatUnread } from "@/lib/chat";
import { inbox, touch, workState } from "@/lib/data";

// O navegador chama a cada 15 s enquanto o painel está aberto e diz há quantos segundos a pessoa não mexe.
//   - sempre: marca que o painel está aberto (ping_at), para a tela Ao vivo;
//   - se mexeu nos últimos 5 minutos: conta presença (no máximo 1 minuto ativo a cada 55 s);
//   - devolve os avisos novos (id maior que `since`) para o sino tocar.
export async function POST(req: Request) {
  // Só aceita chamadas feitas pelo próprio painel.
  if (req.headers.get("sec-fetch-site") && req.headers.get("sec-fetch-site") !== "same-origin") {
    return new Response(null, { status: 403 });
  }
  const user = await getUser();
  if (!user) return new Response(null, { status: 401 });
  const body = (await req.json().catch(() => null)) as { idle?: unknown; since?: unknown; chat?: unknown } | null;
  const idle = typeof body?.idle === "number" && body.idle >= 0 ? body.idle : 0;
  const since = typeof body?.since === "number" && Number.isSafeInteger(body.since) ? body.since : null;
  await q("update users set ping_at = now() where id = $1", [user.id]);
  if (idle < 300) await touch(user.id);
  // Na primeira chamada (since nulo) só interessa a contagem: nada é "novo" ainda.
  const chatSince = typeof body?.chat === "number" && Number.isSafeInteger(body.chat) ? body.chat : null;
  await celebrate(); // no máximo a cada 15 s: pega o que a última verificação deixou para trás
  const [box, chat, work] = await Promise.all([inbox(user, 5, since ?? 2147483647), chatUnread(user, chatSince ?? 2147483647), workState()]);
  return Response.json({ unread: box.unread, last: box.last, fresh: box.items, chat, work: work.on }, { headers: { "Cache-Control": "no-store" } });
}
