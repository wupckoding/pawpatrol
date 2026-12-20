"use server";

import { hash, verify } from "@node-rs/argon2";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { q } from "./db";
import { clientIp, createSession, destroySession, getUser, sha256, COOKIE } from "./auth";
import { ARGON, tempPassword } from "./password";
import { parseLinkLines, urlKey } from "./url";
import { lookup, type LookupHit } from "./data";
import { cookies } from "next/headers";

export type FormState = { error?: string; ok?: string; secret?: string } | null;

const PALETTE = ["#0a84ff", "#30d158", "#ff9f0a", "#bf5af2", "#ff375f", "#64d2ff", "#ffd60a", "#ac8e68"];
const uuid = z.string().uuid();

/* ───────────── helpers de autorização (toda ação revalida a sessão) ───────────── */

async function actor() {
  const user = await getUser();
  if (!user || user.must_change_password) throw new Error("Não autorizado");
  return user;
}

async function admin() {
  const user = await actor();
  if (user.role !== "admin") throw new Error("Não autorizado");
  return user;
}

/* ───────────── sessão ───────────── */

let dummyHash: Promise<string> | null = null;

export async function login(_: FormState, fd: FormData): Promise<FormState> {
  const parsed = z
    .object({ username: z.string().trim().toLowerCase().min(1).max(64), password: z.string().min(1).max(200) })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Informe usuário e senha." };
  const { username, password } = parsed.data;
  const ip = await clientIp();

  const [{ n }] = await q<{ n: number }>(
    `select count(*)::int n from login_attempts
      where not success and created_at > now() - interval '15 minutes' and (username = $1 or ip = $2)`,
    [username, ip],
  );
  if (n >= 8) return { error: "Muitas tentativas. Aguarde 15 minutos e tente de novo." };

  const [user] = await q<{ id: string; password_hash: string; active: boolean }>(
    "select id, password_hash, active from users where lower(username) = $1",
    [username],
  );
  // Verifica um hash mesmo quando o usuário não existe, para não vazar isso pelo tempo de resposta.
  dummyHash ??= hash("pawpatrol-dummy", ARGON);
  const valid = await verify(user?.password_hash ?? (await dummyHash), password).catch(() => false);
  const success = Boolean(user && user.active && valid);
  await q("insert into login_attempts (username, ip, success) values ($1,$2,$3)", [username, ip, success]);
  if (!success) return { error: "Usuário ou senha incorretos." };

  await createSession(user.id);
  await q("update users set last_seen_at = now() where id = $1", [user.id]);
  redirect("/");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}

export async function changePassword(_: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) redirect("/login");
  const parsed = z
    .object({ current: z.string().min(1).max(200), next: z.string().min(10).max(200), confirm: z.string() })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "A nova senha precisa ter pelo menos 10 caracteres." };
  const { current, next, confirm } = parsed.data;
  if (next !== confirm) return { error: "A confirmação não bate com a nova senha." };
  if (next === current) return { error: "A nova senha precisa ser diferente da atual." };

  const [row] = await q<{ password_hash: string }>("select password_hash from users where id = $1", [user.id]);
  if (!(await verify(row.password_hash, current).catch(() => false))) return { error: "Senha atual incorreta." };

  await q("update users set password_hash = $1, must_change_password = false where id = $2", [
    await hash(next, ARGON),
    user.id,
  ]);
  // Derruba as outras sessões abertas deste usuário.
  const token = (await cookies()).get(COOKIE)?.value ?? "";
  await q("delete from sessions where user_id = $1 and token_hash <> $2", [user.id, sha256(token)]);
  if (user.must_change_password) redirect("/");
  return { ok: "Senha alterada." };
}

/* ───────────── links (funcionário) ───────────── */

export async function markLink(id: string, status: "pending" | "ok" | "broken", note?: string) {
  const user = await actor();
  const p = z
    .object({ id: uuid, status: z.enum(["pending", "ok", "broken"]), note: z.string().trim().max(500).optional() })
    .parse({ id, status, note });
  const rows = await q<{ prev: string }>(
    `with old as (select id, status from links where id = $3 for update)
     update links set status = $1,
            note = case when $1 = 'pending' then null else coalesce($2, note) end,
            checked_at = case when $1 = 'pending' then null else now() end
       from old
      where links.id = old.id and (links.owner_id = $4 or $5) returning old.status as prev`,
    [p.status, p.note || null, p.id, user.id, user.role === "admin"],
  );
  if (rows.length && p.status !== "pending" && rows[0].prev !== p.status) {
    await q("insert into checks (link_id, user_id, status) values ($1,$2,$3)", [p.id, user.id, p.status]);
  }
  revalidatePath("/", "layout");
}

/* ───────────── admin: equipe ───────────── */

