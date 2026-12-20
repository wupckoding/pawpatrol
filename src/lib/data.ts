import "server-only";
import { q, TZ } from "./db";

export type Status = "pending" | "ok" | "broken";

export type LinkRow = {
  id: string;
  url: string;
  title: string | null;
  status: Status;
  note: string | null;
  checked_at: Date | null;
  group_id: string;
  group_name: string;
};

export type Counts = { total: number; ok: number; broken: number; pending: number };

const counts = (t = "") => `count(${t ? t + ".id" : "*"})::int total,
  count(*) filter (where ${t ? t + "." : ""}status='ok')::int ok,
  count(*) filter (where ${t ? t + "." : ""}status='broken')::int broken,
  count(*) filter (where ${t ? t + "." : ""}status='pending')::int pending`;

const like = (s: string) => "%" + s.replace(/[%_\\]/g, (c) => "\\" + c) + "%";

/** "Hoje" no fuso do painel, como expressão SQL ($1 = fuso). */
const TODAY = "(now() at time zone $1)::date";
/** Um link conta uma vez por dia; verificações de links já excluídos continuam valendo. */
const DISTINCT_LINK = "count(distinct coalesce(link_id::text, 'x' || id::text))";

/* ───────────── Funcionário ───────────── */

export async function linksOf(userId: string) {
  return q<LinkRow>(
    `select l.id, l.url, l.title, l.status, l.note, l.checked_at, l.group_id, g.name group_name
       from links l join groups g on g.id = l.group_id
      where l.owner_id = $1
      order by g.name, l.seq`,
    [userId],
  );
}

/** Totais de uma pessoa, ou do time ativo inteiro quando `userId` é null. */
export async function countsOf(userId: string | null) {
  const [row] = await q<Counts>(
    `select ${counts("l")} from links l join users u on u.id = l.owner_id
      where ($1::uuid is null and u.active) or l.owner_id = $1`,
    [userId],
  );
  return row;
}

export type Day = { day: string; n: number };

/** Links distintos verificados por dia (últimos `days` dias). */
export async function series(userId: string | null, days = 7) {
  return q<Day>(
    `with d as (
       select generate_series(${TODAY} - ($3::int - 1), ${TODAY}, interval '1 day')::date as day)
     select to_char(d.day, 'YYYY-MM-DD') as day, coalesce(c.n, 0)::int n
       from d left join (
         select (created_at at time zone $1)::date as day, ${DISTINCT_LINK} n
           from checks
          where ($2::uuid is null or user_id = $2) and created_at > now() - make_interval(days => $3::int + 1)
          group by 1) c using (day)
      order by d.day`,
    [TZ, userId, days],
  );
}

export async function minutesToday(userId: string) {
  const [row] = await q<{ m: number }>(
    `select coalesce((select active_minutes from activity_days where user_id = $2 and day = ${TODAY}), 0)::int m`,
    [TZ, userId],
  );
  return row.m;
}

export type GroupProgress = { id: string; name: string } & Counts;

export async function groupsOf(userId: string) {
  return q<GroupProgress>(
    `select g.id, g.name, ${counts("l")}
       from groups g left join links l on l.group_id = g.id
      where g.owner_id = $1 group by g.id order by g.name`,
    [userId],
  );
}

/** Registra presença: marca "visto agora" e soma 1 minuto ativo (no máximo 1 a cada 55 s). */
export async function touch(userId: string) {
  await q(
    `with u as (
       update users set last_seen_at = now()
        where id = $2 and (last_seen_at is null or last_seen_at < now() - interval '55 seconds')
        returning id)
     insert into activity_days (user_id, day, active_minutes)
     select id, ${TODAY}, 1 from u
     on conflict (user_id, day) do update set active_minutes = activity_days.active_minutes + 1`,
    [TZ, userId],
  );
}

/* ───────────── Admin: equipe e atividade ───────────── */

export type TeamRow = {
  id: string;
  name: string;
  username: string;
  role: "admin" | "member";
  color: string;
  active: boolean;
  last_seen_at: Date | null;
  online: boolean;
  checks_today: number;
  checks_7d: number;
  minutes_today: number;
  groups: number;
} & Counts;

export async function team() {
  return q<TeamRow>(
    `select u.id, u.name, u.username, u.role, u.color, u.active, u.last_seen_at,
            coalesce(u.active and u.last_seen_at > now() - interval '2 minutes', false) online,
            coalesce(l.total,0)::int total, coalesce(l.ok,0)::int ok,
            coalesce(l.broken,0)::int broken, coalesce(l.pending,0)::int pending,
            coalesce(c.today,0)::int checks_today, coalesce(c.week,0)::int checks_7d,
            coalesce(a.active_minutes,0)::int minutes_today,
            (select count(*) from groups g where g.owner_id = u.id)::int groups
       from users u
       left join (select owner_id, ${counts()} from links group by 1) l on l.owner_id = u.id
       left join (
         select user_id,
                ${DISTINCT_LINK} filter (where (created_at at time zone $1)::date = ${TODAY}) today,
                count(distinct (coalesce(link_id::text, 'x' || id::text), (created_at at time zone $1)::date)) week
           from checks
          where (created_at at time zone $1)::date > ${TODAY} - 7
          group by 1) c on c.user_id = u.id
       left join activity_days a on a.user_id = u.id and a.day = ${TODAY}
      order by u.active desc, u.role, u.name`,
    [TZ],
  );
}

