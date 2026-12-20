import { getUser } from "@/lib/auth";
import { q, TZ } from "@/lib/db";

// O navegador chama a cada minuto, só com a aba visível e com uso recente (mouse/teclado).
// Cada chamada aceita soma 1 minuto ativo no dia; o filtro de 50s evita contar duas abas.
export async function POST() {
  const user = await getUser();
  if (!user) return new Response(null, { status: 401 });
  await q(
    `with u as (
       update users set last_seen_at = now()
        where id = $1 and (last_seen_at is null or last_seen_at < now() - interval '50 seconds')
        returning id)
     insert into activity_days (user_id, day, active_minutes)
     select id, (now() at time zone $2)::date, 1 from u
     on conflict (user_id, day) do update set active_minutes = activity_days.active_minutes + 1`,
    [user.id, TZ],
  );
  return new Response(null, { status: 204 });
}
