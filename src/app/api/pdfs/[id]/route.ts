import { z } from "zod";
import { getUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { serveBytes } from "@/lib/serve";

/** Abre um PDF no navegador; com ?baixar=1, baixa. Qualquer conta logada. */
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  if (!user || user.must_change_password) return new Response(null, { status: 403 });
  const id = z.coerce.number().int().positive().safeParse((await params).id).data;
  if (!id) return new Response(null, { status: 404 });
  const [row] = await q<{ filename: string; data: Buffer }>("select filename, data from pdfs where id = $1", [id]);
  if (!row) return new Response(null, { status: 404 });
  const download = new URL(req.url).searchParams.has("baixar");
  // O nome vai nas duas formas: ASCII simples e UTF-8 (para acentos).
  const ascii = row.filename.replace(/[^\x20-\x7e]/g, "_");
  const disposition = `${download ? "attachment" : "inline"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(row.filename)}`;
  return serveBytes(req, "application/pdf", row.data, disposition);
}
