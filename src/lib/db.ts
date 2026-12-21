import "server-only";
import { Pool } from "pg";

const g = globalThis as unknown as { __ppPool?: Pool };

export const pool =
  g.__ppPool ??
  (g.__ppPool = new Pool({
    ...(process.env.DATABASE_URL ? { connectionString: process.env.DATABASE_URL } : {}),
    max: 10,
    idleTimeoutMillis: 30_000,
  }));

/** Consulta parametrizada — nunca concatene valores no SQL. */
export async function q<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const res = await pool.query(text, params);
  return res.rows as T[];
}

export const TZ = process.env.APP_TZ || "America/Sao_Paulo";

/** Endereço da foto de perfil (ou null), como expressão SQL sobre a tabela users com o apelido `a`. */
export const AVATAR = (a: string) =>
  `case when ${a}.avatar_at is not null then '/api/avatar/' || ${a}.id || '?v=' || extract(epoch from ${a}.avatar_at)::bigint end`;
