import Link from "next/link";
import { ArrowRight, Camera, ChevronRight, CircleCheck, Megaphone, Send, TriangleAlert } from "lucide-react";
import { requireUser, type User } from "@/lib/auth";
import { TZ } from "@/lib/db";
import { activity, badges, countsOf, dayPlan, feed, groupsOf, minutesToday, rules, series, stock, team } from "@/lib/data";
import { board } from "@/lib/board";
import { ago, host, minutes, pct } from "@/lib/format";
import { Avatar, Bars, PageHeader, Panel, Progress, Ticks, Tile, Widget } from "@/components/ui";
import { ActivityList } from "@/components/activity-list";
import { PassForm } from "@/components/forms";
import { CountUp } from "@/components/count-up";
import { DayLine } from "@/components/day-line";
import { WeekStars } from "@/components/week-stars";
import { starsOf } from "@/lib/stars";

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: TZ }).format(new Date())) % 24;
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

const longDate = () => new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: TZ }).format(new Date());

export default async function Home() {
  const user = await requireUser();
  return user.role === "admin" ? <AdminHome user={user} /> : <MemberHome user={user} />;
}

const TOP = "grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5 xl:grid-cols-[minmax(0,1fr)_336px]";

/* ───────────── Início do funcionário ───────────── */

async function MemberHome({ user }: { user: User }) {
  const [c, days, mins, groups, b, { dailyGoal: goal }, events, plan] = await Promise.all([
    countsOf(user.id),
    series(user.id),
    minutesToday(user.id),
    groupsOf(user.id),
    board(),
    rules(),
    activity(8, user.id),
    dayPlan(user.id),
  ]);
  const rank = [...b.players].sort((x, y) => y.week.points - x.week.points || y.week.links - x.week.links || x.name.localeCompare(y.name));
  const me = b.players.find((p) => p.id === user.id);
  const place = rank.findIndex((p) => p.id === user.id);
  const podium = rank.slice(0, 5);
  const best = Math.max(1, ...podium.map((p) => p.week.points));
  const done = c.ok + c.broken;
  const today = days[days.length - 1]?.n ?? 0;
  const left = Math.max(0, goal - today);

  return (
    <>
      <PageHeader title={`${greeting()}, ${user.name.split(" ")[0]}`} kicker={longDate()} />
      <div className="space-y-4 sm:space-y-5">
        <div className={TOP}>
          <section className="card rise flex min-w-0 flex-col rounded-[22px] p-5 sm:p-6" style={{ "--i": 1 } as React.CSSProperties}>
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
              <div>
                <p className="text-[64px] font-semibold leading-[0.9] tracking-[-0.055em] tabular-nums sm:text-[88px]">
                  <CountUp value={today} />
                  {goal > 0 && <span className="text-[0.42em] tracking-[-0.03em] text-ink-3"> de {goal}</span>}
                </p>
                <p className="mt-3 text-[16px] text-ink-2">
                  {goal === 0 ? "links verificados hoje" : left > 0 ? `Faltam ${left} link${left === 1 ? "" : "s"} para bater a meta de hoje.` : "Meta de hoje batida. O que vier agora é lucro."}
                </p>
              </div>
              <Link href="/links" className="btn btn-primary !h-12 !px-6 !text-[15px] max-sm:w-full">
                {c.pending ? `Verificar ${c.pending} pendente${c.pending > 1 ? "s" : ""}` : "Abrir meus links"} <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
            {goal > 0 && <Ticks value={today} max={goal} className="mt-6" />}
            <div className="mt-7">
              <DayLine plan={plan} solo />
            </div>
          </section>

          <section className="card rise rounded-[22px] p-5" style={{ "--i": 2 } as React.CSSProperties}>
            <h2 className="mb-4 text-[17px] font-semibold tracking-tight">Você em números</h2>
            <div className="grid grid-cols-2 gap-2.5">
              <Tile
                label="Sequência"
                value={
                  <>
                    <CountUp value={me?.streak ?? 0} />
                    <span className="text-[15px] font-medium tracking-normal text-ink-3"> dia{me?.streak === 1 ? "" : "s"}</span>
                  </>
                }
                sub={me?.hitToday ? "hoje já está garantido" : goal > 0 ? "bata a meta para manter" : "verifique um link para manter"}
              />
              <Tile label="Posição na semana" value={place >= 0 ? `${place + 1}º` : "–"} sub={`${me?.week.points ?? 0} pontos`} href="/ranking" />
              <Tile label="Tempo ativo" value={minutes(mins)} sub="hoje, no painel" />
              <Tile label="Pendentes" value={<CountUp value={c.pending} />} sub={`de ${c.total} links`} href="/links" />
            </div>
            <div className="mt-2.5 rounded-2xl bg-fill p-3.5">
              <p className="mb-2.5 flex justify-between text-[13px] text-ink-2">
                Meus links verificados <strong className="font-semibold tabular-nums text-ink">{pct(done, c.total)}%</strong>
              </p>
              <Progress ok={c.ok} broken={c.broken} total={c.total} />
              <p className="mt-2.5 text-[12.5px] text-ink-3">
                {c.ok} funcionando · {c.broken} quebrados
              </p>
            </div>
          </section>
        </div>

        <WeekStars stars={starsOf(b)} me={user.id} i={3} />

        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5 lg:grid-cols-3">
        <Widget title="Últimos 7 dias" className="min-h-72 lg:col-span-2" i={4}>
          <div className="flex-1">
            <Bars data={days} />
          </div>
        </Widget>
        <Widget
          title="Ranking da semana"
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
        <Widget title="Meus grupos" className="lg:col-span-1" i={7}>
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
          <Panel title="Atividades" hint="O que aconteceu com os seus links e a sua conta." className="lg:col-span-2" i={7}>
            <ActivityList rows={events} me={user.id} isAdmin={false} />
          </Panel>
        </div>
      </div>
    </>
  );
}

