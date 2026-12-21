import { AVATAR, q, TZ } from "./db";
import { logEvent, rules } from "./data";
import { ELOS, MEDALS, POINTS, eloOf } from "./medals";

/** Pontos e links de um período. */
export type Score = { points: number; links: number };

export type Player = {
  id: string;
  name: string;
  color: string;
  avatar: string | null;
  online: boolean;
  today: Score;
  week: Score;
  /** A semana passada inteira (para ver quem subiu no ranking). */
  lastWeek: Score;
  month: Score;
  total: Score;
  /** Dias seguidos batendo a meta (sem meta definida: com pelo menos 1 link). */
  streak: number;
  /** Já garantiu o dia de hoje na sequência. */
  hitToday: boolean;
  bestStreak: number;
  /** Melhor dia da pessoa. */
  best: { links: number; day: string } | null;
  approved: number;
  rejected: number;
  /** Elo pelos pontos acumulados (posição em ELOS; 0 = Ferro). */
  elo: number;
  /** Semanas terminadas em 1º lugar. */
  titles: number;
  /** Medalhas já ganhas (códigos de MEDALS), na ordem do catálogo. */
  medals: string[];
};

export type Board = {
  players: Player[];
  goal: number;
  today: string;
  /** Recorde do painel: mais links em um dia. */
  record: { id: string; name: string; links: number; day: string } | null;
};

type DayRow = { user_id: string; day: string; links: number; ok: number; bad: number; /** Dia de trabalho que terminou sem a meta: perde pontos. */ miss?: boolean };
type Extra = { earned: string[]; prevBest: number };