export async function createUser(_: FormState, fd: FormData): Promise<FormState> {
  await admin();
  const parsed = z
    .object({
      name: z.string().trim().min(2).max(60),
      username: z.string().trim().toLowerCase().regex(/^[a-z0-9._-]{3,32}$/),
      role: z.enum(["member", "admin"]),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Nome (2+ letras) e usuário (3–32: letras, números, . _ -) são obrigatórios." };
  const { name, username, role } = parsed.data;
  const [{ n }] = await q<{ n: number }>("select count(*)::int n from users");
  const password = tempPassword();
  const rows = await q(
    `insert into users (name, username, password_hash, role, color)
     values ($1,$2,$3,$4,$5) on conflict do nothing returning id`,
    [name, username, await hash(password, ARGON), role, PALETTE[n % PALETTE.length]],
  );
  if (!rows.length) return { error: "Já existe alguém com esse usuário." };
  revalidatePath("/", "layout");
  return { ok: `Conta de ${name} criada. Usuário: ${username}`, secret: password };
}

export async function resetPassword(userId: string): Promise<FormState> {
  await admin();
  const id = uuid.parse(userId);
  const password = tempPassword();
  await q("update users set password_hash = $1, must_change_password = true where id = $2", [
    await hash(password, ARGON),
    id,
  ]);
  await q("delete from sessions where user_id = $1", [id]);
  return { ok: "Senha provisória gerada.", secret: password };
}

export async function setActive(userId: string, active: boolean) {
  const me = await admin();
  const id = uuid.parse(userId);
  if (id === me.id) throw new Error("Você não pode desativar a própria conta.");
  await q("update users set active = $1 where id = $2", [active, id]);
  if (!active) await q("delete from sessions where user_id = $1", [id]);
  revalidatePath("/", "layout");
}

/* ───────────── admin: links ───────────── */

export async function importLinks(_: FormState, fd: FormData): Promise<FormState> {
  const me = await admin();
  const parsed = z
    .object({ owner: uuid, group: z.string().trim().min(1).max(60), text: z.string().min(1).max(400_000) })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Escolha o funcionário, dê um nome ao grupo e cole ao menos um link." };
  const { owner, group, text } = parsed.data;
  const { items, invalid } = parseLinkLines(text);
  if (!items.length) return { error: "Nenhum link válido encontrado no texto." };
  if (items.length > 5000) return { error: "Máximo de 5.000 links por envio." };

  const [g] = await q<{ id: string }>(
    `insert into groups (name, owner_id) values ($1, $2)
     on conflict (owner_id, lower(name)) do update set name = groups.name returning id`,
    [group, owner],
  );
  const added = await q(
    `insert into links (url, url_key, title, group_id, owner_id, created_by)
     select t.url, t.url_key, t.title, $4::uuid, $5::uuid, $6::uuid
       from unnest($1::text[], $2::text[], $3::text[]) with ordinality as t(url, url_key, title, ord)
      order by t.ord
     on conflict (group_id, url_key) do nothing returning id`,
    [items.map((i) => i.url), items.map((i) => i.key), items.map((i) => i.title), g.id, owner, me.id],
  );
  revalidatePath("/", "layout");
  const dup = items.length - added.length;
  return {
    ok:
      `${added.length} link(s) adicionados ao grupo “${group}”.` +
      (dup ? ` ${dup} já existiam.` : "") +
      (invalid ? ` ${invalid} linha(s) inválidas ignoradas.` : ""),
  };
}

export async function deleteLink(id: string) {
  await admin();
  await q("delete from links where id = $1", [uuid.parse(id)]);
  revalidatePath("/", "layout");
}

/** Nova rodada: volta os links para "pendente" (o histórico de verificações é mantido). */
export async function resetRound(owner: string | null) {
  await admin();
  const id = owner ? uuid.parse(owner) : null;
  await q(
    `update links set status = 'pending', note = null, checked_at = null
      where status <> 'pending' and ($1::uuid is null or owner_id = $1)`,
    [id],
  );
  revalidatePath("/", "layout");
}

/* ───────────── admin: de quem é este link? ───────────── */

export async function findOwner(query: string): Promise<LookupHit[]> {
  await admin();
  const text = z.string().trim().min(2).max(2048).safeParse(query);
  if (!text.success) return [];
  return lookup(urlKey(text.data) ?? "", text.data.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/+$/, ""));
}

/* ───────────── admin: chaves de API (integração com outro painel) ───────────── */

export async function createApiKey(_: FormState, fd: FormData): Promise<FormState> {
  const me = await admin();
  const name = z.string().trim().min(2).max(60).safeParse(fd.get("name"));
  if (!name.success) return { error: "Dê um nome para a chave (ex.: Painel de vendas)." };
  const key = "pp_" + randomBytes(32).toString("base64url");
  await q("insert into api_keys (name, key_hash, created_by) values ($1,$2,$3)", [name.data, sha256(key), me.id]);
  revalidatePath("/settings");
  return { ok: "Chave criada. Copie agora — ela não será mostrada de novo.", secret: key };
}

export async function revokeApiKey(id: string) {
  await admin();
  await q("delete from api_keys where id = $1", [uuid.parse(id)]);
  revalidatePath("/settings");
}