/* ───────────── Início do administrador ───────────── */

async function AdminHome({ user }: { user: User }) {
  const [c, days, people, recent, todo, events, batches, b, plan] = await Promise.all([
    countsOf(null),
    series(null),
    team(),
    feed(7),
    badges("00000000-0000-0000-0000-000000000000", true),
    activity(10),
    stock(),
    board(),
    dayPlan(),
  ]);
  const members = people.filter((p) => p.role === "member" && p.active);
  const online = members.filter((p) => p.online);
  const done = c.ok + c.broken;
  const today = days[days.length - 1]?.n ?? 0;
  const idle = members.filter((p) => p.pending > 0 && p.checks_today === 0);

  return (
    <>
      <PageHeader
        title={`${greeting()}, ${user.name.split(" ")[0]}`}
        kicker={longDate()}
        actions={
          <>
            {todo.proofs > 0 && (
              <Link href="/admin/audit" className="btn !bg-raised">
                <Camera className="size-4" aria-hidden /> Avaliar {todo.proofs} print{todo.proofs === 1 ? "" : "s"}
              </Link>
            )}
            <Link href="/avisos" className="btn !bg-raised">
              <Megaphone className="size-4" aria-hidden /> Enviar aviso
            </Link>
            <Link href="#enviar" className="btn btn-primary">
              <Send className="size-4" aria-hidden /> Enviar links
            </Link>
          </>
        }
      />
      <div className="space-y-4 sm:space-y-5">
        <div className={TOP}>
          <section className="card rise min-w-0 rounded-[22px] p-5" style={{ "--i": 1 } as React.CSSProperties}>
            <header className="mb-5 flex flex-wrap items-center gap-x-4 gap-y-2">
              <h2 className="text-[17px] font-semibold tracking-tight">O dia do time</h2>
              <p className="ml-auto flex items-center gap-4 text-[12.5px] text-ink-2">
                <span className="flex items-center gap-1.5">
                  <span className="h-3 w-5 rounded-full bg-accent" aria-hidden /> trabalhando agora
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="hatch h-3 w-5 rounded-full bg-fill ring-1 ring-inset ring-line-2" aria-hidden /> já trabalhou
                </span>
              </p>
            </header>
            {plan.lanes.length === 0 ? (
              <p className="py-10 text-center text-[15px] text-ink-2">Crie as contas em Equipe e o dia de cada pessoa aparece aqui.</p>
            ) : (
              <DayLine plan={plan} linked />
            )}
          </section>

          <section className="card rise rounded-[22px] p-5" style={{ "--i": 2 } as React.CSSProperties}>
            <h2 className="mb-3 text-[17px] font-semibold tracking-tight">Hoje em números</h2>
            <div className="mb-2.5 rounded-2xl bg-fill p-4">
              <p className="text-[13px] text-ink-2">Links verificados</p>
              <p className="mt-1 text-[56px] font-semibold leading-none tracking-[-0.05em] tabular-nums">
                <CountUp value={today} />
              </p>
              <div className="mt-4">
                <Progress ok={c.ok} broken={c.broken} total={c.total} />
              </div>
              <p className="mt-2 text-[12.5px] text-ink-3">
                {pct(done, c.total)}% de todos os {c.total} links do time
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <Tile label="Online agora" value={`${online.length}/${members.length}`} href="/admin/activity" />
              <Tile label="Pendentes" value={<CountUp value={c.pending} />} href="/admin/links" />
              <Tile label="Quebrados" value={<CountUp value={c.broken} />} href="/admin/links" />
              <Tile label="No estoque" value={<CountUp value={todo.stock} />} href="/admin/links" />
            </div>
          </section>
        </div>

        <WeekStars stars={starsOf(b)} i={3} />

        <div id="enviar" className="grid scroll-mt-24 grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5 lg:grid-cols-[360px_minmax(0,1fr)]">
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
          <Widget title="Últimos 7 dias" className="min-h-72" i={5}>
            <div className="flex-1">
              <Bars data={days} />
            </div>
          </Widget>
        </div>

        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5 lg:grid-cols-3">
        <Widget title="Sem verificar hoje" i={8}>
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
        <Widget title="Acabou de acontecer" className="lg:col-span-2" i={9}>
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

        <Panel title="Atividades" hint="Links enviados, prints avaliados, contas criadas e quem terminou tudo." i={8}>
          <ActivityList rows={events} me={user.id} isAdmin />
        </Panel>
      </div>
    </>
  );
}
