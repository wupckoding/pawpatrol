import { z } from "zod";
import { getUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { serveBytes } from "@/lib/serve";

/** Imagem de uma figurinha. Qualquer conta logada. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user) return new Response(null, { status: 403 });
  const id = z.coerce.number().int().positive().safeParse((await params).id).data;
  if (!id) return new Response(null, { status: 404 });
  const [row] = await q<{ mime: string; data: Buffer }>("select mime, data from stickers where id = $1", [id]);
  if (!row) return new Response(null, { status: 404 });
  return serveBytes(req, row.mime, row.data);
}
