import type { Metadata } from "next";
import { CircleCheck, TriangleAlert, Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { feed, series, team } from "@/lib/data";
import { ago, host, minutes, pct } from "@/lib/format";
import { Avatar, Bars, Empty, Progress, Window, cx } from "@/components/ui";

export const metadata: Metadata = { title: "Atividade" };

export default async function ActivityPage() {
  await requireAdmin();
  const [people, days, recent] = await Promise.all([team(), series(null, 14), feed(30)]);
  const members = people
    .filter((p) => p.role === "member" && p.active)
    .sort((a, b) => b.checks_today - a.checks_today || b.minutes_today - a.minutes_today);

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-4">
        <Window title="Quem está trabalhando" toolbar={<span className="text-xs text-ink-2">números de hoje</span>}>
          {members.length === 0 ? (
            <Empty icon={<Users className="size-6" />} title="Sem funcionários ainda" hint="Crie as contas na janela Equipe." />
          ) : (
            <div className="scroll-thin overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-[13px]">
                <thead className="text-[11px] uppercase tracking-wider text-ink-3">
                  <tr className="border-b border-line">
                    <th className="px-4 py-2.5 font-semibold">Funcionário</th>
                    <th className="px-3 py-2.5 font-semibold">Agora</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Verificou hoje</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Tempo ativo</th>
                    <th className="px-3 py-2.5 text-right font-semibold">7 dias</th>
                    <th className="w-44 px-4 py-2.5 font-semibold">Progresso</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {members.map((p, i) => (
                    <tr key={p.id} className="row-in transition-colors hover:bg-fill" style={{ "--i": i } as React.CSSProperties}>
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-2.5">
                          <Avatar name={p.name} color={p.color} size={30} online={p.online} />
                          <span className="font-medium">{p.name}</span>
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-3 py-3">
                        <span className={cx("text-xs", p.online ? "font-medium text-[#5be37d]" : "text-ink-2")}>
                          {p.online ? "Online" : p.last_seen_at ? `Visto ${ago(p.last_seen_at)}` : "Nunca entrou"}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right text-base font-semibold tabular-nums">
                        {p.checks_today}
                        {p.checks_today === 0 && p.pending > 0 && (
                          <span className="ml-1.5 rounded-full bg-warn/15 px-1.5 py-0.5 align-middle text-[10px] font-medium text-warn">parado</span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-3 text-right tabular-nums text-ink-2">{minutes(p.minutes_today)}</td>
                      <td className="px-3 py-3 text-right tabular-nums text-ink-2">{p.checks_7d}</td>
                      <td className="px-4 py-3">
                        <div className="mb-1 flex justify-between text-xs text-ink-2">
                          <span>{p.pending} pendentes</span>
                          <span className="tabular-nums">{pct(p.ok + p.broken, p.total)}%</span>
                        </div>
                        <Progress ok={p.ok} broken={p.broken} total={p.total} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="border-t border-line px-4 py-2.5 text-xs text-ink-2">
            “Tempo ativo” conta os minutos com o painel aberto e em uso (mouse ou teclado nos últimos 5 minutos). “Verificou” conta links diferentes marcados no dia.
          </p>
        </Window>

        <Window title="Verificações do time · 14 dias">
          <div className="h-52 p-4">
            <Bars data={days} />
          </div>
        </Window>
      </div>

      <Window title="Histórico recente">
        {recent.length === 0 ? (
          <Empty icon={<CircleCheck className="size-6" />} title="Nada por enquanto" hint="As verificações aparecem aqui conforme o time marca os links." />
        ) : (
          <ul className="divide-y divide-line">
            {recent.map((f, i) => (
              <li key={f.id} style={{ "--i": Math.min(i, 16) } as React.CSSProperties} className="row-in flex items-start gap-2.5 px-4 py-2.5 text-[13px]">
                <Avatar name={f.name} color={f.color} size={26} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5">
                    <span className="font-medium">{f.name.split(" ")[0]}</span>
                    {f.status === "ok" ? (
                      <span className="inline-flex items-center gap-1 text-[#5be37d]">
                        <CircleCheck className="size-3.5" aria-hidden /> funcionando
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[#ff6961]">
                        <TriangleAlert className="size-3.5" aria-hidden /> quebrado
                      </span>
                    )}
                  </p>
                  <p className="truncate text-xs text-ink-2">{f.title || host(f.url)}</p>
                </div>
                <span className="shrink-0 text-xs text-ink-3">{ago(f.created_at)}</span>
              </li>
            ))}
          </ul>
        )}
      </Window>
    </div>
  );
}
