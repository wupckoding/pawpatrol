import { hash } from "@node-rs/argon2";
import { pool } from "./db";
import { SCHEMA } from "./schema";
import { ARGON } from "./password";

/** Limpeza periódica: sessões vencidas e tentativas de login antigas. */
export async function cleanup() {
  await pool.query("delete from sessions where expires_at < now()");
  await pool.query("delete from login_attempts where created_at < now() - interval '2 days'");
  // Prints já avaliados perdem a imagem depois de 30 dias; o registro fica, porque vale pontos no ranking.
  await pool.query("update proofs set data = null where review <> 'pending' and data is not null and created_at < now() - interval '30 days'");
}

export async function bootstrap() {
  await pool.query(SCHEMA);
  if (process.env.SEED_DEMO === "true") {
    const { seedDemo } = await import("./demo");
    await seedDemo();
  }
  const { rows } = await pool.query("select 1 from users where role = 'admin' limit 1");
  if (rows.length === 0) {
    const username = (process.env.ADMIN_USERNAME || "admin").trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    if (!password || password.length < 10 || /TROQUE/i.test(password)) {
      console.warn("[pawpatrol] ADMIN_PASSWORD ausente, curta (<10) ou ainda com o valor de exemplo; admin inicial NÃO criado.");
      return;
    }
    await pool.query(
      `insert into users (name, username, password_hash, role, color, must_change_password)
       values ($1, $2, $3, 'admin', '#ff9f0a', true) on conflict do nothing`,
      ["Admin", username, await hash(password, ARGON)],
    );
    console.log(`[pawpatrol] admin inicial criado: ${username}`);
  }
  await cleanup();
  const g = globalThis as unknown as { __ppCleanup?: NodeJS.Timeout };
  g.__ppCleanup ??= setInterval(() => cleanup().catch(() => {}), 6 * 3600_000).unref();
}
