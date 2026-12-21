import { revalidatePath } from "next/cache";
import { getUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { logEvent } from "@/lib/data";

const MAX = 30 * 1024 * 1024; // 30 MB por arquivo

/**
 * Sobe um PDF (só admin). Corpo multipart com `file` e, opcional, `title`.
 * Fica numa rota (e não numa ação de formulário) porque PDFs passam do limite de 4 MB das ações.
 */
export async function POST(req: Request) {
  if (req.headers.get("sec-fetch-site") && req.headers.get("sec-fetch-site") !== "same-origin") {
    return Response.json({ error: "Pedido recusado." }, { status: 403 });
  }
  const user = await getUser();
  if (!user || user.role !== "admin" || user.must_change_password) return Response.json({ error: "Só o administrador pode subir PDFs." }, { status: 403 });
  if (Number(req.headers.get("content-length") ?? 0) > MAX + 100_000) return Response.json({ error: "Arquivo grande demais (até 30 MB)." }, { status: 413 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return Response.json({ error: "Escolha um arquivo PDF." }, { status: 400 });
  if (file.size > MAX) return Response.json({ error: "Arquivo grande demais (até 30 MB)." }, { status: 413 });
  const data = Buffer.from(await file.arrayBuffer());
  // Todo PDF começa com "%PDF-": não basta o nome terminar em .pdf.
  if (data.length < 100 || data.subarray(0, 1024).indexOf("%PDF-") < 0) return Response.json({ error: "Esse arquivo não é um PDF." }, { status: 400 });

  const filename = (file.name || "arquivo.pdf").replace(/[\u0000-\u001f"\\/]/g, "").slice(0, 150) || "arquivo.pdf";
  const given = typeof form?.get("title") === "string" ? String(form.get("title")).trim().slice(0, 120) : "";
  const title = given || filename.replace(/\.pdf$/i, "").replace(/[_-]+/g, " ").trim() || "PDF";
  const [row] = await q<{ id: number }>("insert into pdfs (title, filename, size, data, created_by) values ($1,$2,$3,$4,$5) returning id::int id", [
    title,
    /\.pdf$/i.test(filename) ? filename : `${filename}.pdf`,
    data.length,
    data,
    user.id,
  ]);
  await logEvent("pdf", user.id, null, row.id, title);
  revalidatePath("/", "layout");
  return Response.json({ id: row.id, title });
}
