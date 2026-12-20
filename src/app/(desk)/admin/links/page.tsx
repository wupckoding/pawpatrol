import type { Metadata } from "next";
import Link from "next/link";
import { ExternalLink, Inbox, Search } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { q } from "@/lib/db";
import { adminLinks, team } from "@/lib/data";
import { ago, host } from "@/lib/format";
import { Avatar, Empty, StatusPill, Window } from "@/components/ui";
import { DeleteLinkButton, ImportForm, ResetRoundButton } from "@/components/forms";

export const metadata: Metadata = { title: "Links" };

const UUID = /^[0-9a-f-]{36}$/i;

export default async function AdminLinks({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requireAdmin();
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const owner = UUID.test(one("owner")) ? one("owner") : "";
  const status = ["pending", "ok", "broken"].includes(one("status")) ? one("status") : "";
  const search = one("q").slice(0, 200);

  const [people, groups, { rows, total }] = await Promise.all([
    team(),
    q<{ owner_id: string; name: string }>("select owner_id, name from groups order by name"),
    adminLinks({ owner, status, search }),
  ]);
  const members = people.filter((p) => p.active && p.role === "member");
  const ownerName = people.find((p) => p.id === owner)?.name;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
      <Window title="Enviar links">
        <div className="p-4">
          {members.length === 0 ? (
            <p className="text-[13px] text-ink-2">
              Crie primeiro a conta de um funcionário em{" "}
              <Link href="/admin/team" className="text-[#6cb6ff] hover:underline">
                Equipe
              </Link>
              .
            </p>
          ) : (
            <ImportForm users={members.map((m) => ({ id: m.id, name: m.name }))} groups={groups} />
          )}
        </div>
      </Window>

      <Window
        title="Todos os links"
        toolbar={<ResetRoundButton owner={owner || null} label={ownerName ?? "o time inteiro"} />}
      >
        <form className="flex flex-wrap gap-2 border-b border-line p-3" role="search">
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-3 top-3 size-4 text-ink-3" aria-hidden />
            <input name="q" defaultValue={search} className="field !pl-9" placeholder="Buscar por link, título ou grupo" aria-label="Buscar" />
          </div>
          <select name="owner" defaultValue={owner} className="field w-auto min-w-40 flex-1" aria-label="Funcionário">
            <option value="">Todos os funcionários</option>
            {people.filter((p) => p.total > 0 || p.role === "member").map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <select name="status" defaultValue={status} className="field w-auto min-w-36 flex-1" aria-label="Situação">
            <option value="">Todas as situações</option>
            <option value="pending">Pendentes</option>
            <option value="ok">Funcionando</option>
            <option value="broken">Quebrados</option>
          </select>
          <button className="btn h-10">Filtrar</button>
        </form>

        {rows.length === 0 ? (
          <Empty icon={<Inbox className="size-6" />} title="Nenhum link encontrado" hint="Envie links pelo formulário ao lado ou ajuste os filtros." />
        ) : (
          <div className="scroll-thin overflow-x-auto">
            <table className="w-full min-w-[560px] table-fixed text-left text-[13px]">
              <thead className="text-[11px] uppercase tracking-wider text-ink-3">
                <tr className="border-b border-line">
                  <th className="px-4 py-2.5 font-semibold">Link</th>
                  <th className="w-44 px-3 py-2.5 font-semibold">Funcionário</th>
                  <th className="w-36 px-3 py-2.5 font-semibold">Situação</th>
                  <th className="w-12 px-2 py-2.5">
                    <span className="sr-only">Ações</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((l, i) => (
                  <tr key={l.id} className="row-in transition-colors hover:bg-fill" style={{ "--i": Math.min(i, 16) } as React.CSSProperties}>
                    <td className="px-4 py-2.5">
                      <a href={l.url} target="_blank" rel="noopener noreferrer" className="group block rounded-md">
                        <span className="flex items-center gap-1.5 font-medium">
                          <span className="truncate">{l.title || host(l.url)}</span>
                          <ExternalLink className="size-3 shrink-0 text-ink-3 group-hover:text-accent" aria-hidden />
                        </span>
                        <span className="block truncate font-mono text-xs text-ink-2">{l.url}</span>
                      </a>
                      {l.note && <p className="mt-0.5 truncate text-xs text-warn/90">Obs.: {l.note}</p>}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span className="flex items-center gap-2">
                        <Avatar name={l.owner_name} color={l.owner_color} size={24} />
                        <span>
                          <span className="block max-w-28 truncate font-medium leading-tight">{l.owner_name}</span>
                          <span className="block max-w-28 truncate text-xs text-ink-3">{l.group_name}</span>
                        </span>
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <StatusPill status={l.status} />
                      {l.checked_at && <span className="mt-0.5 block text-[11px] text-ink-3">{ago(l.checked_at)}</span>}
                    </td>
                    <td className="px-2 py-2.5">
                      <DeleteLinkButton id={l.id} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="border-t border-line px-4 py-2.5 text-xs text-ink-2">
          {rows.length < total ? `Mostrando os ${rows.length} mais recentes de ${total}. Use os filtros para refinar.` : `${total} link${total === 1 ? "" : "s"}`}
        </p>
      </Window>
    </div>
  );
}
