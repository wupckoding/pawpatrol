import { q } from "@/lib/db";

/** Rota de saúde para o Docker: responde 200 só se o banco também responde. */
export async function GET() {
  try {
    await q("select 1");
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
