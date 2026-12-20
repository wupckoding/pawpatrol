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

export async function linksOf(userId: string) {
  return q<LinkRow>(
    `select l.id, l.url, l.title, l.status, l.note, l.checked_at, l.group_id, g.name group_name
       from links l join groups g on g.id = l.group_id
      where l.owner_id = $1
      order by g.name, l.seq`,
    [userId],
  );
}

export async function countsOf(userId: string | null) {
  const [row] = await q<Counts>(
    `select ${counts()} from links where ($1::uuid is null or owner_id = $1)`,
    [userId],
  );
  return row;
}

export type Day = { day: string; n: number };

/** Links distintos verificados por dia (últimos `days` dias). */
export async function series(userId: string | null, days = 7) {
  return q<Day>(
    `with d as (
       select generate_series((now() at time zone $1)::date - ($3::int - 1), (now() at time zone $1)::date, interval '1 day')::date as day)
     select to_char(d.day, 'YYYY-MM-DD') as day, coalesce(c.n, 0)::int n
       from d left join (
         select (created_at at time zone $1)::date as day, count(distinct link_id) n
           from checks where ($2::uuid is null or user_id = $2) group by 1) c using (day)
      order by d.day`,
    [TZ, userId, days],
  );
}

export async function minutesToday(userId: string) {
  const [row] = await q<{ m: number }>(
    `select coalesce((select active_minutes from activity_days
       where user_id = $1 and day = (now() at time zone $2)::date), 0)::int m`,
    [userId, TZ],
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
            coalesce(u.last_seen_at > now() - interval '2 minutes', false) online,
            coalesce(l.total,0)::int total, coalesce(l.ok,0)::int ok,
            coalesce(l.broken,0)::int broken, coalesce(l.pending,0)::int pending,
            coalesce(c.today,0)::int checks_today, coalesce(c.week,0)::int checks_7d,
            coalesce(a.active_minutes,0)::int minutes_today,
            (select count(*) from groups g where g.owner_id = u.id)::int groups
       from users u
       left join (select owner_id, ${counts()} from links group by 1) l on l.owner_id = u.id
       left join (
         select user_id,
                count(distinct link_id) filter (where (created_at at time zone $1)::date = (now() at time zone $1)::date) today,
                count(distinct (link_id, (created_at at time zone $1)::date)) week
           from checks where created_at > now() - interval '7 days' group by 1) c on c.user_id = u.id
       left join activity_days a on a.user_id = u.id and a.day = (now() at time zone $1)::date
      order by u.role desc, u.name`,
    [TZ],
  );
}

export type FeedRow = {
  id: string;
  name: string;
  color: string;
  status: "ok" | "broken";
  url: string;
  title: string | null;
  created_at: Date;
};

export async function feed(limit = 12) {
  return q<FeedRow>(
    `select c.id::text, u.name, u.color, c.status, l.url, l.title, c.created_at
       from checks c join users u on u.id = c.user_id join links l on l.id = c.link_id
      order by c.created_at desc limit $1`,
    [limit],
  );
}

export type AdminLink = LinkRow & { owner_id: string; owner_name: string; owner_color: string };

export async function adminLinks(f: { owner?: string; status?: string; search?: string }) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (f.owner) where.push(`l.owner_id = $${params.push(f.owner)}`);
  if (f.status) where.push(`l.status = $${params.push(f.status)}`);
  if (f.search) {
    const i = params.push(like(f.search));
    where.push(`(l.url ilike $${i} or l.title ilike $${i} or g.name ilike $${i})`);
  }
  const w = where.length ? "where " + where.join(" and ") : "";
  const rows = await q<AdminLink>(
    `select l.id, l.url, l.title, l.status, l.note, l.checked_at, l.group_id, g.name group_name,
            u.id owner_id, u.name owner_name, u.color owner_color
       from links l join groups g on g.id = l.group_id join users u on u.id = l.owner_id
       ${w} order by l.seq desc limit 300`,
    params,
  );
  const [{ n }] = await q<{ n: number }>(
    `select count(*)::int n from links l join groups g on g.id = l.group_id ${w}`,
    params,
  );
  return { rows, total: n };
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
  exact: boolean;
};

/** De quem é este link? Casa pela URL normalizada; depois por trecho. */
export async function lookup(key: string, text: string) {
  return q<LookupHit>(
    `select l.id, l.url, l.title, l.status, l.checked_at, g.name group_name,
            u.name owner_name, u.username owner_username, u.color owner_color,
            (l.url_key = $1) exact
       from links l join groups g on g.id = l.group_id join users u on u.id = l.owner_id
      where l.url_key = $1 or l.url_key ilike $2 or l.title ilike $2
      order by (l.url_key = $1) desc, l.created_at desc limit 8`,
    [key, like(text)],
  );
}
