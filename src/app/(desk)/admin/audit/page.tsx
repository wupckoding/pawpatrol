import type { Metadata } from "next";
import Link from "next/link";
import { Camera, ShieldCheck, Target } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { audit, misses, proofQueue, rules } from "@/lib/data";
import { ago } from "@/lib/format";
import { Avatar, Empty, PageHeader, Panel, cx } from "@/components/ui";
import { ReviewButtons, RulesForm } from "@/components/forms";

export const metadata: Metadata = { title: "Auditoria" };

const LABEL = { ok: "Funciona", broken: "Quebrado" } as const;

/** Prova de trabalho: nota de confiabilidade de cada pessoa, prints para avaliar e iscas erradas. */
export default async function AuditPage() {
  await requireAdmin();
  const [people, queue, wrong, r] = await Promise.all([audit(), proofQueue(), misses(), rules()]);

  return (
    <>
      <PageHeader
        title="Auditoria"
        kicker="PROVA DE TRABALHO"
        subtitle="Confira se a equipe está verificando os links de verdade: prints-surpresa, links-isca e tempo gasto em cada link."
      />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 sm:gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
        <Panel title="Regras" hint="Valem para todos os funcionários." i={1}>
          <div className="p-5">
            <RulesForm rules={r} />
          </div>
        </Panel>

        <div className="space-y-4 sm:space-y-5">
          <Panel title="Confiabilidade" hint="Últimos 30 dias. A nota junta iscas acertadas e prints aprovados." i={2}>
            {people.length === 0 ? (
              <Empty icon={<ShieldCheck className="size-6" />} title="Sem funcionários ainda" />
            ) : (
              <div className="scroll-thin overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-[13px]">
                  <thead className="border-b border-line text-xs text-ink-3">
                    <tr>
                      <th className="px-5 py-3 font-medium">Pessoa</th>
                      <th className="px-3 py-3 font-medium">Nota</th>
                      <th className="px-3 py-3 font-medium">Iscas</th>
                      <th className="px-3 py-3 font-medium">Prints</th>
                      <th className="px-3 py-3 font-medium">Tempo por link</th>
                      <th className="px-5 py-3 text-right font-medium">Verificações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {people.map((p, i) => (
                      <tr key={p.id} className="row-in transition-colors hover:bg-fill" style={{ "--i": Math.min(i, 14) } as React.CSSProperties}>
                        <td className="px-5 py-3">
                          <Link href={`/admin/team/${p.id}`} className="flex items-center gap-2.5 rounded-lg">
                            <Avatar name={p.name} color={p.color} size={32} />
                            <span className="min-w-0">
                              <span className="block truncate font-medium">{p.name}</span>
                              {p.leader_name && <span className="block truncate text-xs text-ink-3">equipe de {p.leader_name}</span>}
                            </span>
                          </Link>
                        </td>
                        <td className="px-3 py-3">
                          {p.score === null ? (
                            <span className="text-ink-3">sem dados</span>
                          ) : (
                            <span
                              className={cx(
                                "inline-flex h-7 items-center rounded-full px-2.5 text-xs font-semibold tabular-nums",
                                p.score >= 90 ? "bg-ok/12 text-ok-ink" : p.score >= 70 ? "bg-warn/15 text-warn-ink" : "bg-bad/12 text-bad-ink",
                              )}
                            >
                              {p.score}%
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 tabular-nums">
                          {p.controls ? (
                            <>
                              <strong className={cx("font-semibold", p.controls_ok < p.controls ? "text-bad-ink" : "text-ok-ink")}>{p.controls_ok}</strong>
                              <span className="text-ink-3"> / {p.controls} certas</span>
                            </>
                          ) : (
                            <span className="text-ink-3">nenhuma</span>
                          )}
                        </td>
                        <td className="px-3 py-3 tabular-nums">
                          <span className="text-ok-ink">{p.proofs_ok}</span> <span className="text-ink-3">ok ·</span> <span className={p.proofs_bad ? "text-bad-ink" : "text-ink-3"}>{p.proofs_bad}</span>{" "}
                          <span className="text-ink-3">recusados{p.proofs_wait ? ` · ${p.proofs_wait} na fila` : ""}</span>
                        </td>
                        <td className="px-3 py-3 tabular-nums">{p.median_s === null ? <span className="text-ink-3">sem dados</span> : `${p.median_s}s (mediana)`}</td>
                        <td className="px-5 py-3 text-right font-medium tabular-nums">{p.checks}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          <Panel title="Prints para avaliar" hint={queue.total ? `${queue.total} na fila, do mais antigo para o mais novo` : "Nenhum print esperando"} i={3}>
            {queue.rows.length === 0 ? (
              <Empty icon={<Camera className="size-6" />} title="Fila vazia" hint="Quando alguém enviar um print, ele aparece aqui para você aprovar ou recusar." />
            ) : (
              <ul className="grid gap-4 p-4 sm:grid-cols-2">
                {queue.rows.map((p) => (
                  <li key={p.id} className="overflow-hidden rounded-2xl border border-line bg-sunken">
                    <a href={`/api/proof/${p.id}`} target="_blank" rel="noopener noreferrer" className="block bg-black/40" title="Abrir o print em tamanho real">
                      {/* eslint-disable-next-line @next/next/no-img-element -- imagem vem do banco, por rota protegida */}
                      <img src={`/api/proof/${p.id}`} alt={`Print enviado por ${p.user_name}`} loading="lazy" className="h-44 w-full object-contain" />
                    </a>
                    <div className="space-y-3 p-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={p.user_name} color={p.user_color} size={28} />
                        <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{p.user_name}</span>
                        <span className={cx("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold", p.status === "ok" ? "bg-ok/12 text-ok-ink" : "bg-bad/12 text-bad-ink")}>
                          Marcou: {LABEL[p.status]}
                        </span>
                      </div>
                      <p className="break-all font-mono text-xs text-ink-2">{p.url}</p>
                      <p className="text-xs text-ink-3">{ago(p.created_at)}</p>
                      <ReviewButtons id={p.id} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Iscas marcadas errado" hint="Links de resposta conhecida que alguém marcou diferente." i={4}>
            {wrong.length === 0 ? (
              <Empty icon={<Target className="size-6" />} title="Nenhum erro em isca" hint="Carregue um lote de iscas em Links para testar a equipe." />
            ) : (
              <ul className="divide-y divide-line">
                {wrong.map((m) => (
                  <li key={m.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3 text-[13px]">
                    <Avatar name={m.name} color={m.color} size={28} />
                    <span className="w-36 shrink-0 truncate font-medium">{m.name}</span>
                    <span className="min-w-0 flex-1 basis-48 break-all font-mono text-xs text-ink-2">{m.url ?? "link excluído"}</span>
                    <span className="shrink-0 text-bad-ink">
                      marcou {LABEL[m.status as "ok" | "broken"].toLowerCase()}, era {LABEL[m.expected as "ok" | "broken"].toLowerCase()}
                    </span>
                    <span className="shrink-0 text-xs text-ink-3">{ago(m.created_at)}</span>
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
