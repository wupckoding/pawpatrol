import Link from "next/link";
import { Flame, Megaphone, Activity, ArrowRight, BarChart3, Boxes, Camera, ChevronRight, CircleCheck, Folder, Hourglass, ListChecks, Radio, Target, Timer, TriangleAlert, Trophy, Users } from "lucide-react";
import { requireUser, type User } from "@/lib/auth";
import { TZ } from "@/lib/db";
import { activity, badges, countsOf, feed, groupsOf, minutesToday, rules, series, stock, team } from "@/lib/data";
import { board } from "@/lib/board";
import { ago, host, minutes, pct } from "@/lib/format";
import { Avatar, Bars, Empty, Kpi, PageHeader, Panel, Progress, Ring, Widget } from "@/components/ui";
import { ActivityList } from "@/components/activity-list";
import { PassForm } from "@/components/forms";
import { CountUp } from "@/components/count-up";
import { WeekStars } from "@/components/week-stars";
import { starsOf } from "@/lib/stars";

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
        kicker={new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: TZ }).format(new Date())}
        subtitle={admin ? "Veja como o time está indo agora." : "Aqui está o seu dia no PawPatrol."}
      />
      {admin ? <AdminHome /> : <MemberHome user={user} />}
    </>
  );
}

const ICON = "size-[18px]";

/* ───────────── Início do funcionário ───────────── */

