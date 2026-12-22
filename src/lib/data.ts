import "server-only";
import { AVATAR, q, TZ } from "./db";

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
  avatar: string | null;
  bio: string | null;
  active: boolean;
  last_seen_at: Date | null;
  online: boolean;
  checks_today: number;
  checks_7d: number;
  minutes_today: number;
  groups: number;
  leader_id: string | null;
  leader_name: string | null;
} & Counts;

export async function team() {
  return q<TeamRow>(
    `select u.id, u.name, u.username, u.role, u.color, u.bio, ${AVATAR("u")} avatar, u.active, u.last_seen_at, u.leader_id,
            (select name from users b where b.id = u.leader_id) leader_name,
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
  avatar: string | null;
  status: "ok" | "broken";
  url: string | null;
  title: string | null;
  created_at: Date;
};

export async function feed(limit = 12, userId: string | null = null) {
  return q<FeedRow>(
    `select c.id::text, u.name, u.color, ${AVATAR("u")} avatar, c.status, l.url, l.title, c.created_at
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

export type AdminLink = LinkRow & { owner_id: string; owner_name: string; owner_color: string; owner_avatar: string | null };
export const PAGE_SIZE = 50;

export type LinkFilter = { owner?: string; status?: string; search?: string };
const LINKS_FROM = "from links l join groups g on g.id = l.group_id join users u on u.id = l.owner_id";

/** Monta o filtro da tela de links distribuídos (a exclusão em massa usa o mesmo, para apagar só o que está na tela). */
function linkWhere(f: LinkFilter) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (f.owner) where.push(`l.owner_id = $${params.push(f.owner)}`);
  if (f.status) where.push(`l.status = $${params.push(f.status)}`);
  if (f.search) {
    const i = params.push(like(f.search));
    where.push(`(l.url ilike $${i} or l.title ilike $${i} or g.name ilike $${i} or u.name ilike $${i} or l.note ilike $${i})`);
  }
  return { w: where.length ? "where " + where.join(" and ") : "", params };
}

/** Exclui todos os links distribuídos que casam com o filtro. Devolve quantos saíram. */
export async function deleteAssigned(f: LinkFilter) {
  const { w, params } = linkWhere(f);
  const rows = await q(`delete from links where id in (select l.id ${LINKS_FROM} ${w}) returning id`, params);
  return rows.length;
}

export async function adminLinks(f: LinkFilter & { page?: number; all?: boolean }) {
  const { w, params } = linkWhere(f);
  const from = LINKS_FROM;
  const [{ n }] = await q<{ n: number }>(`select count(*)::int n ${from} ${w}`, params);
  const pages = Math.max(1, Math.ceil(n / PAGE_SIZE));
  const page = Math.max(1, Math.min(f.page ?? 1, pages));
  const rows = await q<AdminLink>(
    `select l.id, l.url, l.title, l.status, l.note, l.checked_at, l.group_id, g.name group_name,
            u.id owner_id, u.name owner_name, u.color owner_color, ${AVATAR("u")} owner_avatar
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
  owner_avatar: string | null;
  owner_active: boolean;
  /** exact = mesmo endereço · similar = mesmo endereço com outros parâmetros · partial = trecho */
  match: "exact" | "similar" | "partial";
};

/** De quem é este link? Casa pela URL normalizada; depois sem parâmetros; depois por trecho. */
export async function lookup(key: string, keyNoQuery: string, text: string, limit = 8) {
  return q<LookupHit>(
    `select l.id, l.url, l.title, l.status, l.checked_at, g.name group_name,
            u.name owner_name, u.username owner_username, u.color owner_color, ${AVATAR("u")} owner_avatar, u.active owner_active,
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

/* ───────────── Estoque (links sem dono, esperando distribuição) ───────────── */

export type StockBatch = { batch: string; n: number; controls: number };

export async function stock() {
  return q<StockBatch>(
    `select coalesce(batch, '') batch, count(*)::int n, count(expected)::int controls
       from links where owner_id is null group by 1 order by min(seq)`,
  );
}

export type StockLink = { id: string; url: string; title: string | null; batch: string | null; expected: "ok" | "broken" | null };

export async function stockLinks(batch: string | null, limit = 40) {
  return q<StockLink>(
    `select id, url, title, batch, expected from links
      where owner_id is null and ($1::text is null or coalesce(batch, '') = $1)
      order by seq limit $2`,
    [batch, limit],
  );
}

/* ───────────── Equipe de um líder ───────────── */

/** As pessoas que este usuário trouxe (contas criadas por ele). */
export async function reportsOf(leaderId: string) {
  return (await team()).filter((p) => p.leader_id === leaderId);
}

/* ───────────── Prova de trabalho ───────────── */

export type Rules = { proofBroken: boolean; proofPct: number; minSeconds: number; dailyGoal: number };
const DEFAULT_RULES: Rules = { proofBroken: true, proofPct: 20, minSeconds: 5, dailyGoal: 0 };

export async function rules(): Promise<Rules> {
  const rows = await q<{ key: string; value: string }>("select key, value from settings");
  const m = new Map(rows.map((r) => [r.key, r.value]));
  const num = (k: string, d: number, max: number) => {
    const n = Number(m.get(k));
    return Number.isFinite(n) && m.has(k) ? Math.max(0, Math.min(max, Math.round(n))) : d;
  };
  return {
    proofBroken: m.has("proof_broken") ? m.get("proof_broken") === "1" : DEFAULT_RULES.proofBroken,
    proofPct: num("proof_pct", DEFAULT_RULES.proofPct, 100),
    minSeconds: num("min_seconds", DEFAULT_RULES.minSeconds, 600),
    dailyGoal: num("daily_goal", DEFAULT_RULES.dailyGoal, 100000),
  };
}

export type AuditRow = {
  id: string;
  name: string;
  color: string;
  avatar: string | null;
  leader_name: string | null;
  checks: number;
  median_s: number | null;
  controls: number;
  controls_ok: number;
  proofs_ok: number;
  proofs_bad: number;
  proofs_wait: number;
  /** 0 a 100, ou null quando ainda não há isca nem print avaliado. */
  score: number | null;
};

/** Confiabilidade de cada funcionário nos últimos 30 dias. */
export async function audit() {
  const rows = await q<Omit<AuditRow, "score">>(
    `select u.id, u.name, u.color, ${AVATAR("u")} avatar, (select name from users b where b.id = u.leader_id) leader_name,
            coalesce(c.checks, 0)::int checks, c.median_s::int median_s,
            coalesce(c.controls, 0)::int controls, coalesce(c.controls_ok, 0)::int controls_ok,
            coalesce(p.ok, 0)::int proofs_ok, coalesce(p.bad, 0)::int proofs_bad, coalesce(p.wait, 0)::int proofs_wait
       from users u
       left join (
         select user_id, count(*) checks,
                percentile_cont(0.5) within group (order by seconds) filter (where seconds is not null) median_s,
                count(*) filter (where expected is not null) controls,
                count(*) filter (where expected = status) controls_ok
           from checks where created_at > now() - interval '30 days' group by 1) c on c.user_id = u.id
       left join (
         select user_id,
                count(*) filter (where review = 'approved') ok,
                count(*) filter (where review = 'rejected') bad,
                count(*) filter (where review = 'pending') wait
           from proofs where created_at > now() - interval '30 days' group by 1) p on p.user_id = u.id
      where u.role = 'member' and u.active
      order by u.name`,
  );
  return rows.map((r): AuditRow => {
    const total = r.controls + r.proofs_ok + r.proofs_bad;
    return { ...r, score: total ? Math.round(((r.controls_ok + r.proofs_ok) / total) * 100) : null };
  });
}

export type ProofRow = { id: string; user_name: string; user_color: string; user_avatar: string | null; status: "ok" | "broken"; url: string; created_at: Date };

export async function proofQueue(limit = 24) {
  const [{ n }] = await q<{ n: number }>("select count(*)::int n from proofs where review = 'pending'");
  const rows = await q<ProofRow>(
    `select p.id, u.name user_name, u.color user_color, ${AVATAR("u")} user_avatar, p.status, p.url, p.created_at
       from proofs p join users u on u.id = p.user_id
      where p.review = 'pending' order by p.created_at limit $1`,
    [limit],
  );
  return { rows, total: n };
}

export type Miss = { id: string; name: string; color: string; avatar: string | null; status: string; expected: string; url: string | null; created_at: Date };

/** Iscas que alguém marcou errado (últimos 30 dias). */
export async function misses(limit = 20) {
  return q<Miss>(
    `select c.id::text, u.name, u.color, ${AVATAR("u")} avatar, c.status, c.expected, l.url, c.created_at
       from checks c join users u on u.id = c.user_id left join links l on l.id = c.link_id
      where c.expected is not null and c.expected <> c.status and c.created_at > now() - interval '30 days'
      order by c.created_at desc limit $1`,
    [limit],
  );
}

/* ───────────── Pessoas e ranking (visível para todo o time) ───────────── */

export type Peer = {
  id: string;
  name: string;
  username: string;
  role: "admin" | "member";
  color: string;
  avatar: string | null;
  bio: string | null;
  online: boolean;
  leader_name: string | null;
  week: number;
};

/** Todas as contas ativas, com foto, frase e quantos links cada um verificou em 7 dias. */
export async function peers() {
  return q<Peer>(
    `select u.id, u.name, u.username, u.role, u.color, u.bio, ${AVATAR("u")} avatar,
            coalesce(u.last_seen_at > now() - interval '2 minutes', false) online,
            (select name from users b where b.id = u.leader_id) leader_name,
            coalesce(c.week, 0)::int week
       from users u
       left join (
         select user_id, count(distinct (coalesce(link_id::text, 'x' || id::text), (created_at at time zone $1)::date)) week
           from checks where (created_at at time zone $1)::date > ${TODAY} - 7 group by 1) c on c.user_id = u.id
      where u.active
      order by u.role, u.name`,
    [TZ],
  );
}

/** Números que viram bolinhas no menu: pendentes de quem está logado, e para o admin a fila de prints e o estoque. */
export async function badges(userId: string, isAdmin: boolean) {
  const [row] = await q<{ pending: number; proofs: number; stock: number; online: number }>(
    `select (select count(*) from links where owner_id = $1 and status = 'pending')::int pending,
            (select count(*) from proofs where review = 'pending' and $2)::int proofs,
            (select count(*) from links where owner_id is null and $2)::int stock,
            (select count(*) from users where $2 and active and role = 'member' and last_seen_at > now() - interval '2 minutes')::int online`,
    [userId, isAdmin],
  );
  return row;
}

/* ───────────── Ao vivo ───────────── */

/** working = copiou ou marcou um link há pouco · online = mexendo no painel · away = painel aberto, parado · offline */
export type LiveState = "working" | "online" | "away" | "offline";

export type LivePerson = {
  id: string;
  name: string;
  color: string;
  avatar: string | null;
  leader_name: string | null;
  state: LiveState;
  /** Segundos desde a última vez que mexeu no painel / que o painel deu sinal; null = nunca. */
  seen_s: number | null;
  ping_s: number | null;
  /** Link que a pessoa copiou/abriu e ainda não marcou (últimos 15 min). */
  open_title: string | null;
  open_url: string | null;
  open_s: number | null;
  /** Última verificação. */
  last_status: "ok" | "broken" | null;
  last_title: string | null;
  last_url: string | null;
  check_s: number | null;
  hour: number;
  today: number;
  week: number;
  minutes_today: number;
  pending: number;
  total: number;
};

export type Live = {
  people: LivePerson[];
  /** Verificações do time nos últimos 60 minutos, em 12 blocos de 5 minutos (o último é o mais recente). */
  buckets: number[];
  feed: { id: string; name: string; color: string; avatar: string | null; status: "ok" | "broken"; url: string | null; title: string | null; s: number }[];
  goal: number;
};

const ORDER: Record<LiveState, number> = { working: 0, online: 1, away: 2, offline: 3 };

export async function live(): Promise<Live> {
  const [rows, buckets, recent, r] = await Promise.all([
    q<Omit<LivePerson, "state">>(
      `select u.id, u.name, u.color, ${AVATAR("u")} avatar,
              (select name from users b where b.id = u.leader_id) leader_name,
              extract(epoch from now() - u.last_seen_at)::int seen_s,
              extract(epoch from now() - u.ping_at)::int ping_s,
              o.title open_title, o.url open_url, extract(epoch from now() - o.opened_at)::int open_s,
              c.status last_status, c.title last_title, c.url last_url, extract(epoch from now() - c.created_at)::int check_s,
              coalesce(h.hour, 0)::int as hour, coalesce(h.today, 0)::int today, coalesce(h.week, 0)::int week,
              coalesce(a.active_minutes, 0)::int minutes_today,
              coalesce(l.pending, 0)::int pending, coalesce(l.total, 0)::int total
         from users u
         left join lateral (
           select title, url, opened_at from links
            where owner_id = u.id and status = 'pending' and opened_at > now() - interval '15 minutes'
            order by opened_at desc limit 1) o on true
         left join lateral (
           select k.status, k.created_at, l.title, l.url from checks k left join links l on l.id = k.link_id
            where k.user_id = u.id order by k.created_at desc limit 1) c on true
         left join (
           select user_id,
                  count(*) filter (where created_at > now() - interval '1 hour') as hour,
                  ${DISTINCT_LINK} filter (where (created_at at time zone $1)::date = ${TODAY}) today,
                  count(distinct (coalesce(link_id::text, 'x' || id::text), (created_at at time zone $1)::date)) week
             from checks where (created_at at time zone $1)::date > ${TODAY} - 7 group by 1) h on h.user_id = u.id
         left join activity_days a on a.user_id = u.id and a.day = ${TODAY}
         left join (select owner_id, count(*) total, count(*) filter (where status = 'pending') pending from links group by 1) l on l.owner_id = u.id
        where u.active and u.role = 'member'`,
      [TZ],
    ),
    q<{ n: number }>(
      `select count(c.id)::int n
         from generate_series(0, 11) g(i)
         left join checks c on c.created_at > now() - interval '60 minutes'
              and floor(extract(epoch from now() - c.created_at) / 300)::int = 11 - g.i
        group by g.i order by g.i`,
    ),
    q<Live["feed"][number]>(
      `select c.id::text, u.name, u.color, ${AVATAR("u")} avatar, c.status, l.url, l.title,
              extract(epoch from now() - c.created_at)::int s
         from checks c join users u on u.id = c.user_id left join links l on l.id = c.link_id
        order by c.created_at desc limit 14`,
    ),
    rules(),
  ]);
  const people = rows
    .map((p): LivePerson => {
      const work = Math.min(p.open_s ?? Infinity, p.check_s ?? Infinity);
      const state: LiveState = work <= 180 ? "working" : (p.seen_s ?? Infinity) <= 120 ? "online" : (p.ping_s ?? Infinity) <= 150 ? "away" : "offline";
      return { ...p, state };
    })
    .sort((a, b) => ORDER[a.state] - ORDER[b.state] || b.today - a.today || a.name.localeCompare(b.name));
  return { people, buckets: buckets.map((b) => b.n), feed: recent, goal: r.dailyGoal };
}

/* ───────────── Sessões (aparelhos conectados) ───────────── */

export type SessionRow = { id: string; ip: string | null; user_agent: string | null; created_at: Date; current: boolean };

export async function sessionsOf(userId: string, currentHash: string) {
  return q<SessionRow>(
    `select left(token_hash, 12) id, ip, user_agent, created_at, token_hash = $2 current
       from sessions where user_id = $1 and expires_at > now() order by (token_hash = $2) desc, created_at desc`,
    [userId, currentHash],
  );
}

/* ───────────── Atividades e avisos ───────────── */

export type EventKind = "pass" | "proof_ok" | "proof_bad" | "done" | "stock" | "join" | "notice" | "pdf" | "work_on" | "work_off" | "goal" | "lead" | "record" | "medal" | "elo";

export type EventRow = {
  id: number;
  kind: EventKind;
  n: number | null;
  detail: string | null;
  /** Segundos desde que aconteceu. */
  s: number;
  actor_id: string | null;
  actor_name: string | null;
  target_id: string | null;
  target_name: string | null;
};

/** Registra uma atividade. Nunca derruba a ação que a gerou. */
export async function logEvent(kind: EventKind, actor: string, target: string | null, n: number | null = null, detail: string | null = null) {
  await q("insert into events (kind, actor_id, target_id, n, detail) values ($1,$2,$3,$4,$5)", [kind, actor, target, n, detail]).catch((e) =>
    console.error("[pawpatrol] logEvent:", e),
  );
}

const EVENT = `select e.id::int id, e.kind, e.n, e.detail, extract(epoch from now() - e.created_at)::int s,
                      e.actor_id, a.name actor_name, e.target_id, t.name target_name
                 from events e left join users a on a.id = e.actor_id left join users t on t.id = e.target_id`;

/** Linha do tempo. userId null = tudo (admin); senão, o que a pessoa fez ou recebeu. */
export async function activity(limit = 12, userId: string | null = null) {
  return q<EventRow>(`${EVENT} where $1::uuid is null or e.actor_id = $1 or e.target_id = $1 or e.kind in ('notice', 'pdf', 'work_on', 'work_off', 'goal', 'lead', 'record', 'medal', 'elo') order by e.id desc limit $2`, [userId, limit]);
}

// Avisos de uma pessoa ($1; $2 = é admin): o que fizeram para ela, e quem zerou os links (para o admin e o líder).
const INBOX = `(e.actor_id is distinct from $1 or e.kind in ('goal', 'lead', 'record', 'medal', 'elo'))
   and ((e.target_id = $1 and e.kind in ('pass', 'proof_ok', 'proof_bad'))
     or (e.kind = 'done' and ($2 or a.leader_id = $1))
     or e.kind in ('notice', 'pdf', 'work_on', 'work_off', 'goal', 'lead', 'record', 'medal', 'elo'))`;

/** Avisos: quantos não vistos, o id mais novo e os `limit` mais recentes com id maior que `after`. */
export async function inbox(user: { id: string; role: "admin" | "member" }, limit = 20, after = 0) {
  const who = [user.id, user.role === "admin"];
  const [[sum], items] = await Promise.all([
    q<{ unread: number; last: number; seen: number }>(
      `select count(e.id) filter (where e.id > u.notif_seen)::int unread, coalesce(max(e.id), 0)::int as last, u.notif_seen::int seen
         from users u left join (events e left join users a on a.id = e.actor_id) on ${INBOX}
        where u.id = $1::uuid group by u.notif_seen`,
      who,
    ),
    q<EventRow>(`${EVENT} where ${INBOX} and e.id > $3 order by e.id desc limit $4`, [...who, after, limit]),
  ]);
  return { unread: sum?.unread ?? 0, last: sum?.last ?? 0, seen: sum?.seen ?? 0, items };
}

/* ───────────── Avisos ───────────── */

export type Tone = "info" | "warn" | "bad" | "ok";

export type Notice = {
  id: number;
  body: string;
  tone: Tone;
  author: string | null;
  author_color: string | null;
  author_avatar: string | null;
  /** Segundos desde a publicação. */
  s: number;
  edited: boolean;
  /** Está fixado como banner no topo agora. */
  pinned: boolean;
  has_image: boolean;
  has_audio: boolean;
  /** Muda a cada edição: entra no endereço da foto e do áudio para o navegador não mostrar a versão antiga. */
  v: number;
};

const NOTICE = `select n.id::int id, n.body, n.tone, u.name author, u.color author_color, ${AVATAR("u")} author_avatar,
                       extract(epoch from now() - n.created_at)::int s, n.edited_at is not null edited,
                       (n.pinned and (n.expires_at is null or n.expires_at > now())) pinned,
                       n.image is not null has_image, n.audio is not null has_audio,
                       extract(epoch from coalesce(n.edited_at, n.created_at))::int v
                  from notices n left join users u on u.id = n.created_by`;

/** Avisos fixados no topo do painel agora, do mais novo para o mais antigo. */
export async function notices() {
  return q<Notice>(`${NOTICE} where n.pinned and (n.expires_at is null or n.expires_at > now()) order by n.id desc limit 6`);
}

/** Todos os avisos, para a aba Avisos. */
export async function noticeFeed(limit = 60) {
  return q<Notice>(`${NOTICE} order by n.id desc limit $1`, [limit]);
}

/* ───────────── Chat ───────────── */

export type ChatPeer = {
  id: string;
  name: string;
  username: string;
  color: string;
  avatar: string | null;
  role: "admin" | "member";
  online: boolean;
  unread: number;
  last_kind: "text" | "image" | "audio" | "sticker" | "file" | null;
  last_body: string | null;
  last_mine: boolean | null;
  last_s: number | null;
  /** Elo e sequência de dias (vêm do ranking). */
  elo?: number;
  streak?: number;
};

/** Todo mundo com quem dá para conversar; primeiro quem tem conversa mais recente. */
export async function chatPeers(me: string) {
  return q<ChatPeer>(
    `select u.id, u.name, u.username, u.color, ${AVATAR("u")} avatar, u.role,
            coalesce(u.last_seen_at > now() - interval '2 minutes', false) online,
            (select count(*)::int from messages m where m.from_id = u.id and m.to_id = $1 and m.read_at is null) unread,
            case when l.deleted_at is not null then 'text' else l.kind end last_kind,
            case when l.deleted_at is not null then 'Mensagem apagada' else left(l.body, 80) end last_body, l.from_id = $1 last_mine, extract(epoch from now() - l.created_at)::int last_s
       from users u
       left join lateral (
         select kind, body, from_id, created_at, deleted_at from messages m
          where (m.from_id = u.id and m.to_id = $1) or (m.from_id = $1 and m.to_id = u.id)
          order by m.id desc limit 1) l on true
      where u.active and u.id <> $1
      order by l.created_at desc nulls last, u.name`,
    [me],
  );
}

export type ChatFresh = { id: number; from_id: string; name: string; kind: "text" | "image" | "audio" | "sticker" | "file"; body: string | null; room: string | null; room_name?: string | null };

/* ───────────── PDFs ───────────── */

export type Pdf = { id: number; title: string; filename: string; size: number; author: string | null; s: number };

export async function pdfList() {
  return q<Pdf>(
    `select p.id::int id, p.title, p.filename, p.size, u.name author, extract(epoch from now() - p.created_at)::int s
       from pdfs p left join users u on u.id = p.created_by order by p.id desc limit 500`,
  );
}

/* ───────────── A luz: PDF ON / PDF OFF ───────────── */

/** on = todo mundo pode trabalhar. by/s = quem mexeu por último e há quantos segundos (null = nunca mexeram). */
export type WorkState = { on: boolean; by: string | null; s: number | null; /** Link do grupo do Telegram (settings.telegram_url), se houver. */ telegram: string | null };

export async function workState(): Promise<WorkState> {
  const rows = await q<{ key: string; value: string }>("select key, value from settings where key in ('work_on', 'work_by', 'work_at', 'telegram_url')");
  const m = new Map(rows.map((r) => [r.key, r.value]));
  const at = Date.parse(m.get("work_at") ?? "");
  const tg = m.get("telegram_url") ?? "";
  return {
    on: m.get("work_on") === "1",
    by: m.get("work_by") ?? null,
    s: Number.isFinite(at) ? Math.max(0, Math.round((Date.now() - at) / 1000)) : null,
    telegram: /^https:\/\/t\.me\/[\w+\/-]+$/.test(tg) ? tg : null,
  };
}

/* ───────────── figurinhas do chat ───────────── */

/** can = quem está vendo pode excluir (quem criou ou admin). */
export type Sticker = { id: number; can: boolean };

export async function stickerList(me: string, isAdmin: boolean) {
  return q<Sticker>("select id::int id, (created_by = $1 or $2::boolean) as can from stickers order by id desc limit 300", [me, isAdmin]);
}

/* ───────────── O dia em linha do tempo ───────────── */

/** Um período de trabalho: verificações seguidas, sem pausa maior que 25 minutos. Minutos contados desde 0h. */
export type Stint = { from: number; to: number; n: number };
export type DayLane = { id: string; name: string; color: string; avatar: string | null; online: boolean; links: number; stints: Stint[] };
export type DayPlan = { now: number; goal: number; lanes: DayLane[] };

/** O dia de hoje por pessoa: quando cada uma trabalhou e quantos links verificou. `only` limita a uma pessoa. */
export async function dayPlan(only: string | null = null): Promise<DayPlan> {
  const [lanes, [{ now }], r] = await Promise.all([
    q<DayLane>(
      `with c as (
         select user_id, link_id, id, created_at, (created_at at time zone $1) t,
                created_at - lag(created_at) over (partition by user_id order by created_at) gap
           from checks where created_at > now() - interval '26 hours' and (created_at at time zone $1)::date = ${TODAY}),
       s as (select *, count(*) filter (where gap is null or gap > interval '25 minutes') over (partition by user_id order by created_at, id) g from c),
       b as (select user_id, g, (extract(epoch from min(t)::time) / 60)::int a, (extract(epoch from max(t)::time) / 60)::int z, count(*)::int n from s group by 1, 2),
       j as (select user_id, json_agg(json_build_object('from', a, 'to', z, 'n', n) order by a) stints from b group by 1),
       d as (select user_id, ${DISTINCT_LINK} links from checks where created_at > now() - interval '26 hours' and (created_at at time zone $1)::date = ${TODAY} group by 1)
       select u.id, u.name, u.color, ${AVATAR("u")} avatar, coalesce(u.last_seen_at > now() - interval '2 minutes', false) online,
              coalesce(d.links, 0)::int links, coalesce(j.stints, '[]'::json) stints
         from users u left join j on j.user_id = u.id left join d on d.user_id = u.id
        where u.active and u.role = 'member' and ($2::uuid is null or u.id = $2)
        order by coalesce(d.links, 0) desc, u.name`,
      [TZ, only],
    ),
    q<{ now: number }>("select (extract(epoch from (now() at time zone $1)::time) / 60)::int as now", [TZ]),
    rules(),
  ]);
  return { now, goal: r.dailyGoal, lanes };
}
