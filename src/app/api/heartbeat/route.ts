import { getUser } from "@/lib/auth";
import { touch } from "@/lib/data";

// O navegador chama a cada minuto enquanto houve uso recente (mouse, teclado ou toque).
// Cada chamada aceita soma 1 minuto ativo no dia; o intervalo mínimo evita contar duas abas.
export async function POST(req: Request) {
  // Só aceita chamadas feitas pelo próprio painel.
  if (req.headers.get("sec-fetch-site") && req.headers.get("sec-fetch-site") !== "same-origin") {
    return new Response(null, { status: 403 });
  }
  const user = await getUser();
  if (!user) return new Response(null, { status: 401 });
  await touch(user.id);
  return new Response(null, { status: 204 });
}
