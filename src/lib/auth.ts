import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import { AVATAR, q } from "./db";

export const COOKIE = "pp_session";
const SESSION_DAYS = 14;

export type User = {
  id: string;
  name: string;
  username: string;
  role: "admin" | "member";
  color: string;
  avatar: string | null;
  bio: string | null;
  must_change_password: boolean;
};

export const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");

export async function clientIp() {
  const h = await headers();
  // O Caddy acrescenta o IP real no fim da lista; o começo pode ser forjado pelo cliente.
  return (h.get("x-forwarded-for")?.split(",").pop() || h.get("x-real-ip") || "local").trim().slice(0, 64);
}

export async function createSession(userId: string) {
  const token = randomBytes(32).toString("base64url");
  const h = await headers();
  const expires = new Date(Date.now() + SESSION_DAYS * 864e5);
  // No banco fica só o hash: um vazamento do banco não entrega sessões válidas.
  await q(
    "insert into sessions (token_hash, user_id, expires_at, ip, user_agent) values ($1,$2,$3,$4,$5)",
    [sha256(token), userId, expires, await clientIp(), (h.get("user-agent") || "").slice(0, 300)],
  );
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false",
    path: "/",
    expires,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await q("delete from sessions where token_hash = $1", [sha256(token)]);
  jar.delete(COOKIE);
}

export const getUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const rows = await q<User>(
    `select u.id, u.name, u.username, u.role, u.color, u.bio, ${AVATAR("u")} avatar, u.must_change_password
       from sessions s join users u on u.id = s.user_id
      where s.token_hash = $1 and s.expires_at > now() and u.active`,
    [sha256(token)],
  );
  return rows[0] ?? null;
});

/** Para páginas: exige login (e troca de senha concluída). */
export async function requireUser(opts: { allowPasswordChange?: boolean } = {}) {
  const user = await getUser();
  if (!user) redirect("/login");
  if (user.must_change_password && !opts.allowPasswordChange) redirect("/trocar-senha");
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "admin") redirect("/");
  return user;
}
