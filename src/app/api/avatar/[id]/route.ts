import { z } from "zod";
import { getUser } from "@/lib/auth";
import { q } from "@/lib/db";

/** Foto de perfil de uma pessoa. Qualquer conta logada vê; o endereço muda a cada troca de foto (?v=), então pode ficar em cache. */
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getUser())) return new Response(null, { status: 403 });
  const id = z.string().uuid().safeParse((await params).id).data;
  if (!id) return new Response(null, { status: 404 });
  const [row] = await q<{ mime: string; data: Buffer }>("select mime, data from avatars where user_id = $1", [id]);
  if (!row) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(row.data), {
    headers: { "Content-Type": row.mime, "Cache-Control": "private, max-age=31536000, immutable", "Content-Disposition": "inline" },
  });
}
