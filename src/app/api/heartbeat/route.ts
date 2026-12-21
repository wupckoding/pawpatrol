import { getUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { touch } from "@/lib/data";

// O navegador chama a cada 20 s enquanto o painel está aberto e diz há quantos segundos a pessoa não mexe.
//   - sempre: marca que o painel está aberto (ping_at), para a tela Ao vivo;
//   - se mexeu nos últimos 5 minutos: conta presença (no máximo 1 minuto ativo a cada 55 s).
export async function POST(req: Request) {
  // Só aceita chamadas feitas pelo próprio painel.
  if (req.headers.get("sec-fetch-site") && req.headers.get("sec-fetch-site") !== "same-origin") {
    return new Response(null, { status: 403 });
  }
  const user = await getUser();
  if (!user) return new Response(null, { status: 401 });
  const body = (await req.json().catch(() => null)) as { idle?: unknown } | null;
  const idle = typeof body?.idle === "number" && body.idle >= 0 ? body.idle : 0;
  await q("update users set ping_at = now() where id = $1", [user.id]);
  if (idle < 300) await touch(user.id);
  return new Response(null, { status: 204 });
}
