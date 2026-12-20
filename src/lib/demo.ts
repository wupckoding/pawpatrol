import { hash } from "@node-rs/argon2";
import { pool, TZ } from "./db";
import { ARGON } from "./password";
import { urlKey } from "./url";

/**
 * Dados de demonstração — só rodam com SEED_DEMO=true e com o banco vazio.
 * NUNCA ligue em produção: as senhas abaixo são públicas.
 */
export const DEMO = {
  admin: { username: "admin", password: "PawPatrol-Admin-1" },
  member: { username: "maria", password: "PawPatrol-Func-1" },
};

const TEAM = [
  { name: "Maria Souza", username: "maria", color: "#30d158", pace: 0.75 },
  { name: "João Pereira", username: "joao", color: "#ff9f0a", pace: 0.55 },
  { name: "Ana Lima", username: "ana", color: "#bf5af2", pace: 0.9 },
  { name: "Carlos Mendes", username: "carlos", color: "#64d2ff", pace: 0.3 },
  { name: "Bia Rocha", username: "bia", color: "#ff375f", pace: 0 },
];
const SITES = ["loja", "blog", "ajuda", "app", "promo", "parceiros"];

export async function seedDemo() {
  const { rows } = await pool.query("select 1 from users limit 1");
  if (rows.length) return;

  const adminHash = await hash(DEMO.admin.password, ARGON);
  const memberHash = await hash(DEMO.member.password, ARGON);
  const admin = await pool.query(
    `insert into users (name, username, password_hash, role, color, must_change_password, last_seen_at)
     values ('Admin Demo', $1, $2, 'admin', '#ff9f0a', false, now()) returning id`,
    [DEMO.admin.username, adminHash],
  );
  const adminId = admin.rows[0].id;

  for (const [u, person] of TEAM.entries()) {
    const seen = person.pace === 0 ? null : u < 2 ? "now()" : `now() - interval '${u * 47} minutes'`;
    const user = await pool.query(
      `insert into users (name, username, password_hash, role, color, must_change_password, last_seen_at)
       values ($1, $2, $3, 'member', $4, false, ${seen ?? "null"}) returning id`,
      [person.name, person.username, memberHash, person.color],
    );
    const userId = user.rows[0].id;

    for (let g = 1; g <= 3; g++) {
      const group = await pool.query("insert into groups (name, owner_id) values ($1, $2) returning id", [
        `Grupo ${String(g).padStart(2, "0")}`,
        userId,
      ]);
      const site = SITES[(u + g) % SITES.length];
      for (let i = 1; i <= 8; i++) {
        const url = `https://${site}.exemplo.com/${person.username}/g${g}/pagina-${i}`;
        const n = (g - 1) * 8 + i; // 1..24
        const done = n <= Math.round(24 * person.pace);
        const status = !done ? "pending" : n % 7 === 0 ? "broken" : "ok";
        const daysAgo = done ? (n * 3 + u) % 7 : 0;
        const link = await pool.query(
          `insert into links (url, url_key, title, group_id, owner_id, created_by, status, note, checked_at)
           values ($1, $2, $3, $4, $5, $6, $7, $8, ${done ? `now() - interval '${daysAgo} days'` : "null"}) returning id`,
          [url, urlKey(url), `Página ${site} ${n}`, group.rows[0].id, userId, adminId, status, status === "broken" ? "Erro 404" : null],
        );
        if (done) {
          await pool.query(
            `insert into checks (link_id, user_id, status, created_at) values ($1, $2, $3, now() - interval '${daysAgo} days')`,
            [link.rows[0].id, userId, status],
          );
        }
      }
    }
    if (person.pace > 0) {
      await pool.query(
        `insert into activity_days (user_id, day, active_minutes)
         select $1, (now() at time zone $2)::date - d, $3 - d * 9 from generate_series(0, 6) d`,
        [userId, TZ, Math.round(40 + person.pace * 180)],
      );
    }
  }
  console.log("[pawpatrol] dados de demonstração criados (SEED_DEMO=true)");
}
