import Link from "next/link";
import { Activity, ArrowRight, BarChart3, CircleCheck, Clock3, Folder, Hourglass, ListChecks, Radio, Target, Timer, TriangleAlert, Trophy, Users } from "lucide-react";
import { requireUser, type User } from "@/lib/auth";
import { TZ } from "@/lib/db";
import { countsOf, feed, groupsOf, minutesToday, series, team } from "@/lib/data";
import { ago, host, minutes, pct } from "@/lib/format";
import { Avatar, Bars, Empty, Kpi, PageHeader, Progress, Ring, Widget } from "@/components/ui";
import { ClockWidget } from "@/components/clock-widget";
import { CountUp } from "@/components/count-up";

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: TZ }).format(new Date())) % 24;
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

export default async function Home() {
  const user = await requireUser();
  const admin = user.role === "admin";
  return (
    <>
      <PageHeader
        title={`${greeting()}, ${user.name.split(" ")[0]}`}
        kicker="PAINEL AO VIVO"
        subtitle={admin ? "Veja como o time está indo agora." : "Aqui está o seu dia no PawPatrol."}
      />
      {admin ? <AdminHome /> : <MemberHome user={user} />}
    </>
  );
}

const ICON = "size-[18px]";

/* ───────────── Início do funcionário ───────────── */

async function MemberHome({ user }: { user: User }) {
  const [c, days, mins, groups] = await Promise.all([countsOf(user.id), series(user.id), minutesToday(user.id), groupsOf(user.id)]);
  const done = c.ok + c.broken;
  const today = days[days.length - 1]?.n ?? 0;

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4 [&>*]:min-w-0">
        <Kpi label="Pendentes" value={<CountUp value={c.pending} />} sub={`de ${c.total} links`} icon={<Hourglass className="size-5" />} tone="warn" i={1} />
        <Kpi label="Verificados hoje" value={<CountUp value={today} />} sub="links diferentes" icon={<ListChecks className="size-5" />} i={2} />
        <Kpi label="Tempo ativo hoje" value={minutes(mins)} sub="com o painel em uso" icon={<Timer className="size-5" />} tone="ok" i={3} />
        <Kpi label="Quebrados" value={<CountUp value={c.broken} />} sub="marcados por você" icon={<TriangleAlert className="size-5" />} tone="bad" i={4} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5 lg:grid-cols-3">
        <Widget title="Meu progresso" icon={<Target className={ICON} />} i={5}>
          <div className="flex flex-1 flex-col items-center justify-center gap-4 py-2">
            <Ring value={pct(done, c.total)} label="verificado" />
            <p className="text-center text-[13px] text-ink-2">
              <strong className="font-semibold text-ok-ink">{c.ok}</strong> funcionando · <strong className="font-semibold text-bad-ink">{c.broken}</strong> quebrados
            </p>
          </div>
          <Link href="/links" className="btn btn-primary mt-4 h-11 w-full">
            {c.pending ? `Verificar ${c.pending} pendente${c.pending > 1 ? "s" : ""}` : "Abrir meus links"} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Widget>

        <Widget title="Últimos 7 dias" icon={<BarChart3 className={ICON} />} className="min-h-72 lg:col-span-2" i={6}>
          <div className="flex-1">
            <Bars data={days} />
          </div>
        </Widget>

        <Widget title="Meus grupos" icon={<Folder className={ICON} />} className="lg:col-span-2" i={7}>
          {groups.length === 0 ? (
            <p className="py-8 text-center text-sm text-ink-2">Você ainda não tem grupos. O administrador vai enviar seus links.</p>
          ) : (
            <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {groups.map((g) => (
                <li key={g.id}>
                  <div className="mb-2 flex items-baseline justify-between gap-3 text-sm">
                    <span className="truncate font-medium">{g.name}</span>
                    <span className="shrink-0 tabular-nums text-ink-2">
                      {g.ok + g.broken}/{g.total}
                    </span>
                  </div>
                  <Progress ok={g.ok} broken={g.broken} total={g.total} />
                </li>
              ))}
            </ul>
          )}
        </Widget>

        <Widget title="Agora" icon={<Clock3 className={ICON} />} i={8}>
          <ClockWidget />
        </Widget>
      </div>
    </div>
  );
}

/* ───────────── Início do administrador ───────────── */

