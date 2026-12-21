import { getUser } from "@/lib/auth";
import { messageTarget, resolveTarget, threadKey } from "@/lib/chat";
import { q } from "@/lib/db";

const MAX = 10 * 1024 * 1024; // 10 MB por arquivo

/**
 * Envia um arquivo (PDF, planilha, zip…) numa conversa. Corpo multipart: `to` (pessoa ou grupo), `file` e, opcional, `reply`.
 * Fica numa rota porque arquivos passam do limite de 4 MB das ações de formulário.
 */
export async function POST(req: Request) {
  if (req.headers.get("sec-fetch-site") && req.headers.get("sec-fetch-site") !== "same-origin") return Response.json({ error: "Pedido recusado." }, { status: 403 });
  const user = await getUser();
  if (!user || user.must_change_password) return Response.json({ error: "Entre de novo no painel." }, { status: 401 });
  if (Number(req.headers.get("content-length") ?? 0) > MAX + 100_000) return Response.json({ error: "Arquivo grande demais (até 10 MB)." }, { status: 413 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const target = await resolveTarget(user, form?.get("to"));
  if (!target) return Response.json({ error: "Essa conversa não existe mais." }, { status: 404 });
  if (!(file instanceof File) || file.size === 0) return Response.json({ error: "Escolha um arquivo." }, { status: 400 });
  if (file.size > MAX) return Response.json({ error: "Arquivo grande demais (até 10 MB)." }, { status: 413 });
  const [{ n }] = await q<{ n: number }>("select count(*)::int n from messages where from_id = $1 and created_at > now() - interval '1 minute'", [user.id]);
  if (n >= 40) return Response.json({ error: "Muitas mensagens em pouco tempo. Espere um instante." }, { status: 429 });

  const replyId = Math.floor(Number(form?.get("reply")) || 0);
  const quoted = replyId > 0 ? await messageTarget(user, replyId) : null;
  const reply = quoted && threadKey(user.id, quoted) === threadKey(user.id, target) ? replyId : null;
  const name = (file.name || "arquivo").replace(/[\u0000-\u001f"\\/]/g, "").slice(0, 150) || "arquivo";
  const mime = /^[\w.+-]+\/[\w.+-]+$/.test(file.type) ? file.type.toLowerCase() : "application/octet-stream";
  const [row] = await q<{ id: number }>("insert into messages (from_id, to_id, room, kind, body, mime, data, reply_to) values ($1,$2,$3,'file',$4,$5,$6,$7) returning id::int id", [
    user.id,
    target.peer ?? null,
    target.room ?? null,
    name,
    mime,
    Buffer.from(await file.arrayBuffer()),
    reply,
  ]);
  return Response.json({ id: row.id });
}
