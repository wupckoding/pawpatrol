import { getUser } from "@/lib/auth";
import { live } from "@/lib/data";

/** Quem está trabalhando agora. A tela Ao vivo chama a cada poucos segundos. Só admin. */
export async function GET() {
  const user = await getUser();
  if (!user || user.role !== "admin" || user.must_change_password) return new Response(null, { status: 403 });
  return Response.json(await live(), { headers: { "Cache-Control": "no-store" } });
}
