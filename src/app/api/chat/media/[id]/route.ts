import { z } from "zod";
import { getUser } from "@/lib/auth";
import { q } from "@/lib/db";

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

  const total = row.data.length;
  const headers: Record<string, string> = {
    "Content-Type": row.mime,
    "Cache-Control": "private, max-age=31536000, immutable",
    "Content-Disposition": "inline",
    "Accept-Ranges": "bytes",
  };
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (range && (range[1] || range[2])) {
    const start = range[1] ? Number(range[1]) : Math.max(0, total - Number(range[2]));
    const end = range[1] && range[2] ? Math.min(Number(range[2]), total - 1) : total - 1;
    if (start > end || start >= total) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
    return new Response(new Uint8Array(row.data.subarray(start, end + 1)), {
      status: 206,
      headers: { ...headers, "Content-Range": `bytes ${start}-${end}/${total}` },
    });
  }
  return new Response(new Uint8Array(row.data), { headers });
}
