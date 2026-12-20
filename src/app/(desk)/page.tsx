import Link from "next/link";
import { Activity, ArrowRight, BarChart3, CircleCheck, Clock3, Folder, ListChecks, Radio, Timer, TriangleAlert, Trophy, Users } from "lucide-react";
import { requireUser, type User } from "@/lib/auth";
import { TZ } from "@/lib/db";
import { countsOf, feed, groupsOf, minutesToday, series, team } from "@/lib/data";
import { ago, host, minutes, pct } from "@/lib/format";
import { Avatar, Bars, Empty, Progress, Ring, Widget } from "@/components/ui";
import { ClockWidget } from "@/components/clock-widget";
import { CountUp } from "@/components/count-up";

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: TZ }).format(new Date())) % 24;
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

function Stat({ value, label }: { value: React.ReactNode; label: string }) {
  return (
    <div>
      <div className="text-2xl font-semibold leading-none tracking-tight tabular-nums">{value}</div>
      <div className="mt-1 text-xs text-ink-2">{label}</div>
    </div>
  );
}

export default async function Home() {
  const user = await requireUser();
  return (
    <>
      <div className="rise mb-5 px-1">
        <h1 className="text-[28px] font-semibold tracking-tight">
          {greeting()}, {user.name.split(" ")[0]}
        </h1>
        <p className="text-sm text-ink-2">
          {user.role === "admin" ? "Veja como o time está indo agora." : "Aqui está o seu dia no PawPatrol."}
        </p>
      </div>
      {user.role === "admin" ? <AdminDesk /> : <MemberDesk user={user} />}
    </>
  );
}

/* ───────────── Mesa do funcionário ───────────── */

async function MemberDesk({ user }: { user: User }) {
  const [c, days, mins, groups] = await Promise.all([countsOf(user.id), series(user.id), minutesToday(user.id), groupsOf(user.id)]);
  const done = c.ok + c.broken;
  const today = days[days.length - 1]?.n ?? 0;

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Widget title="Progresso" icon={<CircleCheck className="size-3.5" />} className="col-span-2" i={1}>
        <div className="flex flex-1 items-center gap-5">
          <Ring value={pct(done, c.total)} label="verificado" />
          <div className="grid flex-1 grid-cols-2 gap-x-4 gap-y-4">
            <Stat value={<CountUp value={c.pending} />} label="pendentes" />
            <Stat value={<CountUp value={c.total} />} label="links no total" />
            <Stat value={<span className="text-ok"><CountUp value={c.ok} /></span>} label="funcionando" />
            <Stat value={<span className="text-bad"><CountUp value={c.broken} /></span>} label="quebrados" />
          </div>
        </div>
        <Link href="/links" className="btn btn-primary mt-4 h-10 w-full">
          {c.pending ? `Verificar ${c.pending} pendente${c.pending > 1 ? "s" : ""}` : "Abrir meus links"} <ArrowRight className="size-4" aria-hidden />
        </Link>
      </Widget>

      <Widget title="Hoje" icon={<ListChecks className="size-3.5" />} i={2}>
        <div className="flex flex-1 flex-col justify-between gap-4">
          <Stat value={<CountUp value={today} />} label={today === 1 ? "link verificado" : "links verificados"} />
          <Stat value={minutes(mins)} label="de tempo ativo" />
        </div>
      </Widget>

      <Widget title="Relógio" icon={<Clock3 className="size-3.5" />} i={3}>
        <ClockWidget />
      </Widget>

      <Widget title="Últimos 7 dias" icon={<BarChart3 className="size-3.5" />} className="col-span-2 min-h-52" i={4}>
        <div className="flex-1">
          <Bars data={days} />
        </div>
      </Widget>

      <Widget title="Meus grupos" icon={<Folder className="size-3.5" />} className="col-span-2" i={5}>
        {groups.length === 0 ? (
          <p className="py-6 text-center text-[13px] text-ink-2">Você ainda não tem grupos. O administrador vai enviar seus links.</p>
        ) : (
          <ul className="scroll-thin max-h-44 space-y-3 overflow-y-auto pr-1">
            {groups.map((g) => (
              <li key={g.id}>
                <div className="mb-1.5 flex items-baseline justify-between text-[13px]">
                  <span className="truncate font-medium">{g.name}</span>
                  <span className="tabular-nums text-ink-2">
                    {g.ok + g.broken}/{g.total}
                  </span>
                </div>
                <Progress ok={g.ok} broken={g.broken} total={g.total} />
              </li>
            ))}
          </ul>
        )}
      </Widget>
    </div>
  );
}

/* ───────────── Mesa do administrador ───────────── */