async function MemberHome({ user }: { user: User }) {
  const [c, days, mins, groups, b, { dailyGoal: goal }, events] = await Promise.all([countsOf(user.id), series(user.id), minutesToday(user.id), groupsOf(user.id), board(), rules(), activity(8, user.id)]);
  const rank = [...b.players].sort((x, y) => y.week.points - x.week.points || y.week.links - x.week.links || x.name.localeCompare(y.name));
  const me = b.players.find((p) => p.id === user.id);
  const place = rank.findIndex((p) => p.id === user.id);
  const podium = rank.slice(0, 5);
  const best = Math.max(1, ...podium.map((p) => p.week.points));
  const done = c.ok + c.broken;
  const today = days[days.length - 1]?.n ?? 0;

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4 [&>*]:min-w-0">
        <Kpi label="Pendentes" value={<CountUp value={c.pending} />} sub={`de ${c.total} links`} icon={<Hourglass className="size-[18px]" />} tone="warn" i={1} />
        <Kpi
          label="Verificados hoje"
          value={
            <>
              <CountUp value={today} />
              {goal > 0 && <span className="text-lg font-semibold text-ink-3"> / {goal}</span>}
            </>
          }
          sub={goal > 0 ? (today >= goal ? "meta do dia batida 🎉" : `faltam ${goal - today} para a meta`) : "links diferentes"}
          icon={<ListChecks className="size-[18px]" />}
          tone={goal > 0 && today >= goal ? "ok" : "accent"}
          i={2}
        />
        <Kpi label="Tempo ativo hoje" value={minutes(mins)} sub="com o painel em uso" icon={<Timer className="size-[18px]" />} tone="ok" i={3} />
        <Kpi
          label="Sequência"
          value={
            <>
              <CountUp value={me?.streak ?? 0} />
              <span className="text-lg font-semibold text-ink-3"> dia{me?.streak === 1 ? "" : "s"}</span>
            </>
          }
          sub={me?.hitToday ? "hoje já está garantido 🔥" : goal > 0 ? "bata a meta hoje para manter" : "verifique um link hoje para manter"}
          icon={<Flame className="size-[18px]" />}
          tone="bad"
          i={4}
        />
      </div>

      <WeekStars stars={starsOf(b)} me={user.id} i={5} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5 lg:grid-cols-3">
        <Widget title="Meu progresso" icon={<Target className={ICON} />} tone="ok" i={5}>
          <div className="flex flex-1 flex-col items-center justify-center gap-4 py-2">
            <Ring value={pct(done, c.total)} label="verificado" color="var(--ok)" />
            <p className="text-center text-[14px] text-ink-2">
              <strong className="font-semibold text-ok-ink">{c.ok}</strong> funcionando · <strong className="font-semibold text-bad-ink">{c.broken}</strong> quebrados
            </p>
          </div>
          <Link href="/links" className="btn btn-primary mt-4 h-12 w-full text-[15px]">
            {c.pending ? `Verificar ${c.pending} pendente${c.pending > 1 ? "s" : ""}` : "Abrir meus links"} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Widget>

        <Widget title="Últimos 7 dias" icon={<BarChart3 className={ICON} />} className="min-h-72 lg:col-span-2" i={6}>
          <div className="flex-1">
            <Bars data={days} />
          </div>
        </Widget>

        <Widget title="Meus grupos" icon={<Folder className={ICON} />} tone="indigo" className="lg:col-span-2" i={7}>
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

        <Widget
          title="Ranking da semana"
          icon={<Trophy className={ICON} />}
          tone="warn"
          action={
            <Link href="/ranking" className="btn btn-plain h-8 text-[13px]">
              Ver tudo <ChevronRight className="size-3.5" aria-hidden />
            </Link>
          }
          i={8}
        >
          {podium.length === 0 || best === 0 ? (
            <p className="flex flex-1 items-center justify-center py-6 text-center text-[14px] text-ink-2">Ninguém pontuou nesta semana ainda. Comece e fique em primeiro.</p>
          ) : (
            <ol className="flex-1 space-y-3.5">
              {podium.map((p, i) => (
                <li key={p.id} className="row-in flex items-center gap-3" style={{ "--i": i + 8 } as React.CSSProperties}>
                  <span className={`w-4 text-center text-[14px] font-bold tabular-nums ${i === 0 && p.week.points > 0 ? "text-amber" : "text-ink-3"}`}>{i + 1}</span>
                  <Avatar name={p.name} color={p.color} src={p.avatar} size={36} online={p.online} />
                  <div className="min-w-0 flex-1">
                    <div className="mb-1.5 flex justify-between gap-2 text-[14px]">
                      <span className="truncate font-medium">
                        {p.name.split(" ")[0]}
                        {p.id === user.id && <span className="font-normal text-ink-3"> (você)</span>}
                        {p.streak > 0 && <span className="ml-1.5 text-[12px] font-semibold text-warn-ink">🔥{p.streak}</span>}
                      </span>
                      <strong className="shrink-0 font-semibold tabular-nums">{p.week.points} pts</strong>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-track">
                      <div className={`grow-x h-full rounded-full ${p.id === user.id ? "bg-accent" : "bg-bar"}`} style={{ width: `${(Math.max(0, p.week.points) / best) * 100}%` }} />
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
          {place >= 5 && <p className="mt-4 border-t border-line pt-3 text-center text-[13px] text-ink-2">Você está em {place + 1}º lugar, com {rank[place].week.points} pontos na semana.</p>}
        </Widget>

      </div>
      <Panel title="Atividades" hint="O que aconteceu com os seus links e a sua conta." i={9}>
        <ActivityList rows={events} me={user.id} isAdmin={false} />
      </Panel>
    </div>
  );
}

/* ───────────── Início do administrador ───────────── */

async function AdminHome() {
  const [c, days, people, recent, todo, events, batches, me] = await Promise.all([countsOf(null), series(null), team(), feed(7), badges("00000000-0000-0000-0000-000000000000", true), activity(10), stock(), requireUser()]);
  const b = await board();
  const members = people.filter((p) => p.role === "member" && p.active);
  const online = members.filter((p) => p.online);
  const done = c.ok + c.broken;
  const today = days[days.length - 1]?.n ?? 0;
  const rank = [...members].sort((a, b) => b.checks_today - a.checks_today || b.minutes_today - a.minutes_today).slice(0, 5);
  const top = Math.max(1, ...rank.map((r) => r.checks_today));
  const idle = members.filter((p) => p.pending > 0 && p.checks_today === 0);

  return (
    <div className="space-y-4 sm:space-y-5">
      {(todo.proofs > 0 || todo.stock > 0 || idle.length > 0 || online.length > 0) && (
        <div className="rise flex flex-wrap gap-2">
          {todo.proofs > 0 && (
            <Link href="/admin/audit" className="press card flex h-11 items-center gap-2.5 rounded-full pl-2 pr-3.5 text-[14px] font-medium">
              <span className="grid size-7 place-content-center rounded-full bg-accent text-white">
                <Camera className="size-4" aria-hidden />
              </span>
              {todo.proofs} print{todo.proofs === 1 ? "" : "s"} para avaliar <ChevronRight className="size-4 text-ink-3" aria-hidden />
            </Link>
          )}
          {todo.stock > 0 && (
            <Link href="/admin/links" className="press card flex h-11 items-center gap-2.5 rounded-full pl-2 pr-3.5 text-[14px] font-medium">
              <span className="grid size-7 place-content-center rounded-full bg-accent-2 text-white">
                <Boxes className="size-4" aria-hidden />
              </span>
              {todo.stock} link{todo.stock === 1 ? "" : "s"} no estoque para distribuir <ChevronRight className="size-4 text-ink-3" aria-hidden />
            </Link>
          )}
          {online.length > 0 && (
            <Link href="/admin/activity" className="press card flex h-11 items-center gap-2.5 rounded-full pl-2 pr-3.5 text-[14px] font-medium">
              <span className="grid size-7 place-content-center rounded-full bg-ok text-white">
                <Radio className="size-4" aria-hidden />
              </span>
              {online.length} online agora <ChevronRight className="size-4 text-ink-3" aria-hidden />
            </Link>
          )}
          {idle.length > 0 && (
            <Link href="/admin/activity" className="press card flex h-11 items-center gap-2.5 rounded-full pl-2 pr-3.5 text-[14px] font-medium">
              <span className="grid size-7 place-content-center rounded-full bg-warn text-white">
                <Timer className="size-4" aria-hidden />
              </span>
              {idle.length} sem verificar hoje <ChevronRight className="size-4 text-ink-3" aria-hidden />
            </Link>
          )}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4 [&>*]:min-w-0">
        <Kpi label="Verificados hoje" value={<CountUp value={today} />} sub="pelo time inteiro" icon={<ListChecks className="size-[18px]" />} i={1} />
        <Kpi
          label="Online agora"
          value={
            <>
              <CountUp value={online.length} />
              <span className="text-lg font-medium text-ink-3"> / {members.length}</span>
            </>
          }
          sub="funcionários"
          icon={<Radio className="size-[18px]" />}
          tone="ok"
          i={2}
        />
        <Kpi label="Pendentes" value={<CountUp value={c.pending} />} sub={`de ${c.total} links`} icon={<Hourglass className="size-[18px]" />} tone="warn" i={3} />
        <Kpi label="Quebrados" value={<CountUp value={c.broken} />} sub="precisam de atenção" icon={<TriangleAlert className="size-[18px]" />} tone="bad" i={4} />
      </div>

      <WeekStars stars={starsOf(b)} i={5} />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5 lg:grid-cols-3">
        <Widget title="Verificações nos últimos 7 dias" icon={<BarChart3 className={ICON} />} className="min-h-72 lg:col-span-2" i={5}>
          <div className="flex-1">
            <Bars data={days} />
          </div>
        </Widget>

        <Widget title="Progresso do time" icon={<Target className={ICON} />} tone="ok" i={6}>
          <div className="flex flex-1 flex-col items-center justify-center gap-4 py-2">
            <Ring value={pct(done, c.total)} label="verificado" color="var(--ok)" />
            <p className="text-center text-[14px] text-ink-2">
              <strong className="font-semibold text-ok-ink">{c.ok}</strong> funcionando · <strong className="font-semibold text-bad-ink">{c.broken}</strong> quebrados ·{" "}
              <strong className="font-semibold text-ink">{c.pending}</strong> pendentes
            </p>
          </div>
        </Widget>

        <Widget
          title="Quem mais verificou hoje"
          icon={<Trophy className={ICON} />}
          tone="warn"
          action={
            <Link href="/ranking" className="btn btn-plain h-8 text-[13px]">
              Ranking <ChevronRight className="size-3.5" aria-hidden />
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
                  <Avatar name={p.name} color={p.color} src={p.avatar} size={34} online={p.online} />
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
                      <div className="grow-x h-full rounded-full bg-accent" style={{ width: `${(p.checks_today / top) * 100}%` }} />
                    </div>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Widget>

        <Widget title="Sem verificar hoje" icon={<Timer className={ICON} />} tone="bad" i={8}>
          {idle.length === 0 ? (
            <p className="flex flex-1 items-center justify-center py-6 text-center text-sm text-ink-2">Todo mundo com pendências já verificou algum link hoje.</p>
          ) : (
            <ul className="scroll-thin max-h-64 space-y-3 overflow-y-auto">
              {idle.map((p, i) => (
                <li key={p.id} className="row-in flex items-center gap-3 text-[13px]" style={{ "--i": i + 9 } as React.CSSProperties}>
                  <Avatar name={p.name} color={p.color} src={p.avatar} size={34} online={p.online} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/admin/team/${p.id}`} className="block truncate rounded font-medium hover:underline">
                      {p.name}
                    </Link>
                    <span className="text-xs text-ink-3">{p.online ? "online agora" : `visto ${ago(p.last_seen_at)}`}</span>
                  </div>
                  <span className="chip shrink-0 bg-warn/15 text-warn-ink">{p.pending} pendentes</span>
                </li>
              ))}
            </ul>
          )}
        </Widget>

        <Widget title="Acabou de acontecer" icon={<Activity className={ICON} />} tone="indigo" i={9}>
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
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 sm:gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
        <Panel title="Enviar links" hint="Digite a quantidade: o painel sorteia do estoque e envia de uma vez." i={12}>
          <div className="p-5">
            {members.length === 0 ? (
              <p className="text-sm text-ink-2">Crie primeiro a conta de um funcionário em Equipe.</p>
            ) : todo.stock === 0 ? (
              <p className="text-sm text-ink-2">
                O estoque está vazio.{" "}
                <Link href="/admin/links" className="font-medium text-accent-ink hover:underline">
                  Carregar links
                </Link>
              </p>
            ) : (
              <PassForm
                people={members.map((p) => ({ id: p.id, name: p.name }))}
                sources={batches.map((b) => ({ value: b.batch, label: b.batch || "Sem lote", n: b.n }))}
                sourceLabel="Lote"
                random
              />
            )}
          </div>
        </Panel>
        <div className="space-y-4 sm:space-y-5">
          <Panel title="Atividades" hint="Links enviados, prints avaliados, contas criadas e quem terminou tudo." i={13}>
            <ActivityList rows={events} me={me.id} isAdmin />
          </Panel>
          <Link href="/avisos" className="card lift rise flex items-center gap-3 rounded-[22px] p-5" style={{ "--i": 14 } as React.CSSProperties}>
            <span className="grid size-10 shrink-0 place-content-center rounded-[11px] bg-warn text-white">
              <Megaphone className="size-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-semibold tracking-tight">Enviar aviso para todos</span>
              <span className="block text-[13px] text-ink-2">Texto, foto e áudio, com notificação e som.</span>
            </span>
            <ChevronRight className="size-5 text-ink-3" aria-hidden />
          </Link>
        </div>
      </div>
    </div>
  );
}
