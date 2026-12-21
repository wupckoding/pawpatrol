import { z } from "zod";
import { getUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { serveBytes } from "@/lib/serve";

/** Foto ou áudio de uma mensagem. Só quem enviou ou recebeu consegue abrir. Aceita Range (o Safari exige para áudio). */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return new Response(null, { status: 403 });
  const id = z.coerce.number().int().positive().safeParse((await params).id).data;
  if (!id) return new Response(null, { status: 404 });
  const [row] = await q<{ mime: string; data: Buffer }>(
    "select mime, data from messages where id = $1 and data is not null and (from_id = $2 or to_id = $2)",
    [id, user.id],
  );
  if (!row) return new Response(null, { status: 404 });

  return serveBytes(req, row.mime, row.data);
}
