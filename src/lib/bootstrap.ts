import { hash } from "@node-rs/argon2";
import { pool } from "./db";
import { SCHEMA } from "./schema";
import { ARGON } from "./password";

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
    if (!password || password.length < 10) {
      console.warn("[pawpatrol] ADMIN_PASSWORD ausente ou curta (<10); admin inicial não criado.");
      return;
    }
    await pool.query(
      `insert into users (name, username, password_hash, role, color, must_change_password)
       values ($1, $2, $3, 'admin', '#ff9f0a', true) on conflict do nothing`,
      ["Admin", username, await hash(password, ARGON)],
    );
    console.log(`[pawpatrol] admin inicial criado: ${username}`);
  }
  await pool.query("delete from sessions where expires_at < now()");
  await pool.query("delete from login_attempts where created_at < now() - interval '7 days'");
}