/** Segunda-feira da semana de um dia "YYYY-MM-DD". */
function monday(day: string) {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

async function compute(): Promise<{ board: Board; extra: Map<string, Extra>; week: string }> {
  const [users, found, [{ today }], { dailyGoal: goal }, awards, [since]] = await Promise.all([
    q<{ id: string; name: string; color: string; avatar: string | null; online: boolean; joined: string }>(
      `select u.id, u.name, u.color, ${AVATAR("u")} avatar, coalesce(u.last_seen_at > now() - interval '2 minutes', false) online,
              to_char((u.created_at at time zone $1)::date, 'YYYY-MM-DD') joined
         from users u where u.active and u.role = 'member' order by u.name`,
      [TZ],
    ),
    q<DayRow>(
      `with c as (
         select user_id, (created_at at time zone $1)::date d, count(distinct coalesce(link_id::text, 'x' || id::text))::int links
           from checks group by 1, 2),
       p as (
         select user_id, (created_at at time zone $1)::date d,
                count(*) filter (where review = 'approved')::int ok, count(*) filter (where review = 'rejected')::int bad
           from proofs group by 1, 2)
       select coalesce(c.user_id, p.user_id) user_id, to_char(coalesce(c.d, p.d), 'YYYY-MM-DD') as day,
              coalesce(c.links, 0)::int links, coalesce(p.ok, 0)::int ok, coalesce(p.bad, 0)::int bad
         from c full join p on p.user_id = c.user_id and p.d = c.d
         join users u on u.id = coalesce(c.user_id, p.user_id) and u.active and u.role = 'member'
        order by 2`,
      [TZ],
    ),
    q<{ today: string }>("select to_char((now() at time zone $1)::date, 'YYYY-MM-DD') today", [TZ]),
    rules(),
    q<{ user_id: string; code: string }>("select user_id, code from awards where code not like '%:%'"),
    q<{ value: string }>("select value from settings where key = 'penalty_from'"),
  ]);
  // A perda de pontos por meta não batida vale a partir do dia em que o ranking entrou no ar, nunca para trás.
  let from = since?.value;
  if (!from) {
    from = today;
    await q("insert into settings (key, value) values ('penalty_from', $1) on conflict (key) do nothing", [today]);
  }

  const week = monday(today);
  const before = new Date(`${week}T00:00:00Z`);
  before.setUTCDate(before.getUTCDate() - 7);
  const lastWeek = before.toISOString().slice(0, 10);
  const month = today.slice(0, 7);
  const need = goal > 0 ? goal : 1;
  const pointsOf = (r: DayRow) =>
    r.links * POINTS.link + r.ok * POINTS.approved + r.bad * POINTS.rejected + (goal > 0 && r.links >= goal ? POINTS.goal : 0) + (r.miss ? POINTS.miss : 0);

  // Dias em que o time trabalhou: um dia em que ninguém verificou nada (folga) não quebra a sequência de ninguém.
  const workDays = [...new Set(found.filter((r) => r.links > 0).map((r) => r.day))].sort();
  const byUser = new Map<string, DayRow[]>();
  for (const r of found) byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), r]);
  // Quem não bateu a meta em um dia em que o time trabalhou perde pontos (dias já encerrados, depois de a conta existir).
  if (goal > 0) {
    for (const u of users) {
      const rows = byUser.get(u.id) ?? [];
      for (const d of workDays) {
        if (d >= today || d < from || d < u.joined) continue;
        const row = rows.find((r) => r.day === d);
        if (row) row.miss = row.links < goal;
        else rows.push({ user_id: u.id, day: d, links: 0, ok: 0, bad: 0, miss: true });
      }
      byUser.set(u.id, rows.sort((x, y) => x.day.localeCompare(y.day)));
    }
  }
  const days = [...byUser.values()].flat();

  // Campeões das semanas que já terminaram, e a melhor semana de cada um (contando a atual).
  const weeks = new Map<string, Map<string, number>>();
  const weekOf = new Map<string, number>();
  const bestWeek = new Map<string, number>();
  for (const r of days) {
    const w = monday(r.day);
    const k = r.user_id + w;
    weekOf.set(k, (weekOf.get(k) ?? 0) + pointsOf(r));
    bestWeek.set(r.user_id, Math.max(bestWeek.get(r.user_id) ?? 0, weekOf.get(k)!));
    if (w >= week) continue;
    const m = weeks.get(w) ?? new Map<string, number>();
    m.set(r.user_id, (m.get(r.user_id) ?? 0) + pointsOf(r));
    weeks.set(w, m);
  }
  const titles = new Map<string, number>();
  for (const m of weeks.values()) {
    const top = Math.max(...m.values());
    if (top > 0) for (const [id, pts] of m) if (pts === top) titles.set(id, (titles.get(id) ?? 0) + 1);
  }

  const extra = new Map<string, Extra>();
  let record: Board["record"] = null;
  const players = users.map((u): Player => {
    const rows = byUser.get(u.id) ?? [];
    const hit = new Set(rows.filter((r) => r.links >= need).map((r) => r.day));
    const sum = (keep: (r: DayRow) => boolean): Score => rows.filter(keep).reduce((s, r) => ({ points: s.points + pointsOf(r), links: s.links + r.links }), { points: 0, links: 0 });

    let bestStreak = 0;
    let run = 0;
    for (const d of workDays) {
      run = hit.has(d) ? run + 1 : 0;
      bestStreak = Math.max(bestStreak, run);
    }
    // Sequência atual: hoje só conta se já bateu; se ainda não bateu, vale a sequência até ontem.
    let streak = 0;
    for (let i = workDays.length - 1; i >= 0; i--) {
      const d = workDays[i];
      if (d === today && !hit.has(d)) continue;
      if (!hit.has(d)) break;
      streak++;
    }

    let best: Player["best"] = null;
    let prevBest = 0;
    for (const r of rows) {
      if (r.links > (best?.links ?? 0)) best = { links: r.links, day: r.day };
      if (r.day < today) prevBest = Math.max(prevBest, r.links);
    }
    if (best && best.links > (record?.links ?? 0)) record = { id: u.id, name: u.name, ...best };

    const total = sum(() => true);
    const approved = rows.reduce((s, r) => s + r.ok, 0);
    const rejected = rows.reduce((s, r) => s + r.bad, 0);
    const won = titles.get(u.id) ?? 0;
    const goalDays = goal > 0 ? hit.size : 0;
    const has: Record<string, boolean> = {
      first: total.links >= 1,
      l100: total.links >= 100,
      l500: total.links >= 500,
      l1000: total.links >= 1000,
      l2500: total.links >= 2500,
      l5000: total.links >= 5000,
      l10000: total.links >= 10000,
      d300: (best?.links ?? 0) >= 300,
      w500: (bestWeek.get(u.id) ?? 0) >= 500,
      w1500: (bestWeek.get(u.id) ?? 0) >= 1500,
      g1: goalDays >= 1,
      g5: goalDays >= 5,
      g25: goalDays >= 25,
      g100: goalDays >= 100,
      champ5: won >= 5,
      d50: (best?.links ?? 0) >= 50,
      d100: (best?.links ?? 0) >= 100,
      d200: (best?.links ?? 0) >= 200,
      s3: bestStreak >= 3,
      s7: bestStreak >= 7,
      s14: bestStreak >= 14,
      s30: bestStreak >= 30,
      g10: goalDays >= 10,
      g50: goalDays >= 50,
      p10: approved >= 10,
      p50: approved >= 50,
      clean: approved >= 20 && rejected === 0,
      champ: won >= 1,
      champ3: won >= 3,
    };
    extra.set(u.id, { earned: MEDALS.filter((m) => has[m.code]).map((m) => m.code), prevBest });

    const mine = new Set(awards.filter((a) => a.user_id === u.id).map((a) => a.code));
    return {
      ...u,
      today: sum((r) => r.day === today),
      week: sum((r) => r.day >= week),
      lastWeek: sum((r) => r.day >= lastWeek && r.day < week),
      month: sum((r) => r.day.startsWith(month)),
      total,
      streak,
      hitToday: hit.has(today),
      bestStreak,
      best,
      approved,
      rejected,
      elo: eloOf(total.points),
      titles: won,
      medals: MEDALS.filter((m) => mine.has(m.code)).map((m) => m.code),
    };
  });

  return { board: { players, goal, today, record }, extra, week };
}

