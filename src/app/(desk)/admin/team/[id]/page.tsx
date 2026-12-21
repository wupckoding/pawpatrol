import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { ArrowLeft, CalendarDays, CircleCheck, Folder, History, Hourglass, Link2, ListChecks, Timer, TriangleAlert } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { activityOf, feed, groupsOf, person } from "@/lib/data";
import { ago, host, minutes, weekday } from "@/lib/format";
import { Avatar, Kpi, Panel, Progress } from "@/components/ui";
import { GroupEditor, ResetRoundButton, UserActions } from "@/components/forms";

export const metadata: Metadata = { title: "Funcionário" };

/** Tudo sobre uma pessoa: o que fez hoje, dia a dia, grupos e últimas verificações. */
export default async function PersonPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireAdmin();
  const id = z.string().uuid().safeParse((await params).id).data;
  if (!id) notFound();
  const p = await person(id);
  if (!p) redirect("/admin/team");
  const [days, groups, recent] = await Promise.all([activityOf(id, 14), groupsOf(id), feed(15, id)]);
  const maxN = Math.max(1, ...days.map((d) => d.n));

  return (
    <>
      <Link href="/admin/team" className="rise mb-4 inline-flex items-center gap-1.5 rounded-md text-[13px] font-medium text-ink-2 hover:text-ink">
        <ArrowLeft className="size-4" aria-hidden /> Equipe
      </Link>

      <header className="card rise mb-4 flex flex-wrap items-center gap-4 rounded-[22px] p-5 sm:mb-5">
        <Avatar name={p.name} color={p.color} src={p.avatar} size={72} online={p.active ? p.online : undefined} />
        <div className="min-w-0 flex-1 basis-48">
          <h1 className="truncate text-[28px] font-bold tracking-[-0.025em]">{p.name}</h1>
          {p.bio && <p className="text-[15px] text-ink-2">{p.bio}</p>}
          <p className="text-sm text-ink-2">
            @{p.username} · {p.role === "admin" ? "Administrador" : "Funcionário"} ·{" "}
            {!p.active ? <span className="font-medium text-bad-ink">conta desativada</span> : p.online ? <span className="font-medium text-ok-ink">online agora</span> : `visto ${ago(p.last_seen_at)}`}
          </p>
        </div>
        <div className="flex flex-wrap items-start gap-2">
          <Link href={`/admin/links?owner=${p.id}`} className="btn h-10">
            <Link2 className="size-4" aria-hidden /> Ver links
          </Link>
          {p.total > 0 && <ResetRoundButton owner={p.id} label={p.name} />}
        </div>
        <div className="w-full border-t border-line pt-4">
          <UserActions id={p.id} active={p.active} self={p.id === me.id} photo={Boolean(p.avatar)} />
        </div>
      </header>

      <div className="mb-4 grid grid-cols-2 gap-3 sm:mb-5 sm:gap-5 xl:grid-cols-4 [&>*]:min-w-0">
        <Kpi label="Verificados hoje" value={p.checks_today} sub="links diferentes" icon={<ListChecks className="size-[18px]" />} i={1} />
        <Kpi label="Tempo ativo hoje" value={minutes(p.minutes_today)} sub="com o painel em uso" icon={<Timer className="size-[18px]" />} tone="ok" i={2} />
        <Kpi label="Últimos 7 dias" value={p.checks_7d} sub="verificações" icon={<CalendarDays className="size-[18px]" />} i={3} />
        <Kpi label="Pendentes" value={p.pending} sub={`de ${p.total} links`} icon={<Hourglass className="size-[18px]" />} tone="warn" i={4} />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 sm:gap-5 lg:grid-cols-2">
        <Panel title="Dia a dia" hint="Últimos 14 dias: links verificados e tempo ativo." i={5}>
          <ul className="divide-y divide-line">
            {[...days].reverse().map((d, i) => (
              <li key={d.day} className="flex items-center gap-3 px-5 py-2.5 text-[13px]">
                <span className="w-20 shrink-0 text-ink-2">
                  <span className="font-medium text-ink">{i === 0 ? "hoje" : weekday(d.day)}</span> {d.day.slice(8)}/{d.day.slice(5, 7)}
                </span>
                <div className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-track">
                  <div className="grow-x h-full rounded-full bg-accent" style={{ width: `${(d.n / maxN) * 100}%` }} />
                </div>
                <span className="w-16 shrink-0 text-right tabular-nums">
                  <strong className="font-semibold">{d.n}</strong> <span className="text-ink-3">links</span>
                </span>
                <span className="w-20 shrink-0 text-right tabular-nums text-ink-2">{d.minutes ? minutes(d.minutes) : "—"}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <div className="space-y-4 sm:space-y-5">
          <Panel title="Grupos" hint={`${groups.length} grupo${groups.length === 1 ? "" : "s"}`} i={6}>
            {groups.length === 0 ? (
              <p className="flex items-center justify-center gap-2 px-5 py-8 text-sm text-ink-2">
                <Folder className="size-4" aria-hidden /> Nenhum grupo ainda. Envie links em Links.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {groups.map((g) => (
                  <li key={g.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3">
                    <div className="min-w-0 flex-1 basis-40">
                      <div className="mb-2 flex items-baseline justify-between gap-3 text-sm">
                        <span className="truncate font-medium">{g.name}</span>
                        <span className="shrink-0 tabular-nums text-ink-2">
                          {g.ok + g.broken}/{g.total}
                        </span>
                      </div>
                      <Progress ok={g.ok} broken={g.broken} total={g.total} />
                    </div>
                    <GroupEditor id={g.id} name={g.name} total={g.total} />
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Últimas verificações" i={7}>
            {recent.length === 0 ? (
              <p className="flex items-center justify-center gap-2 px-5 py-8 text-sm text-ink-2">
                <History className="size-4" aria-hidden /> Nenhuma verificação registrada.
              </p>
            ) : (
              <ul className="divide-y divide-line">
                {recent.map((f) => (
                  <li key={f.id} className="flex items-center gap-2.5 px-5 py-2.5 text-[13px]">
                    {f.status === "ok" ? (
                      <CircleCheck className="size-[18px] shrink-0 text-ok" aria-label="Funcionando" />
                    ) : (
                      <TriangleAlert className="size-[18px] shrink-0 text-bad" aria-label="Quebrado" />
                    )}
                    <span className="min-w-0 flex-1 truncate">{f.url ? f.title || host(f.url) : <span className="text-ink-3">link excluído</span>}</span>
                    <span className="shrink-0 text-xs text-ink-3">{ago(f.created_at)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
