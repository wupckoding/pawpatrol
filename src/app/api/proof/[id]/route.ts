import { z } from "zod";
import { getUser } from "@/lib/auth";
import { q } from "@/lib/db";

/** Imagem de um print enviado como prova. Só admin. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user || user.role !== "admin" || user.must_change_password) return new Response(null, { status: 403 });
  const id = z.string().uuid().safeParse((await params).id).data;
  if (!id) return new Response(null, { status: 404 });
  const [row] = await q<{ mime: string; data: Buffer }>("select mime, data from proofs where id = $1 and data is not null", [id]);
  if (!row) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(row.data), {
    headers: { "Content-Type": row.mime, "Cache-Control": "private, max-age=3600", "Content-Disposition": "inline" },
  });
}