async function AdminHome() {
  const [c, days, people, recent] = await Promise.all([countsOf(null), series(null), team(), feed(7)]);
  const members = people.filter((p) => p.role === "member" && p.active);
  const online = members.filter((p) => p.online);
  const done = c.ok + c.broken;
  const today = days[days.length - 1]?.n ?? 0;
  const rank = [...members].sort((a, b) => b.checks_today - a.checks_today || b.minutes_today - a.minutes_today).slice(0, 5);
  const top = Math.max(1, ...rank.map((r) => r.checks_today));
  const idle = members.filter((p) => p.pending > 0 && p.checks_today === 0);

  return (
    <div className="space-y-4 sm:space-y-5">
      {recent.length > 0 && (
        <div className="rise card ticker rounded-2xl py-2.5 font-mono text-xs" aria-hidden>
          <div>
            {[...recent, ...recent].map((f, i) => (
              <span key={i} className="flex items-center gap-2 whitespace-nowrap px-5 text-ink-2">
                <span className={f.status === "ok" ? "text-ok" : "text-bad"}>{f.status === "ok" ? "[ OK ]" : "[ FALHA ]"}</span>
                <span className="font-semibold text-ink">{f.name.split(" ")[0]}</span>
                <span>{f.url ? f.title || host(f.url) : "link excluído"}</span>
                <span className="text-ink-3">· {ago(f.created_at)}</span>
              </span>
            ))}
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4 [&>*]:min-w-0">
        <Kpi label="Verificados hoje" value={<CountUp value={today} />} sub="pelo time inteiro" icon={<ListChecks className="size-5" />} i={1} />
        <Kpi
          label="Online agora"
          value={
            <>
              <CountUp value={online.length} />
              <span className="text-lg font-medium text-ink-3"> / {members.length}</span>
            </>
          }
          sub="funcionários"
          icon={<Radio className="size-5" />}
          tone="ok"
          i={2}
        />
        <Kpi label="Pendentes" value={<CountUp value={c.pending} />} sub={`de ${c.total} links`} icon={<Hourglass className="size-5" />} tone="warn" i={3} />
        <Kpi label="Quebrados" value={<CountUp value={c.broken} />} sub="precisam de atenção" icon={<TriangleAlert className="size-5" />} tone="bad" i={4} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5 lg:grid-cols-3">
        <Widget title="Verificações nos últimos 7 dias" icon={<BarChart3 className={ICON} />} className="min-h-72 lg:col-span-2" i={5}>
          <div className="flex-1">
            <Bars data={days} />
          </div>
        </Widget>

        <Widget title="Progresso do time" icon={<Target className={ICON} />} i={6}>
          <div className="flex flex-1 flex-col items-center justify-center gap-4 py-2">
            <Ring value={pct(done, c.total)} label="verificado" />
            <p className="text-center text-[13px] text-ink-2">
              <strong className="font-semibold text-ok-ink">{c.ok}</strong> funcionando · <strong className="font-semibold text-bad-ink">{c.broken}</strong> quebrados ·{" "}
              <strong className="font-semibold text-ink">{c.pending}</strong> pendentes
            </p>
          </div>
        </Widget>

        <Widget
          title="Quem mais verificou hoje"
          icon={<Trophy className={ICON} />}
          action={
            <Link href="/admin/activity" className="inline-flex items-center gap-1 rounded-md text-[13px] font-medium text-accent-ink hover:underline">
              Ver tudo <ArrowRight className="size-3.5" aria-hidden />
            </Link>
          }
          i={7}
        >
          {rank.length === 0 ? (
            <Empty icon={<Users className="size-6" />} title="Sem funcionários ainda" hint="Crie as contas em Equipe." />
          ) : (
            <ol className="flex-1 space-y-4">
              {rank.map((p, i) => (
                <li key={p.id} className="row-in flex items-center gap-3" style={{ "--i": i + 8 } as React.CSSProperties}>
                  <span className={`w-4 text-center text-[13px] font-semibold tabular-nums ${i === 0 && p.checks_today > 0 ? "text-amber" : "text-ink-3"}`}>{i + 1}</span>
                  <Avatar name={p.name} color={p.color} size={34} online={p.online} />
                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex justify-between gap-2 text-[13px]">
                      <Link href={`/admin/team/${p.id}`} className="truncate rounded font-medium hover:underline">
                        {p.name}
                      </Link>
                      <span className="shrink-0 tabular-nums text-ink-2">
                        <strong className="font-semibold text-ink">{p.checks_today}</strong> · {minutes(p.minutes_today)}
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-track">
                      <div className="shimmer h-full rounded-full" style={{ width: `${(p.checks_today / top) * 100}%` }} />
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Widget>

        <Widget title="Sem verificar hoje" icon={<Timer className={ICON} />} i={8}>
          {idle.length === 0 ? (
            <p className="flex flex-1 items-center justify-center py-6 text-center text-sm text-ink-2">Todo mundo com pendências já verificou algum link hoje.</p>
          ) : (
            <ul className="scroll-thin max-h-64 space-y-3 overflow-y-auto">
              {idle.map((p, i) => (
                <li key={p.id} className="row-in flex items-center gap-3 text-[13px]" style={{ "--i": i + 9 } as React.CSSProperties}>
                  <Avatar name={p.name} color={p.color} size={34} online={p.online} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin/team/${p.id}`} className="block truncate rounded font-medium hover:underline">
                      {p.name}
                    </Link>
                    <span className="text-xs text-ink-3">{p.online ? "online agora" : `visto ${ago(p.last_seen_at)}`}</span>
                  </div>
                  <span className="shrink-0 rounded-full bg-warn/15 px-2.5 py-1 text-xs font-medium text-warn-ink">{p.pending} pendentes</span>
                </li>
              ))}
            </ul>
          )}
        </Widget>

        <Widget title="Acabou de acontecer" icon={<Activity className={ICON} />} i={9}>
          {recent.length === 0 ? (
            <p className="flex flex-1 items-center justify-center py-6 text-sm text-ink-2">Nenhuma verificação registrada ainda.</p>
          ) : (
            <ul className="space-y-3">
              {recent.map((f, i) => (
                <li key={f.id} className="row-in flex items-center gap-2.5 text-[13px]" style={{ "--i": i + 10 } as React.CSSProperties}>
                  {f.status === "ok" ? (
                    <CircleCheck className="size-[18px] shrink-0 text-ok" aria-label="Funcionando" />
                  ) : (
                    <TriangleAlert className="size-[18px] shrink-0 text-bad" aria-label="Quebrado" />
                  )}
                  <span className="shrink-0 font-medium">{f.name.split(" ")[0]}</span>
                  <span className="min-w-0 flex-1 truncate text-ink-2">{f.url ? f.title || host(f.url) : "link excluído"}</span>
                  <span className="shrink-0 text-xs text-ink-3">{ago(f.created_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </Widget>
      </div>
    </div>
  );
}
