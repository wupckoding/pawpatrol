import { AVATAR, q } from "./db";
import type { ChatFresh } from "./data";

/** Chat em grupo, respostas, reações, fixados, busca e "digitando". As conversas de dois continuam em data.ts. */

type Who = { id: string; role: "admin" | "member" };

export type ChatRoom = {
  /** "all" (todo mundo) ou "team:<id do líder>". */
  id: string;
  name: string;
  members: number;
  unread: number;
  last_kind: string | null;
  last_body: string | null;
  last_name: string | null;
  last_mine: boolean | null;
  last_s: number | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ROOM = /^(all|team:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i;

/** Grupos que a pessoa enxerga: o Geral e a equipe dela (a que lidera e a do líder dela). O admin vê todas as equipes. */
async function roomNames(user: Who) {
  const [[{ n }], teams] = await Promise.all([
    q<{ n: number }>("select count(*)::int n from users where active"),
    q<{ id: string; name: string; n: number }>(
      `select l.id, l.name, (select count(*) from users r where r.leader_id = l.id and r.active)::int n
         from users l
        where l.active and exists (select 1 from users r where r.leader_id = l.id and r.active)
          and ($2::boolean or l.id = $1 or l.id = (select leader_id from users where id = $1))
        order by l.name`,
      [user.id, user.role === "admin"],
    ),
  ]);
  return [{ id: "all", name: "Geral", members: n }, ...teams.map((t) => ({ id: `team:${t.id}`, name: `Equipe de ${t.name.split(" ")[0]}`, members: t.n + 1 }))];
}

export async function chatRooms(user: Who): Promise<ChatRoom[]> {
  const rooms = await roomNames(user);
  const rows = await q<Omit<ChatRoom, "name" | "members">>(
    `select r.room id,
            (select count(*)::int from messages m
              where m.room = r.room and m.from_id <> $1 and m.deleted_at is null
                and m.id > coalesce((select last_id from room_reads x where x.user_id = $1 and x.room = r.room), 0)) unread,
            case when l.deleted then 'text' else l.kind end last_kind,
            case when l.deleted then 'Mensagem apagada' else left(l.body, 80) end last_body,
            u.name last_name, l.from_id = $1 last_mine, extract(epoch from now() - l.created_at)::int last_s
       from unnest($2::text[]) r(room)
       left join lateral (
         select kind, body, from_id, created_at, deleted_at is not null deleted from messages m where m.room = r.room order by m.id desc limit 1) l on true
       left join users u on u.id = l.from_id`,
    [user.id, rooms.map((r) => r.id)],
  );
  return rooms.map((r) => ({ ...r, ...(rows.find((x) => x.id === r.id) ?? { unread: 0, last_kind: null, last_body: null, last_name: null, last_mine: null, last_s: null }) }));
}

export type Target = { peer: string; room?: undefined } | { room: string; peer?: undefined };

/** Para onde a pessoa quer falar: outra conta ativa, ou um grupo de que ela participa. null = não pode. */
export async function resolveTarget(user: Who, to: unknown): Promise<Target | null> {
  if (typeof to !== "string") return null;
  if (UUID.test(to)) {
    if (to === user.id) return null;
    const [ok] = await q("select 1 from users where id = $1 and active", [to]);
    return ok ? { peer: to } : null;
  }
  if (!ROOM.test(to)) return null;
  return (await roomNames(user)).some((r) => r.id === to) ? { room: to } : null;
}

/** Trecho de SQL que escolhe as mensagens de uma conversa ($1 = eu, $2 = a outra pessoa ou o grupo). */
const within = (t: Target) => (t.room ? "m.room = $2 and $1::uuid is not null" : "m.room is null and ((m.from_id = $1 and m.to_id = $2::uuid) or (m.from_id = $2::uuid and m.to_id = $1))");
const other = (t: Target) => t.room ?? t.peer;
/** Nome único da conversa, para o fixado e o "digitando". */
export const threadKey = (me: string, t: Target) => t.room ?? [me, t.peer].sort().join(":");

export type ChatMsg = {
  id: number;
  mine: boolean;
  from_id: string;
  name: string;
  color: string;
  avatar: string | null;
  kind: "text" | "image" | "audio" | "sticker" | "file";
  body: string | null;
  at: number;
  read: boolean;
  deleted: boolean;
  /** Tamanho em bytes (arquivos). */
  size: number | null;
  mime: string | null;
  reply: { id: number; name: string; kind: string; body: string | null } | null;
};

export type Reaction = { id: number; emoji: string; n: number; mine: boolean };
export type Pin = { id: number; kind: string; body: string | null; name: string };

/** Mensagens novas de uma conversa (id maior que `after`), já marcando como lidas, com reações, fixado e apagadas. */
export async function chatThread(user: Who, t: Target, after = 0) {
  const args = [user.id, other(t)];
  const rows = await q<Omit<ChatMsg, "reply"> & { reply_id: number | null; reply_name: string | null; reply_kind: string | null; reply_body: string | null }>(
    `select m.id::int id, m.from_id = $1 mine, m.from_id, a.name, a.color, ${AVATAR("a")} avatar, m.kind, m.body, m.mime,
            (extract(epoch from m.created_at) * 1000)::bigint::float8 at, m.read_at is not null as read, m.deleted_at is not null as deleted,
            case when m.kind = 'file' then octet_length(m.data) end size,
            r.id::int reply_id, ra.name reply_name, case when r.deleted_at is not null then 'gone' else r.kind end reply_kind, left(r.body, 90) reply_body
       from messages m join users a on a.id = m.from_id
       left join messages r on r.id = m.reply_to left join users ra on ra.id = r.from_id
      where ${within(t)} and m.id > $3
      order by m.id desc limit 80`,
    [...args, after],
  );
  if (t.room) {
    await q(
      `insert into room_reads (user_id, room, last_id) select $1, $2, coalesce(max(id), 0) from messages m where m.room = $2
       on conflict (user_id, room) do update set last_id = greatest(room_reads.last_id, excluded.last_id)`,
      args,
    );
  } else {
    await q("update messages set read_at = now() where to_id = $1 and from_id = $2::uuid and room is null and read_at is null", args);
  }
  const [seen, gone, reacts, pin] = await Promise.all([
    t.room
      ? [{ seen: 0 }]
      : q<{ seen: number }>("select coalesce(max(id), 0)::int seen from messages where from_id = $1 and to_id = $2::uuid and room is null and read_at is not null", args),
    after
      ? q<{ id: number }>(`select m.id::int id from messages m where ${within(t)} and m.id <= $3 and m.deleted_at > now() - interval '2 minutes'`, [...args, after])
      : [],
    q<Reaction>(
      `select x.message_id::int id, x.emoji, count(*)::int n, bool_or(x.user_id = $1) mine
         from reactions x join messages m on m.id = x.message_id
        where ${within(t)} and m.created_at > now() - interval '60 days' group by 1, 2 order by min(x.created_at)`,
      args,
    ),
    q<Pin>(
      `select m.id::int id, m.kind, left(m.body, 120) body, u.name
         from chat_pins p join messages m on m.id = p.message_id join users u on u.id = m.from_id
        where p.thread = $1 and m.deleted_at is null`,
      [threadKey(user.id, t)],
    ),
  ]);
  const messages = rows.reverse().map(({ reply_id, reply_name, reply_kind, reply_body, ...m }): ChatMsg => ({
    ...m,
    reply: reply_id ? { id: reply_id, name: reply_name ?? "Alguém", kind: reply_kind ?? "text", body: reply_body } : null,
  }));
  return { messages, seen: seen[0]?.seen ?? 0, gone: gone.map((g) => g.id), reacts, pin: pin[0] ?? null };
}

/** A mensagem `id` é de uma conversa que a pessoa enxerga? Devolve a conversa, ou null. */
export async function messageTarget(user: Who, id: number): Promise<(Target & { from_id: string }) | null> {
  const [m] = await q<{ from_id: string; to_id: string | null; room: string | null }>("select from_id, to_id, room from messages where id = $1 and deleted_at is null", [id]);
  if (!m) return null;
  if (m.room) return (await roomNames(user)).some((r) => r.id === m.room) ? { room: m.room, from_id: m.from_id } : null;
  if (m.from_id !== user.id && m.to_id !== user.id) return null;
  return { peer: m.from_id === user.id ? m.to_id! : m.from_id, from_id: m.from_id };
}

export type Found = { id: number; name: string; body: string; at: number };

/** Procura um texto nas mensagens (e nomes de arquivo) de uma conversa. */
export async function chatSearch(user: Who, t: Target, text: string) {
  const like = "%" + text.replace(/[%_\\]/g, (c) => "\\" + c) + "%";
  return q<Found>(
    `select m.id::int id, a.name, left(m.body, 200) body, (extract(epoch from m.created_at) * 1000)::bigint::float8 at
       from messages m join users a on a.id = m.from_id
      where ${within(t)} and m.deleted_at is null and m.kind in ('text', 'file') and m.body ilike $3
      order by m.id desc limit 30`,
    [user.id, other(t), like],
  );
}

/** Mensagens não lidas (conversas de dois e grupos): quantas, o id mais novo e as que chegaram depois de `after`. */
export async function chatUnread(user: Who, after: number) {
  const rooms = await roomNames(user);
  const ids = rooms.map((r) => r.id);
  const [[dm], [gr], fresh] = await Promise.all([
    q<{ unread: number; last: number }>("select count(*)::int unread, coalesce(max(id), 0)::int as last from messages where to_id = $1 and room is null and read_at is null", [user.id]),
    q<{ unread: number; last: number }>(
      `select count(*)::int unread, coalesce(max(m.id), 0)::int as last from messages m
        where m.room = any($2::text[]) and m.from_id <> $1 and m.deleted_at is null
          and m.id > coalesce((select last_id from room_reads x where x.user_id = $1 and x.room = m.room), 0)`,
      [user.id, ids],
    ),
    q<ChatFresh>(
      `select m.id::int id, m.from_id, u.name, m.kind, left(m.body, 80) body, m.room
         from messages m join users u on u.id = m.from_id
        where m.id > $3 and m.deleted_at is null and m.from_id <> $1
          and ((m.to_id = $1 and m.room is null and m.read_at is null)
            or (m.room = any($2::text[]) and m.id > coalesce((select last_id from room_reads x where x.user_id = $1 and x.room = m.room), 0)))
        order by m.id desc limit 3`,
      [user.id, ids, after],
    ),
  ]);
  return {
    unread: dm.unread + gr.unread,
    last: Math.max(dm.last, gr.last),
    fresh: fresh.map((f) => ({ ...f, room_name: f.room ? (rooms.find((r) => r.id === f.room)?.name ?? "Grupo") : null })),
  };
}

/* ───────────── "digitando…" (só na memória do servidor) ───────────── */

type Typing = { name: string; kind: 1 | 2; until: number };
const typing = new Map<string, Map<string, Typing>>();

/** Anota que a pessoa está digitando (1) ou gravando áudio (2) numa conversa, e devolve quem mais está. */
export function typingIn(thread: string, me: { id: string; name: string }, kind: 0 | 1 | 2) {
  const now = Date.now();
  let room = typing.get(thread);
  if (kind) {
    if (!room) typing.set(thread, (room = new Map()));
    room.set(me.id, { name: me.name, kind, until: now + 7000 });
  } else room?.delete(me.id);
  const others: { name: string; kind: 1 | 2 }[] = [];
  for (const [id, t] of room ?? []) {
    if (t.until < now) room!.delete(id);
    else if (id !== me.id) others.push({ name: t.name.split(" ")[0], kind: t.kind });
  }
  if (room && room.size === 0) typing.delete(thread);
  return others;
}