async function AdminDesk() {
  const [c, days, people, recent] = await Promise.all([countsOf(null), series(null), team(), feed(6)]);
  const members = people.filter((p) => p.role === "member" && p.active);
  const online = members.filter((p) => p.online);
  const done = c.ok + c.broken;
  const today = days[days.length - 1]?.n ?? 0;
  const rank = [...members].sort((a, b) => b.checks_today - a.checks_today).slice(0, 5);
  const top = Math.max(1, ...rank.map((r) => r.checks_today));
  const idle = members.filter((p) => p.pending > 0 && p.checks_today === 0);

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <Widget title="Progresso do time" icon={<CircleCheck className="size-3.5" />} className="col-span-2" i={1}>
        <div className="flex flex-1 items-center gap-5">
          <Ring value={pct(done, c.total)} label="verificado" />
          <div className="grid flex-1 grid-cols-2 gap-x-4 gap-y-4">
            <Stat value={<CountUp value={c.pending} />} label="pendentes" />
            <Stat value={<CountUp value={c.total} />} label="links no total" />
            <Stat value={<span className="text-ok"><CountUp value={c.ok} /></span>} label="funcionando" />
            <Stat value={<span className="text-bad"><CountUp value={c.broken} /></span>} label="quebrados" />
          </div>
        </div>
      </Widget>

      <Widget title="Online agora" icon={<Radio className="size-3.5" />} i={2}>
        <div className="flex flex-1 flex-col justify-between gap-3">
          <Stat value={<>{online.length}<span className="text-base text-ink-2"> / {members.length}</span></>} label="funcionários ativos" />
          <div className="flex -space-x-2">
            {online.slice(0, 6).map((p) => (
              <span key={p.id} title={p.name} className="rounded-full ring-2 ring-[#1c1c26]">
                <Avatar name={p.name} color={p.color} size={30} />
              </span>
            ))}
            {online.length === 0 && <span className="text-xs text-ink-3">Ninguém online no momento.</span>}
          </div>
        </div>
      </Widget>

      <Widget title="Relógio" icon={<Clock3 className="size-3.5" />} i={3}>
        <ClockWidget />
      </Widget>

      <Widget title="Ranking de hoje" icon={<Trophy className="size-3.5" />} className="col-span-2" i={4}>
        {rank.length === 0 ? (
          <Empty icon={<Users className="size-6" />} title="Sem funcionários ainda" hint="Crie as contas na janela Equipe." />
        ) : (
          <ol className="flex-1 space-y-2.5">
            {rank.map((p, i) => (
              <li key={p.id} className="flex items-center gap-3">
                <span className="w-4 text-center text-xs font-semibold tabular-nums text-ink-3">{i + 1}</span>
                <Avatar name={p.name} color={p.color} size={28} online={p.online} />
                <div className="min-w-0 flex-1">
                  <div className="mb-1 flex justify-between text-[13px]">
                    <span className="truncate font-medium">{p.name}</span>
                    <span className="tabular-nums text-ink-2">
                      <strong className="font-semibold text-ink">{p.checks_today}</strong> · {minutes(p.minutes_today)}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div className="grow-x h-full rounded-full bg-accent" style={{ width: `${(p.checks_today / top) * 100}%` }} />
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}
        <Link href="/admin/activity" className="mt-3 inline-flex items-center gap-1 self-start text-xs font-medium text-[#6cb6ff] hover:underline">
          Ver atividade completa <ArrowRight className="size-3" aria-hidden />
        </Link>
      </Widget>

      <Widget title="Verificações · 7 dias" icon={<BarChart3 className="size-3.5" />} className="col-span-2 min-h-52" i={5}>
        <div className="flex-1">
          <Bars data={days} />
        </div>
        <p className="mt-2 text-xs text-ink-2">
          <strong className="font-semibold text-ink">{today}</strong> links verificados hoje pelo time.
        </p>
      </Widget>

      <Widget title="Parados hoje" icon={<Timer className="size-3.5" />} className="col-span-2" i={6}>
        {idle.length === 0 ? (
          <p className="flex flex-1 items-center justify-center py-4 text-center text-[13px] text-ink-2">
            Todo mundo com pendências já verificou algum link hoje.
          </p>
        ) : (
          <ul className="scroll-thin max-h-44 space-y-2 overflow-y-auto">
            {idle.map((p) => (
              <li key={p.id} className="flex items-center gap-3 text-[13px]">
                <Avatar name={p.name} color={p.color} size={28} online={p.online} />
                <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                <span className="text-ink-2">{p.pending} pendentes</span>
                <span className="w-20 text-right text-xs text-ink-3">{p.online ? "online" : ago(p.last_seen_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Widget>

      <Widget title="Acabou de acontecer" icon={<Activity className="size-3.5" />} className="col-span-2" i={7}>
        {recent.length === 0 ? (
          <p className="flex flex-1 items-center justify-center py-4 text-[13px] text-ink-2">Nenhuma verificação registrada ainda.</p>
        ) : (
          <ul className="space-y-2">
            {recent.map((f) => (
              <li key={f.id} className="flex items-center gap-2.5 text-[13px]">
                {f.status === "ok" ? (
                  <CircleCheck className="size-4 shrink-0 text-ok" aria-label="Funcionando" />
                ) : (
                  <TriangleAlert className="size-4 shrink-0 text-bad" aria-label="Quebrado" />
                )}
                <span className="shrink-0 font-medium">{f.name.split(" ")[0]}</span>
                <span className="min-w-0 flex-1 truncate text-ink-2">{f.title || host(f.url)}</span>
                <span className="shrink-0 text-xs text-ink-3">{ago(f.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Widget>
    </div>
  );
}
