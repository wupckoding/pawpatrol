import { z } from "zod";
import { getUser } from "@/lib/auth";
import { adminLinks } from "@/lib/data";

const cell = (v: unknown) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@]/.test(s)) s = "'" + s; // evita fórmulas ao abrir no Excel
  return `"${s.replace(/"/g, '""')}"`;
};

/** Exporta os links (com os mesmos filtros da tela) em CSV. Só admin. */
export async function GET(req: Request) {
  const user = await getUser();
  if (!user || user.role !== "admin") return new Response(null, { status: 403 });
  const sp = new URL(req.url).searchParams;
  const owner = z.string().uuid().safeParse(sp.get("owner")).data;
  const status = z.enum(["pending", "ok", "broken"]).safeParse(sp.get("status")).data;
  const search = (sp.get("q") || "").replace(/[\u0000-\u001f]/g, "").slice(0, 200);
  const { rows } = await adminLinks({ owner, status, search, all: true });
  const label = { pending: "Pendente", ok: "Funcionando", broken: "Quebrado" };
  const lines = [
    ["Funcionário", "Grupo", "Título", "Link", "Situação", "Verificado em", "Observação"].map(cell).join(";"),
    ...rows.map((r) =>
      [r.owner_name, r.group_name, r.title, r.url, label[r.status], r.checked_at?.toISOString() ?? "", r.note].map(cell).join(";"),
    ),
  ];
  return new Response("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="pawpatrol-links.csv"`,
    },
  });
}
