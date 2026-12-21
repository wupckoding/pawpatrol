import type { Metadata } from "next";
import Link from "next/link";
import { CircleCheck, History, Info, TriangleAlert, Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { feed, team } from "@/lib/data";
import { ago, host, minutes, pct } from "@/lib/format";
import { Avatar, Empty, PageHeader, Panel, Progress } from "@/components/ui";

export const metadata: Metadata = { title: "Atividade" };

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="w-[4.5rem] shrink-0">
      <p className="text-base font-semibold leading-tight tabular-nums">{children}</p>
      <p className="text-xs text-ink-3">{label}</p>
    </div>
  );
}

/** Quem está trabalhando: verificações de hoje, da semana e tempo ativo de cada pessoa. */
export default async function ActivityPage() {
  await requireAdmin();
  const [people, recent] = await Promise.all([team(), feed(30)]);
  const members = people.filter((p) => p.role === "member" && p.active).sort((a, b) => b.checks_today - a.checks_today || b.minutes_today - a.minutes_today);

  return (
    <>
      <PageHeader title="Atividade" subtitle="Quem está trabalhando agora e quanto cada pessoa verificou." />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 sm:gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Panel title="Hoje, por pessoa" hint="Ordenado por links verificados hoje." i={1}>
          {members.length === 0 ? (
            <Empty icon={<Users className="size-6" />} title="Sem funcionários ainda" hint="Crie as contas em Equipe." />
          ) : (
            <ul className="divide-y divide-line">
              {members.map((p, i) => (
                <li key={p.id} className="row-in flex flex-wrap items-center gap-x-5 gap-y-3 px-5 py-4" style={{ "--i": Math.min(i, 14) } as React.CSSProperties}>
                  <Link href={`/admin/team/${p.id}`} className="flex min-w-0 flex-1 basis-52 items-center gap-3 rounded-lg">
                    <Avatar name={p.name} color={p.color} src={p.avatar} size={42} online={p.online} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{p.name}</span>
                      <span className="block text-xs text-ink-2">{p.online ? <span className="font-medium text-ok-ink">Online agora</span> : `Visto ${ago(p.last_seen_at)}`}</span>
                    </span>
                  </Link>
                  <div className="flex gap-4">
                    <Stat label="hoje">{p.checks_today}</Stat>
                    <Stat label="7 dias">{p.checks_7d}</Stat>
                    <Stat label="tempo ativo">{minutes(p.minutes_today)}</Stat>
                  </div>
                  <div className="w-full sm:w-44">
                    <div className="mb-1.5 flex justify-between text-xs text-ink-2">
                      <span>{p.pending} pendentes</span>
                      <span className="font-medium tabular-nums text-ink">{pct(p.ok + p.broken, p.total)}%</span>
                    </div>
                    <Progress ok={p.ok} broken={p.broken} total={p.total} />
                  </div>
                </li>
              ))}
            </ul>
          )}
          <p className="flex items-start gap-2 border-t border-line px-5 py-3 text-xs leading-relaxed text-ink-2">
            <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
            <span>
              <strong className="font-semibold text-ink">Tempo ativo</strong> conta os minutos em que a pessoa mexeu no painel. É um indicador, não um relógio de ponto: compare sempre com os links verificados.
            </span>
          </p>
        </Panel>

        <Panel title="Últimas verificações" hint="As 30 mais recentes do time." i={2}>
          {recent.length === 0 ? (
            <Empty icon={<History className="size-6" />} title="Nada por aqui ainda" hint="As verificações aparecem aqui assim que alguém marcar um link." />
          ) : (
            <ul className="divide-y divide-line">
              {recent.map((f) => (
                <li key={f.id} className="flex items-center gap-3 px-5 py-2.5 text-[13px]">
                  <Avatar name={f.name} color={f.color} src={f.avatar} size={28} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{f.name}</p>
                    <p className="truncate text-xs text-ink-2">{f.url ? f.title || host(f.url) : "link excluído"}</p>
                  </div>
                  <div className="shrink-0 text-right">
                    {f.status === "ok" ? (
                      <CircleCheck className="ml-auto size-[18px] text-ok" aria-label="Funcionando" />
                    ) : (
                      <TriangleAlert className="ml-auto size-[18px] text-bad" aria-label="Quebrado" />
                    )}
                    <p className="text-xs text-ink-3">{ago(f.created_at)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </>
  );
}