export async function person(id: string) {
  const rows = await team();
  return rows.find((r) => r.id === id) ?? null;
}

export type FeedRow = {
  id: string;
  name: string;
  color: string;
  status: "ok" | "broken";
  url: string | null;
  title: string | null;
  created_at: Date;
};

export async function feed(limit = 12, userId: string | null = null) {
  return q<FeedRow>(
    `select c.id::text, u.name, u.color, c.status, l.url, l.title, c.created_at
       from checks c join users u on u.id = c.user_id left join links l on l.id = c.link_id
      where ($2::uuid is null or c.user_id = $2)
      order by c.created_at desc limit $1`,
    [limit, userId],
  );
}

export type DayActivity = { day: string; n: number; minutes: number };

/** Verificações e tempo ativo de uma pessoa, dia a dia. */
export async function activityOf(userId: string, days = 14) {
  return q<DayActivity>(
    `with d as (
       select generate_series(${TODAY} - ($3::int - 1), ${TODAY}, interval '1 day')::date as day)
     select to_char(d.day, 'YYYY-MM-DD') as day, coalesce(c.n, 0)::int n, coalesce(a.active_minutes, 0)::int minutes
       from d
       left join (
         select (created_at at time zone $1)::date as day, ${DISTINCT_LINK} n
           from checks where user_id = $2 group by 1) c using (day)
       left join activity_days a on a.user_id = $2 and a.day = d.day
      order by d.day`,
    [TZ, userId, days],
  );
}

/* ───────────── Admin: links ───────────── */

export type AdminLink = LinkRow & { owner_id: string; owner_name: string; owner_color: string };
export const PAGE_SIZE = 50;

export async function adminLinks(f: { owner?: string; status?: string; search?: string; page?: number; all?: boolean }) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (f.owner) where.push(`l.owner_id = $${params.push(f.owner)}`);
  if (f.status) where.push(`l.status = $${params.push(f.status)}`);
  if (f.search) {
    const i = params.push(like(f.search));
    where.push(`(l.url ilike $${i} or l.title ilike $${i} or g.name ilike $${i} or u.name ilike $${i} or l.note ilike $${i})`);
  }
  const w = where.length ? "where " + where.join(" and ") : "";
  const from = "from links l join groups g on g.id = l.group_id join users u on u.id = l.owner_id";
  const [{ n }] = await q<{ n: number }>(`select count(*)::int n ${from} ${w}`, params);
  const pages = Math.max(1, Math.ceil(n / PAGE_SIZE));
  const page = Math.max(1, Math.min(f.page ?? 1, pages));
  const rows = await q<AdminLink>(
    `select l.id, l.url, l.title, l.status, l.note, l.checked_at, l.group_id, g.name group_name,
            u.id owner_id, u.name owner_name, u.color owner_color
       ${from} ${w} order by l.seq desc
       ${f.all ? "limit 50000" : `limit ${PAGE_SIZE} offset ${(page - 1) * PAGE_SIZE}`}`,
    params,
  );
  return { rows, total: n, page, pages };
}

export type LookupHit = {
  id: string;
  url: string;
  title: string | null;
  status: Status;
  checked_at: Date | null;
  group_name: string;
  owner_name: string;
  owner_username: string;
  owner_color: string;
  owner_active: boolean;
  /** exact = mesmo endereço · similar = mesmo endereço com outros parâmetros · partial = trecho */
  match: "exact" | "similar" | "partial";
};

/** De quem é este link? Casa pela URL normalizada; depois sem parâmetros; depois por trecho. */
export async function lookup(key: string, keyNoQuery: string, text: string, limit = 8) {
  return q<LookupHit>(
    `select l.id, l.url, l.title, l.status, l.checked_at, g.name group_name,
            u.name owner_name, u.username owner_username, u.color owner_color, u.active owner_active,
            case when l.url_key = $1 then 'exact'
                 when $2 <> '' and split_part(l.url_key, '?', 1) = $2 then 'similar'
                 else 'partial' end as match
       from links l join groups g on g.id = l.group_id join users u on u.id = l.owner_id
      where l.url_key = $1
         or ($2 <> '' and split_part(l.url_key, '?', 1) = $2)
         or ($3 <> '' and (l.url_key ilike $4 or l.title ilike $4))
      order by (l.url_key = $1) desc, ($2 <> '' and split_part(l.url_key, '?', 1) = $2) desc, u.active desc, l.seq desc
      limit $5`,
    [key, keyNoQuery, text, like(text), limit],
  );
}
