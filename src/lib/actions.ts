"use server";

import { hash, verify } from "@node-rs/argon2";
import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { celebrate } from "./board";
import { messageTarget, resolveTarget, threadKey } from "./chat";
import { q, TZ } from "./db";
import { clientIp, createSession, destroySession, getUser, sha256, COOKIE } from "./auth";
import { ARGON, tempPassword } from "./password";
import { parseLinkLines, urlKey, urlKeyNoQuery } from "./url";
import { deleteAssigned, logEvent, lookup, rules, touch, type LookupHit } from "./data";

export type FormState = { error?: string; ok?: string; secret?: string } | null;

const PALETTE = ["#0a84ff", "#30d158", "#ff9f0a", "#bf5af2", "#ff375f", "#64d2ff", "#5e5ce6", "#ffd60a", "#ac8e68", "#ff453a"];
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

  // O limite vale por (usuário + IP), contando só os erros depois do último acerto, e por IP sozinho
  // com folga maior. Assim um estranho não consegue travar a conta de outra pessoa a partir de outro lugar.
  const [limit] = await q<{ pair: number; ip: number }>(
    `select
       count(*) filter (where username = $1 and created_at > coalesce(
         (select max(created_at) from login_attempts where username = $1 and ip = $2 and success), '-infinity'))::int pair,
       count(*)::int ip
     from login_attempts
     where not success and ip = $2 and created_at > now() - interval '15 minutes'`,
    [username, ip],
  );
  if (limit.pair >= 8 || limit.ip >= 40) return { error: "Muitas tentativas. Aguarde 15 minutos e tente de novo." };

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

function weakPassword(pw: string, username: string): string | null {
  if (pw.trim().length < 10) return "A nova senha precisa ter pelo menos 10 caracteres.";
  if (new Set(pw).size < 5) return "Use uma senha menos repetitiva (pelo menos 5 caracteres diferentes).";
  if (pw.toLowerCase().includes(username.toLowerCase())) return "A senha não pode conter o seu usuário.";
  return null;
}

