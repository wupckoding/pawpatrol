import { z } from "zod";
import { getUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { serveBytes } from "@/lib/serve";

/** Foto (/api/notice/<id>/image) ou áudio (/api/notice/<id>/audio) de um aviso. Qualquer conta logada vê. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string; kind: string }> }) {
  if (!(await getUser())) return new Response(null, { status: 403 });
  const { id: rawId, kind } = await params;
  const id = z.coerce.number().int().positive().safeParse(rawId).data;
  if (!id || (kind !== "image" && kind !== "audio")) return new Response(null, { status: 404 });
  const [row] = await q<{ mime: string | null; data: Buffer | null }>(
    kind === "image" ? "select image_mime mime, image data from notices where id = $1" : "select audio_mime mime, audio data from notices where id = $1",
    [id],
  );
  if (!row?.mime || !row.data) return new Response(null, { status: 404 });
  return serveBytes(req, row.mime, row.data);
}
