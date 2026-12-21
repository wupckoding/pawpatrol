import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { team } from "@/lib/data";
import { ago, pct } from "@/lib/format";
import { Avatar, PageHeader, Panel, Progress, cx } from "@/components/ui";
import { CreateUserForm, UserActions } from "@/components/forms";

export const metadata: Metadata = { title: "Equipe" };

export default async function TeamPage() {
  const me = await requireAdmin();
  const people = await team();
  const active = people.filter((p) => p.active).length;

  return (
    <>
      <PageHeader title="Equipe" subtitle={`${active} conta${active === 1 ? "" : "s"} ativa${active === 1 ? "" : "s"}. Clique em uma pessoa para ver os detalhes.`} />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 sm:gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
        <Panel title="Nova conta" hint="A pessoa recebe uma senha provisória." i={1}>
          <div className="p-5">
            <CreateUserForm leaders={people.filter((p) => p.active && p.role === "member").map((p) => ({ id: p.id, name: p.name }))} />
          </div>
        </Panel>

        <ul className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5 md:grid-cols-2">
          {people.map((p, i) => (
            <li key={p.id} style={{ "--i": Math.min(i + 2, 14) } as React.CSSProperties} className={cx("card rise min-w-0 rounded-[22px] p-5", !p.active && "opacity-70")}>
              <div className="flex items-center gap-3">
                <Avatar name={p.name} color={p.color} src={p.avatar} size={46} online={p.active ? p.online : undefined} />
                <div className="min-w-0 flex-1">
                  <Link href={`/admin/team/${p.id}`} className="block truncate rounded text-[15px] font-semibold hover:underline">
                    {p.name} {p.id === me.id && <span className="font-normal text-ink-3">(você)</span>}
                  </Link>
                  <p className="truncate text-[13px] text-ink-2">
                    @{p.username}
                    {p.leader_name && <span className="text-ink-3"> · equipe de {p.leader_name}</span>}
                  </p>
                  {p.bio && <p className="truncate text-[13px] text-ink-3">{p.bio}</p>}
                </div>
                <span
                  className={cx(
                    "chip shrink-0",
                    !p.active ? "bg-bad/12 text-bad-ink" : p.role === "admin" ? "bg-warn/15 text-warn-ink" : "bg-fill-2 text-ink-2",
                  )}
                >
                  {!p.active ? "Desativada" : p.role === "admin" ? "Admin" : "Funcionário"}
                </span>
              </div>

              {p.role === "member" && (
                <div className="mt-4">
                  <div className="mb-2 flex justify-between text-[13px] text-ink-2">
                    <span>
                      {p.groups} grupo{p.groups === 1 ? "" : "s"} · {p.total} links
                    </span>
                    <span className="font-medium tabular-nums text-ink">{pct(p.ok + p.broken, p.total)}%</span>
                  </div>
                  <Progress ok={p.ok} broken={p.broken} total={p.total} />
                </div>
              )}

              <div className="mt-3 flex items-center justify-between gap-3 text-[13px] text-ink-2">
                <span>{!p.active ? "Sem acesso ao painel" : p.online ? <span className="font-medium text-ok-ink">Online agora</span> : `Último acesso: ${ago(p.last_seen_at)}`}</span>
                <Link href={`/admin/team/${p.id}`} className="inline-flex shrink-0 items-center gap-1 rounded-md py-1 font-medium text-accent-ink">
                  Detalhes <ArrowRight className="size-3.5" aria-hidden />
                </Link>
              </div>

              <div className="mt-4 border-t border-line pt-4">
                <UserActions id={p.id} active={p.active} self={p.id === me.id} photo={Boolean(p.avatar)} />
              </div>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}