export async function changePassword(_: FormState, fd: FormData): Promise<FormState> {
  const user = await getUser();
  if (!user) redirect("/login");
  const parsed = z
    .object({ current: z.string().min(1).max(200), next: z.string().min(1).max(200), confirm: z.string() })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Preencha os três campos." };
  const { current, next, confirm } = parsed.data;
  const weak = weakPassword(next, user.username);
  if (weak) return { error: weak };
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

/* ───────────── perfil ───────────── */

export async function saveProfile(_: FormState, fd: FormData): Promise<FormState> {
  const me = await actor();
  const parsed = z
    .object({ name: z.string().trim().min(2).max(60), bio: z.string().trim().max(120).default(""), color: z.string().regex(/^#[0-9a-f]{6}$/i) })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Informe um nome com pelo menos 2 letras. A frase pode ter até 120 caracteres." };
  const { name, bio, color } = parsed.data;
  await q("update users set name = $1, bio = nullif($2, ''), color = $3 where id = $4", [name, bio, color, me.id]);
  revalidatePath("/", "layout");
  return { ok: "Perfil salvo." };
}

/** Troca a foto de perfil. A imagem já chega recortada e reduzida pelo navegador (data URL). */
export async function saveAvatar(image: string): Promise<FormState> {
  const me = await actor();
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(z.string().max(700_000).parse(image));
  if (!m) return { error: "Imagem inválida. Escolha uma foto JPG, PNG ou WebP." };
  const data = Buffer.from(m[2], "base64");
  if (data.length < 200 || data.length > 500_000) return { error: "Imagem inválida: vazia ou grande demais." };
  await q(
    "insert into avatars (user_id, mime, data) values ($1,$2,$3) on conflict (user_id) do update set mime = excluded.mime, data = excluded.data",
    [me.id, m[1], data],
  );
  await q("update users set avatar_at = now() where id = $1", [me.id]);
  revalidatePath("/", "layout");
  return { ok: "Foto atualizada." };
}

/** Remove a foto: a própria, ou (admin) a de outra pessoa. */
export async function removeAvatar(userId?: string): Promise<FormState> {
  const me = await actor();
  const id = userId ? uuid.parse(userId) : me.id;
  if (id !== me.id && me.role !== "admin") return { error: "Não autorizado." };
  await q("delete from avatars where user_id = $1", [id]);
  await q("update users set avatar_at = null where id = $1", [id]);
  revalidatePath("/", "layout");
  return { ok: "Foto removida." };
}

/* ───────────── links (funcionário) ───────────── */

export type MarkResult = { error?: string; needProof?: boolean } | undefined;

/** Registra que a pessoa copiou/abriu o link pelo painel: é daí que conta o tempo de verificação. */
export async function openLink(id: string) {
  const user = await actor();
  await q("update links set opened_at = coalesce(opened_at, now()) where id = $1 and owner_id = $2 and status = 'pending'", [
    uuid.parse(id),
    user.id,
  ]);
}

/**
 * Marca um link. `note`: texto novo, "" para apagar a observação, ou undefined para manter.
 * Desfazer (pending) também retira a verificação de hoje do histórico.
 *
 * Prova de trabalho (só para funcionário, na primeira marcação do link):
 *   1. o link precisa ter sido copiado/aberto pelo painel, e há um tempo mínimo até marcar;
 *   2. links sorteados (e os "quebrados", se a regra estiver ligada) pedem um print: a resposta
 *      volta com needProof e nada é gravado até o print chegar em `proof` (data URL).
 */
export async function markLink(id: string, status: "pending" | "ok" | "broken", note?: string, proof?: string): Promise<MarkResult> {
  const user = await actor();
  const p = z
    .object({
      id: uuid,
      status: z.enum(["pending", "ok", "broken"]),
      note: z.string().trim().max(500).optional(),
      proof: z.string().max(1_700_000).optional(),
    })
    .parse({ id, status, note, proof });
  const isAdmin = user.role === "admin";

  const [link] = await q<{ status: string; url: string; expected: string | null; roll: number; waited: number | null }>(
    `select status, url, expected, roll, extract(epoch from now() - opened_at)::int waited
       from links where id = $1 and (owner_id = $2 or $3)`,
    [p.id, user.id, isAdmin],
  );
  if (!link) return;

  const first = link.status === "pending" && p.status !== "pending";
  let image: { mime: string; data: Buffer } | null = null;
  // Trocar de "funciona" para "quebrado" depois também passa pela regra do print.
  const flip = link.status !== "pending" && p.status !== "pending" && link.status !== p.status;
  if ((first || flip) && !isAdmin) {
    const r = await rules();
    if (first && link.waited === null) return { error: "Copie ou abra o link pelo painel antes de marcar." };
    if (first && link.waited! < r.minSeconds) {
      return { error: `Rápido demais. Confira o link de verdade e marque de novo em ${r.minSeconds - link.waited!}s.` };
    }
    if ((p.status === "broken" && r.proofBroken) || (first && link.roll < r.proofPct)) {
      if (!p.proof) return { needProof: true };
      const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(p.proof);
      if (!m) return { error: "Print inválido. Cole ou escolha uma imagem." };
      image = { mime: m[1], data: Buffer.from(m[2], "base64") };
      if (image.data.length < 3000 || image.data.length > 1_200_000) return { error: "Print inválido: imagem vazia ou grande demais." };
    }
  }

  const rows = await q<{ prev: string }>(
    `with old as (select id, status from links where id = $3 for update)
     update links set status = $1,
            note = case when $1 = 'pending' then null when $2::text is null then note else nullif($2, '') end,
            checked_at = case when $1 = 'pending' then null when old.status = $1 then checked_at else now() end,
            opened_at = case when $1 = 'pending' then null else opened_at end
       from old
      where links.id = old.id and (links.owner_id = $4 or $5) returning old.status as prev`,
    [p.status, p.note ?? null, p.id, user.id, isAdmin],
  );
  if (!rows.length) return;
  if (p.status === "pending") {
    await q(
      `delete from checks where link_id = $1 and user_id = $2
          and (created_at at time zone $3)::date = (now() at time zone $3)::date`,
      [p.id, user.id, TZ],
    );
    await q("delete from proofs where link_id = $1 and user_id = $2 and review = 'pending'", [p.id, user.id]);
  } else if (rows[0].prev !== p.status) {
    // Corrigir a resposta (funciona ↔ quebrado) ajusta a verificação que já existe: não conta como link novo.
    const fixed =
      rows[0].prev === "pending"
        ? []
        : await q("update checks set status = $3 where id = (select id from checks where link_id = $1 and user_id = $2 order by id desc limit 1) returning id", [p.id, user.id, p.status]);
    if (!fixed.length) {
      await q("insert into checks (link_id, user_id, status, seconds, expected) values ($1,$2,$3,$4,$5)", [
        p.id,
        user.id,
        p.status,
        first && !isAdmin ? link.waited : null,
        isAdmin ? null : link.expected,
      ]);
    }
    if (image) {
      await q("insert into proofs (link_id, user_id, status, url, mime, data) values ($1,$2,$3,$4,$5,$6)", [
        p.id,
        user.id,
        p.status,
        link.url,
        image.mime,
        image.data,
      ]);
    }
  }
  if (user.role === "member" && p.status !== "pending" && rows[0].prev === "pending") {
    const [{ left }] = await q<{ left: number }>("select count(*)::int as left from links where owner_id = $1 and status = 'pending'", [user.id]);
    if (left === 0) await logEvent("done", user.id, null);
  }
  if (user.role === "member") await touch(user.id); // verificar link é trabalho: conta como presença
  if (user.role === "member" && p.status !== "pending") await celebrate(); // meta batida, recorde, medalha, 1º lugar
  revalidatePath("/", "layout");
}

/* ───────────── admin: equipe ───────────── */

/**
 * Cria uma conta. O admin cria qualquer tipo; um funcionário cria só contas de funcionário,
 * que entram na equipe dele (ele vira o líder e pode repassar links para elas).
 */
export async function createUser(_: FormState, fd: FormData): Promise<FormState> {
  const me = await actor();
  const parsed = z
    .object({
      name: z.string().trim().min(2).max(60),
      username: z.string().trim().toLowerCase().regex(/^[a-z0-9][a-z0-9._-]{2,31}$/),
      role: z.enum(["member", "admin"]).default("member"),
      leader: uuid.optional().or(z.literal("")),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) {
    return { error: "Informe o nome (2+ letras) e um usuário de 3 a 32 caracteres: letras sem acento, números, ponto, _ ou -." };
  }
  const { name, username } = parsed.data;
  const role = me.role === "admin" ? parsed.data.role : "member";
  const leader = me.role === "admin" ? (role === "member" && parsed.data.leader) || null : me.id;
  const [{ n, mine }] = await q<{ n: number; mine: number }>(
    "select count(*)::int n, count(*) filter (where leader_id = $1)::int mine from users",
    [me.id],
  );
  if (me.role !== "admin" && mine >= 100) return { error: "Sua equipe chegou ao limite de 100 contas. Fale com o administrador." };
  const password = tempPassword();
  const rows = await q<{ id: string }>(
    `insert into users (name, username, password_hash, role, color, leader_id)
     values ($1,$2,$3,$4,$5,$6) on conflict do nothing returning id`,
    [name, username, await hash(password, ARGON), role, PALETTE[n % PALETTE.length], leader],
  );
  if (!rows.length) return { error: `Já existe alguém com o usuário “${username}”.` };
  await logEvent("join", me.id, rows[0].id);
  revalidatePath("/", "layout");
  return { ok: `Conta de ${name} criada. Usuário: ${username}`, secret: password };
}

export async function resetPassword(userId: string): Promise<FormState> {
  const me = await actor();
  const id = uuid.parse(userId);
  if (id === me.id) return { error: "Para trocar a sua própria senha, use Ajustes." };
  const password = tempPassword();
  // O admin troca a senha de qualquer um; o líder, só de quem é da equipe dele.
  const rows = await q<{ username: string }>(
    `update users set password_hash = $1, must_change_password = true
      where id = $2 and ($3 or (leader_id = $4 and role = 'member')) returning username`,
    [await hash(password, ARGON), id, me.role === "admin", me.id],
  );
  if (!rows.length) return { error: "Conta não encontrada." };
  await q("delete from sessions where user_id = $1", [id]);
  await q("delete from login_attempts where username = $1 and not success", [rows[0].username.toLowerCase()]);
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

/**
 * Exclui de vez uma conta já desativada. Os links dela voltam para o estoque (lote "De <nome>"),
 * como pendentes; grupos, verificações, prints, presença e foto são apagados junto.
 */
export async function deleteUser(userId: string): Promise<FormState> {
  const me = await admin();
  const id = uuid.parse(userId);
  if (id === me.id) return { error: "Você não pode excluir a própria conta." };
  const [target] = await q<{ name: string }>("select name from users where id = $1 and not active", [id]);
  if (!target) return { error: "Só é possível excluir contas desativadas. Desative primeiro." };
  try {
    // Volta para o estoque o que não estiver lá ainda (o estoque não aceita o mesmo endereço duas vezes).
    const back = await q(
      `update links l
          set owner_id = null, group_id = null, status = 'pending', note = null, checked_at = null, opened_at = null,
              assigned_by = null, assigned_at = null, batch = $2
        where l.owner_id = $1
          and not exists (select 1 from links s where s.owner_id is null and s.url_key = l.url_key)
          and l.id in (select distinct on (url_key) id from links where owner_id = $1 order by url_key, seq)
        returning l.id`,
      [id, `De ${target.name}`.slice(0, 60)],
    );
    await q("delete from users where id = $1 and not active", [id]);
    revalidatePath("/", "layout");
    return { ok: `Conta de ${target.name} excluída. ${back.length} link(s) voltaram para o estoque.` };
  } catch (e) {
    console.error("[pawpatrol] deleteUser:", e);
    return { error: "Não foi possível excluir a conta. Tente de novo." };
  }
}

/** Encerra as outras sessões de quem está logado (os outros aparelhos saem na hora). */
export async function signOutOthers(): Promise<FormState> {
  const me = await actor();
  const token = (await cookies()).get(COOKIE)?.value ?? "";
  const rows = await q("delete from sessions where user_id = $1 and token_hash <> $2 returning 1", [me.id, sha256(token)]);
  revalidatePath("/settings");
  return { ok: rows.length ? `${rows.length} aparelho(s) desconectado(s).` : "Não havia outros aparelhos conectados." };
}

/* ───────────── admin: links ───────────── */

export async function importLinks(_: FormState, fd: FormData): Promise<FormState> {
  const me = await admin();
  const parsed = z
    .object({ owner: uuid, group: z.string().trim().min(1).max(60), text: z.string().min(1) })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Escolha o funcionário, dê um nome ao grupo e cole ao menos um link." };
  const { owner, group, text } = parsed.data;
  if (text.length > 2_000_000) return { error: "A lista é grande demais para um envio só. Divida em partes de até 5.000 links." };
  const { items, invalid, repeated } = parseLinkLines(text);
  if (!items.length) return { error: "Nenhum link válido encontrado no texto." };
  if (items.length > 5000) return { error: `Encontrei ${items.length} links; o máximo por envio é 5.000. Divida a lista.` };

  try {
    const [g] = await q<{ id: string }>(
      `insert into groups (name, owner_id) select $1, id from users where id = $2 and active
       on conflict (owner_id, lower(name)) do update set name = groups.name returning id`,
      [group, owner],
    );
    if (!g) return { error: "Esse funcionário não existe mais ou está desativado." };
    const keys = items.map((i) => i.key);
    const added = await q(
      `insert into links (url, url_key, title, group_id, owner_id, created_by)
       select t.url, t.url_key, t.title, $4::uuid, $5::uuid, $6::uuid
         from unnest($1::text[], $2::text[], $3::text[]) with ordinality as t(url, url_key, title, ord)
        order by t.ord
       on conflict (group_id, url_key) do nothing returning id`,
      [items.map((i) => i.url), keys, items.map((i) => i.title), g.id, owner, me.id],
    );
    const [{ n: others }] = await q<{ n: number }>(
      "select count(distinct url_key)::int n from links where url_key = any($1::text[]) and owner_id <> $2",
      [keys, owner],
    );
    if (added.length) await logEvent("pass", me.id, owner, added.length);
    revalidatePath("/", "layout");
    const dup = items.length - added.length;
    return {
      ok:
        `${added.length} link(s) adicionados ao grupo “${group}”.` +
        (dup ? ` ${dup} já estavam nesse grupo.` : "") +
        (repeated ? ` ${repeated} repetidos na lista.` : "") +
        (invalid ? ` ${invalid} linha(s) sem link válido.` : "") +
        (others ? ` Atenção: ${others} deste(s) link(s) também pertencem a outro funcionário.` : ""),
    };
  } catch (e) {
    console.error("[pawpatrol] importLinks:", e);
    return { error: "Não foi possível salvar os links. Tente de novo." };
  }
}

export async function deleteLink(id: string) {
  await admin();
  await q("delete from links where id = $1", [uuid.parse(id)]);
  revalidatePath("/", "layout");
}

/**
 * Exclui muitos links de uma vez.
 *   stock    → o estoque inteiro, ou só um lote (`batch`; "" = links sem lote);
 *   assigned → os links distribuídos que casam com o filtro da tela (sem filtro = todos).
 * O histórico de verificações é mantido.
 */
export async function deleteLinks(
  scope: { kind: "stock"; batch?: string | null } | { kind: "assigned"; owner?: string; status?: string; search?: string },
): Promise<FormState> {
  await admin();
  const s = z
    .discriminatedUnion("kind", [
      z.object({ kind: z.literal("stock"), batch: z.string().max(60).nullish() }),
      z.object({
        kind: z.literal("assigned"),
        owner: uuid.optional().or(z.literal("")),
        status: z.enum(["pending", "ok", "broken"]).optional().or(z.literal("")),
        search: z.string().max(200).optional(),
      }),
    ])
    .parse(scope);
  try {
    let n: number;
    if (s.kind === "stock") {
      const rows = await q(
        "delete from links where owner_id is null and ($1::text is null or coalesce(batch, '') = $1) returning id",
        [s.batch ?? null],
      );
      n = rows.length;
    } else {
      n = await deleteAssigned({ owner: s.owner || undefined, status: s.status || undefined, search: s.search?.trim() || undefined });
    }
    revalidatePath("/", "layout");
    return { ok: `${n} link(s) excluídos.` };
  } catch (e) {
    console.error("[pawpatrol] deleteLinks:", e);
    return { error: "Não foi possível excluir. Tente de novo." };
  }
}

/** Renomeia um grupo; nome vazio = excluir o grupo e os links dele (o histórico de verificações fica). */
export async function saveGroup(id: string, name: string): Promise<FormState> {
  await admin();
  const gid = uuid.parse(id);
  const n = z.string().trim().max(60).parse(name);
  try {
    if (!n) await q("delete from groups where id = $1", [gid]);
    else await q("update groups set name = $1 where id = $2", [n, gid]);
  } catch {
    return { error: "Essa pessoa já tem um grupo com esse nome." };
  }
  revalidatePath("/", "layout");
  return { ok: n ? "Grupo renomeado." : "Grupo excluído." };
}

/** Nova rodada: volta os links para "pendente" e limpa as observações (o histórico de verificações é mantido). */
export async function resetRound(owner: string | null) {
  await admin();
  const id = owner ? uuid.parse(owner) : null;
  await q(
    `update links set status = 'pending', note = null, checked_at = null, opened_at = null, roll = floor(random() * 100)
      where status <> 'pending' and owner_id is not null and ($1::uuid is null or owner_id = $1)`,
    [id],
  );
  revalidatePath("/", "layout");
}

/* ───────────── admin: estoque ───────────── */

/** Carrega links no estoque (sem dono). `expected` marca o lote como links-isca, de resposta conhecida. */
export async function stockImport(_: FormState, fd: FormData): Promise<FormState> {
  const me = await admin();
  const parsed = z
    .object({ batch: z.string().trim().min(1).max(60), text: z.string().min(1), expected: z.enum(["", "ok", "broken"]).default("") })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Dê um nome ao lote e cole ao menos um link." };
  const { batch, text, expected } = parsed.data;
  if (text.length > 2_000_000) return { error: "A lista é grande demais para um envio só. Divida em partes de até 5.000 links." };
  const { items, invalid, repeated } = parseLinkLines(text);
  if (!items.length) return { error: "Nenhum link válido encontrado no texto." };
  if (items.length > 5000) return { error: `Encontrei ${items.length} links; o máximo por envio é 5.000. Divida a lista.` };
  try {
    const keys = items.map((i) => i.key);
    const added = await q(
      `insert into links (url, url_key, title, batch, expected, created_by)
       select t.url, t.url_key, t.title, $4, nullif($5, ''), $6::uuid
         from unnest($1::text[], $2::text[], $3::text[]) with ordinality as t(url, url_key, title, ord)
        order by t.ord
       on conflict (url_key) where owner_id is null do nothing returning id`,
      [items.map((i) => i.url), keys, items.map((i) => i.title), batch, expected, me.id],
    );
    const [{ n: owned }] = await q<{ n: number }>(
      "select count(distinct url_key)::int n from links where url_key = any($1::text[]) and owner_id is not null",
      [keys],
    );
    if (added.length) await logEvent("stock", me.id, null, added.length, batch);
    revalidatePath("/", "layout");
    const dup = items.length - added.length;
    return {
      ok:
        `${added.length} link(s) no estoque, lote “${batch}”${expected ? " (iscas)" : ""}.` +
        (dup ? ` ${dup} já estavam no estoque.` : "") +
        (repeated ? ` ${repeated} repetidos na lista.` : "") +
        (invalid ? ` ${invalid} linha(s) sem link válido.` : "") +
        (owned ? ` Atenção: ${owned} deste(s) link(s) já estão com algum funcionário.` : ""),
    };
  } catch (e) {
    console.error("[pawpatrol] stockImport:", e);
    return { error: "Não foi possível salvar os links. Tente de novo." };
  }
}

/* ───────────── repasse de links ───────────── */

/**
 * Passa links para alguém. Quem pode o quê:
 *   admin  → tira do estoque e entrega a qualquer funcionário ativo;
 *   líder  → tira dos próprios links pendentes e entrega a alguém da equipe dele.
 * `pick` escolhe os links: um só (`id`) ou os `n` primeiros de uma origem
 * (`source`: lote do estoque para o admin, grupo para o líder; "*" = qualquer).
 * Links que a pessoa já tem são pulados.
 */
async function transfer(
  me: { id: string; role: "admin" | "member" },
  to: string,
  pick: { id: string } | { source: string; n: number },
  group = "",
): Promise<FormState> {
  const isAdmin = me.role === "admin";
  const [target] = await q<{ name: string }>(
    "select name from users where id = $1 and active and role = 'member' and id <> $2 and ($3 or leader_id = $2)",
    [to, me.id, isAdmin],
  );
  if (!target) return { error: isAdmin ? "Essa pessoa não existe mais ou está desativada." : "Essa pessoa não é da sua equipe." };

  const params: unknown[] = [to, "n" in pick ? pick.n : 1, group, me.id];
  const where = [isAdmin ? "l.owner_id is null" : "l.owner_id = $4 and l.status = 'pending'"];
  if ("id" in pick) where.push(`l.id = $${params.push(pick.id)}`);
  else if (pick.source !== "*") where.push(`${isAdmin ? "coalesce(l.batch, '')" : "l.group_id::text"} = $${params.push(pick.source)}`);

  try {
    const moved = await q(
      `with picked as (
         select l.id, coalesce(nullif($3, ''), g.name, nullif(l.batch, ''), 'Links') gname
           from links l left join groups g on g.id = l.group_id
          where ${where.join(" and ")}
            and not exists (select 1 from links x where x.owner_id = $1 and x.url_key = l.url_key)
          order by ${isAdmin ? "random()" : "l.seq"} limit $2
            for update of l skip locked),
       names as (select distinct on (lower(gname)) gname from picked),
       grp as (
         insert into groups (name, owner_id) select gname, $1::uuid from names
         on conflict (owner_id, lower(name)) do update set name = groups.name returning id, name)
       update links l
          set owner_id = $1, group_id = grp.id, assigned_by = $4, assigned_at = now(),
              opened_at = null, roll = floor(random() * 100)
         from picked p join grp on lower(grp.name) = lower(p.gname)
        where l.id = p.id and ${where[0]} returning l.id`,
      params,
    );
    revalidatePath("/", "layout");
    if (!moved.length) return { error: `Nenhum link para passar: a origem está vazia ou ${target.name} já tem esses links.` };
    await logEvent("pass", me.id, to, moved.length);
    return { ok: `${moved.length} link(s) passados para ${target.name}.` };
  } catch (e) {
    console.error("[pawpatrol] transfer:", e);
    return { error: "Não foi possível passar os links. Tente de novo." };
  }
}

/** Passa vários links de uma vez: uma quantidade ou todos. */
export async function passLinks(_: FormState, fd: FormData): Promise<FormState> {
  const me = await actor();
  const parsed = z
    .object({
      to: uuid,
      source: z.string().min(1).max(80),
      all: z.string().optional(),
      qty: z.coerce.number().int().min(1).max(50000).optional().or(z.literal("")),
      group: z.string().trim().max(60).default(""),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Escolha a pessoa e informe quantos links passar." };
  const { to, source, all, qty, group } = parsed.data;
  if (!all && !qty) return { error: "Informe a quantidade ou marque “todos”." };
  return transfer(me, to, { source, n: all ? 50000 : Number(qty) }, group);
}

/** Passa um link só. */
export async function passOne(id: string, to: string): Promise<FormState> {
  const me = await actor();
  return transfer(me, uuid.parse(to), { id: uuid.parse(id) });
}

/* ───────────── admin: auditoria ───────────── */

/** Aprova ou recusa um print. Recusar devolve o link para "pendente": a pessoa verifica de novo. */
export async function reviewProof(id: string, verdict: "approved" | "rejected") {
  const me = await admin();
  const v = z.enum(["approved", "rejected"]).parse(verdict);
  const [proof] = await q<{ link_id: string | null; user_id: string }>(
    "update proofs set review = $1, reviewed_by = $2, reviewed_at = now() where id = $3 and review = 'pending' returning link_id, user_id",
    [v, me.id, uuid.parse(id)],
  );
  if (proof) await logEvent(v === "approved" ? "proof_ok" : "proof_bad", me.id, proof.user_id);
  if (proof) await celebrate();
  if (proof?.link_id && v === "rejected") {
    await q(
      `update links set status = 'pending', checked_at = null, opened_at = null,
              note = 'Print recusado pelo administrador. Verifique o link de novo.'
        where id = $1 and owner_id = $2 and status <> 'pending'`,
      [proof.link_id, proof.user_id],
    );
  }
  revalidatePath("/", "layout");
}

export async function saveRules(_: FormState, fd: FormData): Promise<FormState> {
  await admin();
  const parsed = z
    .object({
      proof_broken: z.string().optional(),
      proof_pct: z.coerce.number().int().min(0).max(100),
      min_seconds: z.coerce.number().int().min(0).max(600),
      daily_goal: z.coerce.number().int().min(0).max(100000).default(0),
    })
    .safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { error: "Use de 0 a 100 no sorteio, de 0 a 600 segundos no tempo mínimo e um número inteiro na meta." };
  const { proof_broken, proof_pct, min_seconds, daily_goal } = parsed.data;
  await q(
    `insert into settings (key, value) values ('proof_broken', $1), ('proof_pct', $2), ('min_seconds', $3), ('daily_goal', $4)
     on conflict (key) do update set value = excluded.value`,
    [proof_broken ? "1" : "0", String(proof_pct), String(min_seconds), String(daily_goal)],
  );
  revalidatePath("/", "layout");
  return { ok: "Regras salvas." };
}

/* ───────────── admin: de quem é este link? ───────────── */

export async function findOwner(query: string): Promise<LookupHit[]> {
  await admin();
  const parsed = z.string().trim().min(2).max(2048).safeParse(query);
  if (!parsed.success) return [];
  const text = parsed.data
    .replace(/[\u0000-\u001f]/g, "")
    .replace(/^(https?:)?\/*(www\.)?/i, "")
    .replace(/\/+$/, "");
  if (text.length < 3) return []; // "https://" sozinho não é uma busca
  const key = urlKey(parsed.data) ?? "";
  return lookup(key, key ? urlKeyNoQuery(key) : "", text);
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

/* ───────────── avisos (admin) ───────────── */

const MEDIA = /^data:(image\/(?:jpeg|png|webp)|audio\/(?:webm|ogg|mp4|mpeg|wav|aac))(?:;codecs=[a-z0-9.,]+)?;base64,([A-Za-z0-9+/=]+)$/;

function parseMedia(url: string, want: "image" | "audio", max: number) {
  const m = MEDIA.exec(url);
  if (!m || !m[1].startsWith(want)) return null;
  const data = Buffer.from(m[2], "base64");
  return data.length < 200 || data.length > max ? null : { mime: m[1], data };
}

export type NoticeInput = {
  /** Sem id = aviso novo. */
  id?: number;
  body: string;
  tone: string;
  /** -2 = não mexer (edição) · -1 = não fixar · 0 = fixar até remover · >0 = fixar por N horas */
  pin: number;
  /** data URL = troca · null = remove · undefined = mantém */
  image?: string | null;
  audio?: string | null;
  /** Na edição: avisar todo mundo de novo. */
  notify?: boolean;
};

/** Publica ou edita um aviso para todo mundo: texto, foto e áudio. */
export async function saveNotice(input: NoticeInput): Promise<FormState> {
  const me = await admin();
  const parsed = z
    .object({
      id: z.number().int().positive().optional(),
      body: z.string().trim().max(2000),
      tone: z.enum(["info", "warn", "bad", "ok"]),
      pin: z.number().int().min(-2).max(720),
      image: z.string().max(1_700_000).nullish(),
      audio: z.string().max(2_100_000).nullish(),
      notify: z.boolean().optional(),
    })
    .safeParse(input);
  if (!parsed.success) return { error: "Aviso grande demais. Encurte o texto ou use uma foto/áudio menor." };
  const p = parsed.data;
  const image = p.image ? parseMedia(p.image, "image", 1_200_000) : null;
  const audio = p.audio ? parseMedia(p.audio, "audio", 1_500_000) : null;
  if (p.image && !image) return { error: "Foto inválida ou grande demais." };
  if (p.audio && !audio) return { error: "Áudio inválido ou grande demais (até 1,5 MB, uns 2 minutos)." };

  let id = p.id;
  if (!id) {
    if (!p.body && !image && !audio) return { error: "Escreva o aviso, ou coloque uma foto ou um áudio." };
    const pin = p.pin === -2 ? 0 : p.pin;
    const [row] = await q<{ id: number }>(
      `insert into notices (body, tone, created_by, pinned, expires_at, image_mime, image, audio_mime, audio)
       values ($1, $2, $3, $4::int >= 0, case when $4::int > 0 then now() + make_interval(hours => $4::int) end, $5, $6, $7, $8) returning id::int id`,
      [p.body, p.tone, me.id, pin, image?.mime ?? null, image?.data ?? null, audio?.mime ?? null, audio?.data ?? null],
    );
    id = row.id;
  } else {
    // $5/$8: 0 = mantém, 1 = troca, 2 = remove
    const rows = await q(
      `update notices set body = $2, tone = $3, edited_at = now(),
              pinned = case when $4::int = -2 then pinned else $4::int >= 0 end,
              expires_at = case when $4::int = -2 then expires_at when $4::int > 0 then now() + make_interval(hours => $4::int) end,
              image_mime = case $5::int when 1 then $6::text when 2 then null else image_mime end,
              image = case $5::int when 1 then $7::bytea when 2 then null else image end,
              audio_mime = case $8::int when 1 then $9::text when 2 then null else audio_mime end,
              audio = case $8::int when 1 then $10::bytea when 2 then null else audio end
        where id = $1 and (length($2::text) > 0 or (case $5::int when 1 then true when 2 then false else image is not null end)
                                          or (case $8::int when 1 then true when 2 then false else audio is not null end))
        returning id`,
      [
        id,
        p.body,
        p.tone,
        p.pin,
        image ? 1 : p.image === null ? 2 : 0,
        image?.mime ?? null,
        image?.data ?? null,
        audio ? 1 : p.audio === null ? 2 : 0,
        audio?.mime ?? null,
        audio?.data ?? null,
      ],
    );
    if (!rows.length) return { error: "O aviso ficaria vazio (ou já foi excluído). Deixe um texto, uma foto ou um áudio." };
  }
  if (!p.id || p.notify) await logEvent("notice", me.id, null, id, p.body ? p.body.slice(0, 140) : image ? "📷 Foto" : "🎤 Áudio");
  revalidatePath("/", "layout");
  return { ok: p.id ? "Aviso atualizado." : "Aviso enviado para todo mundo." };
}

export async function deleteNotice(id: number) {
  await admin();
  await q("delete from notices where id = $1", [z.number().int().positive().parse(id)]);
  revalidatePath("/", "layout");
}

/** Tira o aviso do topo do painel; ele continua na aba Avisos. */
export async function unpinNotice(id: number) {
  await admin();
  await q("update notices set pinned = false where id = $1", [z.number().int().positive().parse(id)]);
  revalidatePath("/", "layout");
}

/* ───────────── chat ───────────── */

type Me = Awaited<ReturnType<typeof actor>>;
type Target = NonNullable<Awaited<ReturnType<typeof resolveTarget>>>;

/** A mensagem citada só vale se for da mesma conversa. */
async function replyIn(me: Me, target: Target, id: number) {
  const quoted = await messageTarget(me, id);
  return quoted && threadKey(me.id, quoted) === threadKey(me.id, target) ? id : null;
}

const REACTIONS = ["👍", "❤️", "😂", "🔥", "😮", "😢", "🙏", "✅"];

/** Põe ou tira uma reação de quem está logado numa mensagem. */
export async function reactMessage(id: number, emoji: string): Promise<{ error?: string }> {
  const me = await actor();
  const p = z.object({ id: z.number().int().positive(), emoji: z.string() }).safeParse({ id, emoji });
  if (!p.success || !REACTIONS.includes(p.data.emoji)) return { error: "Reação inválida." };
  if (!(await messageTarget(me, p.data.id))) return { error: "Essa mensagem não existe mais." };
  const gone = await q("delete from reactions where message_id = $1 and user_id = $2 and emoji = $3 returning 1", [p.data.id, me.id, p.data.emoji]);
  if (!gone.length) await q("insert into reactions (message_id, user_id, emoji) values ($1,$2,$3) on conflict do nothing", [p.data.id, me.id, p.data.emoji]);
  return {};
}

/** Fixa uma mensagem no topo da conversa (ou tira, com id nulo). Em grupo, só o admin ou o líder da equipe. */
export async function pinMessage(to: string, id: number | null): Promise<{ error?: string }> {
  const me = await actor();
  const target = await resolveTarget(me, to);
  if (!target) return { error: "Essa conversa não existe mais." };
  if (target.room && me.role !== "admin" && target.room !== `team:${me.id}`) return { error: "No grupo, só o administrador ou o líder da equipe pode fixar." };
  const thread = threadKey(me.id, target);
  if (id === null) {
    await q("delete from chat_pins where thread = $1", [thread]);
    return {};
  }
  const mid = z.number().int().positive().safeParse(id);
  const where = mid.success ? await messageTarget(me, mid.data) : null;
  if (!where || threadKey(me.id, where) !== thread) return { error: "Essa mensagem não existe mais." };
  await q(
    "insert into chat_pins (thread, message_id, pinned_by) values ($1,$2,$3) on conflict (thread) do update set message_id = excluded.message_id, pinned_by = excluded.pinned_by, created_at = now()",
    [thread, mid.data, me.id],
  );
  return {};
}

/** Envia uma mensagem para alguém do painel: texto, ou uma foto/áudio em data URL. */
export async function sendMessage(to: string, text: string, media?: string, reply?: number | null): Promise<{ error?: string; id?: number }> {
  const me = await actor();
  const p = z
    .object({ to: z.string().max(60), text: z.string().trim().max(2000), media: z.string().max(3_600_000).optional(), reply: z.number().int().positive().nullish() })
    .safeParse({ to, text, media, reply });
  if (!p.success) return { error: "Mensagem grande demais." };
  const target = await resolveTarget(me, p.data.to);
  if (!target) return { error: "Essa conversa não existe mais." };
  const replyTo = p.data.reply ? await replyIn(me, target, p.data.reply) : null;
  const [{ n }] = await q<{ n: number }>("select count(*)::int n from messages where from_id = $1 and created_at > now() - interval '1 minute'", [me.id]);
  if (n >= 40) return { error: "Muitas mensagens em pouco tempo. Espere um instante." };

  let kind: "text" | "image" | "audio" = "text";
  let mime: string | null = null;
  let data: Buffer | null = null;
  if (p.data.media) {
    const m = MEDIA.exec(p.data.media);
    if (!m) return { error: "Arquivo inválido. Envie uma foto ou grave um áudio." };
    mime = m[1];
    kind = mime.startsWith("image/") ? "image" : "audio";
    data = Buffer.from(m[2], "base64");
    if (data.length < 200 || data.length > 2_600_000) return { error: "Arquivo vazio ou grande demais." };
  } else if (!p.data.text) {
    return { error: "Escreva uma mensagem." };
  }
  const [row] = await q<{ id: number }>("insert into messages (from_id, to_id, room, kind, body, mime, data, reply_to) values ($1,$2,$3,$4,$5,$6,$7,$8) returning id::int id", [
    me.id,
    target.peer ?? null,
    target.room ?? null,
    kind,
    p.data.text || null,
    mime,
    data,
    replyTo,
  ]);
  return { id: row.id };
}

/* ───────────── PDFs (admin) ───────────── */

export async function renamePdf(id: number, title: string): Promise<FormState> {
  await admin();
  const p = z.object({ id: z.number().int().positive(), title: z.string().trim().min(1).max(120) }).safeParse({ id, title });
  if (!p.success) return { error: "Dê um nome de 1 a 120 letras." };
  await q("update pdfs set title = $2 where id = $1", [p.data.id, p.data.title]);
  revalidatePath("/pdfs");
  return { ok: "Nome alterado." };
}

export async function deletePdf(id: number) {
  await admin();
  await q("delete from pdfs where id = $1", [z.number().int().positive().parse(id)]);
  revalidatePath("/pdfs");
}

/* ───────────── a luz: PDF ON / PDF OFF (admin) ───────────── */

/** Liga (todo mundo pode trabalhar) ou desliga (trabalho parado) a luz do painel e avisa todo mundo. */
export async function setWork(on: boolean) {
  const me = await admin();
  const value = z.boolean().parse(on) ? "1" : "0";
  const [prev] = await q<{ value: string }>("select value from settings where key = 'work_on'");
  await q(
    `insert into settings (key, value) values ('work_on', $1), ('work_by', $2), ('work_at', $3)
     on conflict (key) do update set value = excluded.value`,
    [value, me.name, new Date().toISOString()],
  );
  if ((prev?.value ?? "0") !== value) await logEvent(on ? "work_on" : "work_off", me.id, null);
  revalidatePath("/", "layout");
}

/* ───────────── chat: apagar mensagem e figurinhas ───────────── */

/** Apaga uma mensagem que a própria pessoa enviou: o conteúdo some dos dois lados. */
export async function deleteMessage(id: number): Promise<{ error?: string }> {
  const me = await actor();
  const rows = await q(
    `update messages set body = null, mime = null, data = null, deleted_at = now(), read_at = coalesce(read_at, now())
      where id = $1 and from_id = $2 and deleted_at is null returning id`,
    [z.number().int().positive().parse(id), me.id],
  );
  if (rows.length) {
    await q("delete from reactions where message_id = $1", [id]);
    await q("delete from chat_pins where message_id = $1", [id]);
  }
  return rows.length ? {} : { error: "Só dá para apagar as suas mensagens." };
}

/** Cria uma figurinha (imagem pequena) que todo mundo do painel pode usar. */
export async function addSticker(image: string): Promise<{ error?: string; id?: number }> {
  const me = await actor();
  const m = typeof image === "string" && image.length < 500_000 ? parseMedia(image, "image", 300_000) : null;
  if (!m) return { error: "Não consegui usar essa imagem como figurinha." };
  const [{ n }] = await q<{ n: number }>("select count(*)::int n from stickers");
  if (n >= 300) return { error: "O painel já tem 300 figurinhas. Exclua alguma antes." };
  const [row] = await q<{ id: number }>("insert into stickers (mime, data, created_by) values ($1,$2,$3) returning id::int id", [m.mime, m.data, me.id]);
  return { id: row.id };
}

export async function deleteSticker(id: number): Promise<{ error?: string }> {
  const me = await actor();
  const rows = await q("delete from stickers where id = $1 and (created_by = $2 or $3::boolean) returning id", [z.number().int().positive().parse(id), me.id, me.role === "admin"]);
  return rows.length ? {} : { error: "Só quem criou ou o administrador pode excluir." };
}

export async function sendSticker(to: string, id: number): Promise<{ error?: string }> {
  const me = await actor();
  const p = z.object({ to: z.string().max(60), id: z.number().int().positive() }).safeParse({ to, id });
  const target = p.success ? await resolveTarget(me, p.data.to) : null;
  if (!p.success || !target) return { error: "Essa conversa não existe mais." };
  const [{ n }] = await q<{ n: number }>("select count(*)::int n from messages where from_id = $1 and created_at > now() - interval '1 minute'", [me.id]);
  if (n >= 40) return { error: "Muitas mensagens em pouco tempo. Espere um instante." };
  const rows = await q("insert into messages (from_id, to_id, room, kind, mime, data) select $1, $2, $3, 'sticker', mime, data from stickers where id = $4 returning id", [me.id, target.peer ?? null, target.room ?? null, p.data.id]);
  return rows.length ? {} : { error: "Essa figurinha não existe mais." };
}