/** Ranking, sequências, medalhas e recordes do time. */
export async function board() {
  return (await compute()).board;
}

let cached: { at: number; board: Board } | null = null;
/** O ranking com até 30 s de atraso: para telas que só mostram elo e sequência (chat). */
export async function boardCached() {
  if (!cached || Date.now() - cached.at > 30_000) cached = { at: Date.now(), board: await board() };
  return cached.board;
}

let lastRun = 0;
let seeded = false;

/**
 * Confere quem acabou de bater a meta, assumir o 1º lugar da semana, bater um recorde ou ganhar medalha,
 * e avisa todo mundo (uma vez só por conquista). Roda no máximo a cada 15 s; nunca derruba quem chamou.
 */
export async function celebrate() {
  const now = Date.now();
  if (now - lastRun < 15_000) return;
  lastRun = now;
  try {
    const { board: b, extra, week } = await compute();
    const panelBest = Math.max(0, ...[...extra.values()].map((e) => e.prevBest));
    const leader = [...b.players].sort((x, y) => y.week.points - x.week.points)[0];
    const leads = leader && leader.week.points > 0 && b.players.filter((p) => p.week.points === leader.week.points).length === 1 ? leader.id : null;

    const ids: string[] = [];
    const codes: string[] = [];
    for (const p of b.players) {
      const e = extra.get(p.id)!;
      const mine = [...e.earned];
      if (b.goal > 0 && p.today.links >= b.goal) mine.push(`goal:${b.today}`);
      // Recorde só vale a partir de 20 links, para não avisar a cada link nos primeiros dias.
      if (e.prevBest >= 20 && p.today.links > e.prevBest) mine.push(p.today.links > panelBest ? `rpanel:${b.today}` : `record:${b.today}`);
      if (leads === p.id) mine.push(`lead:${week}`);
      if (p.elo > 0) mine.push(`elo:${p.elo}`);
      for (const c of mine) {
        ids.push(p.id);
        codes.push(c);
      }
    }

    // Primeira vez que roda: guarda em silêncio tudo o que já tinha sido conquistado antes do ranking existir.
    let quiet = false;
    if (!seeded) {
      const [flag] = await q("select 1 from settings where key = 'awards_seeded'");
      if (!flag) {
        quiet = true;
        await q("insert into settings (key, value) values ('awards_seeded', '1') on conflict (key) do nothing");
      }
      seeded = true;
    }
    if (ids.length === 0) return;
    const fresh = await q<{ user_id: string; code: string }>(
      "insert into awards (user_id, code) select * from unnest($1::uuid[], $2::text[]) on conflict do nothing returning user_id, code",
      [ids, codes],
    );
    if (quiet) return;
    for (const f of fresh) {
      const links = b.players.find((p) => p.id === f.user_id)?.today.links ?? 0;
      if (f.code.startsWith("goal:")) await logEvent("goal", f.user_id, null, links);
      else if (f.code.startsWith("rpanel:")) await logEvent("record", f.user_id, null, links, "panel");
      else if (f.code.startsWith("record:")) await logEvent("record", f.user_id, null, links, "self");
      else if (f.code.startsWith("lead:")) await logEvent("lead", f.user_id, null);
      else if (f.code.startsWith("elo:")) await logEvent("elo", f.user_id, null, null, ELOS[Number(f.code.slice(4))]?.name ?? null);
      else await logEvent("medal", f.user_id, null, null, f.code);
    }
  } catch (e) {
    console.error("[pawpatrol] celebrate:", e);
  }
}
