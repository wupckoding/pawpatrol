import { z } from "zod";
import { getUser } from "@/lib/auth";
import { messageTarget } from "@/lib/chat";
import { q } from "@/lib/db";
import { serveBytes } from "@/lib/serve";

/** Foto, áudio, figurinha ou arquivo de uma mensagem. Só abre para quem participa da conversa. Aceita Range (o Safari exige para áudio). */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return new Response(null, { status: 403 });
  const id = z.coerce.number().int().positive().safeParse((await params).id).data;
  if (!id || !(await messageTarget(user, id))) return new Response(null, { status: 404 });
  const [row] = await q<{ kind: string; mime: string; data: Buffer; body: string | null }>("select kind, mime, data, body from messages where id = $1 and data is not null", [id]);
  if (!row) return new Response(null, { status: 404 });
  if (row.kind !== "file") return serveBytes(req, row.mime, row.data);

  // Arquivo: PDF abre no navegador; qualquer outro tipo é baixado, nunca executado na página.
  const name = row.body || "arquivo";
  const pdf = row.mime === "application/pdf";
  const ascii = name.replace(/[^\x20-\x7e]/g, "_");
  return serveBytes(req, pdf ? "application/pdf" : "application/octet-stream", row.data, `${pdf ? "inline" : "attachment"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name)}`);
}
