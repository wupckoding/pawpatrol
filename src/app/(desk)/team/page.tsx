import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { groupsOf, reportsOf } from "@/lib/data";
import { ago, pct } from "@/lib/format";
import { Avatar, Empty, PageHeader, Panel, Progress, cx } from "@/components/ui";
import { CreateUserForm, PassForm, UserActions } from "@/components/forms";

export const metadata: Metadata = { title: "Minha equipe" };

/** O funcionário cria as contas de quem ele trouxe e repassa os próprios links para essas pessoas. */
export default async function MyTeam() {
  const me = await requireUser();
  if (me.role === "admin") redirect("/admin/team");
  const [people, groups] = await Promise.all([reportsOf(me.id), groupsOf(me.id)]);
  const active = people.filter((p) => p.active);
  const sources = groups.filter((g) => g.pending > 0).map((g) => ({ value: g.id, label: g.name, n: g.pending }));

  return (
    <>
      <PageHeader
        title="Minha equipe"
        subtitle={
          people.length
            ? `${active.length} pessoa${active.length === 1 ? "" : "s"} na sua equipe. Passe seus links pendentes para elas e acompanhe o andamento.`
            : "Traga pessoas para trabalhar com você: crie a conta delas e passe parte dos seus links."
        }
      />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 sm:gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
        <div className="space-y-4 sm:space-y-5">
          <Panel title="Nova pessoa na equipe" hint="Ela recebe uma senha provisória." i={1}>
            <div className="p-5">
              <CreateUserForm own />
            </div>
          </Panel>
          {active.length > 0 && (
            <Panel title="Passar links" hint="Só os seus links pendentes podem ser passados." i={2}>
              <div className="p-5">
                {sources.length === 0 ? (
                  <p className="text-sm text-ink-2">Você não tem links pendentes para passar.</p>
                ) : (
                  <PassForm people={active.map((p) => ({ id: p.id, name: p.name }))} sources={sources} sourceLabel="Do grupo" />
                )}
              </div>
            </Panel>
          )}
        </div>

        {people.length === 0 ? (
          <section className="card rise rounded-3xl" style={{ "--i": 2 } as React.CSSProperties}>
            <Empty icon={<Users className="size-6" />} title="Sua equipe ainda está vazia" hint="Crie a primeira conta ao lado. Para passar um link só, use o seletor em Meus links." />
          </section>
        ) : (
          <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5 md:grid-cols-2">
            {people.map((p, i) => (
              <li key={p.id} style={{ "--i": Math.min(i + 2, 14) } as React.CSSProperties} className={cx("card lift rise min-w-0 rounded-3xl p-5", !p.active && "opacity-70")}>
                <div className="flex items-center gap-3">
                  <Avatar name={p.name} color={p.color} size={46} online={p.active ? p.online : undefined} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-semibold">{p.name}</p>
                    <p className="truncate text-[13px] text-ink-2">@{p.username}</p>
                  </div>
                  {!p.active && <span className="shrink-0 rounded-full bg-bad/12 px-2.5 py-1 text-xs font-medium text-bad-ink">Desativada</span>}
                </div>
                <div className="mt-4">
                  <div className="mb-2 flex justify-between text-[13px] text-ink-2">
                    <span>
                      {p.total} links · {p.pending} pendentes
                    </span>
                    <span className="font-medium tabular-nums text-ink">{pct(p.ok + p.broken, p.total)}%</span>
                  </div>
                  <Progress ok={p.ok} broken={p.broken} total={p.total} />
                </div>
                <p className="mt-3 text-[13px] text-ink-2">
                  {p.online ? <span className="font-medium text-ok-ink">Online agora</span> : `Último acesso: ${ago(p.last_seen_at)}`} ·{" "}
                  <strong className="font-semibold text-ink">{p.checks_today}</strong> verificados hoje
                </p>
                {p.active && (
                  <div className="mt-4 border-t border-line pt-4">
                    <UserActions id={p.id} active={p.active} self={false} leader />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
