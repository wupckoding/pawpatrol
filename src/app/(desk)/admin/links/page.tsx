import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";
import {
  Boxes,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Inbox,
  Search,
  Target,
} from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { q } from "@/lib/db";
import { adminLinks, stock, stockLinks, team } from "@/lib/data";
import { ago, host } from "@/lib/format";
import {
  Avatar,
  Empty,
  PageHeader,
  Panel,
  StatusPill,
  cx,
} from "@/components/ui";
import {
  BulkDeleteButton,
  DeleteLinkButton,
  PassForm,
  PassOne,
  ResetRoundButton,
  StockForm,
} from "@/components/forms";

export const metadata: Metadata = { title: "Links" };

export default async function AdminLinks({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireAdmin();
  const sp = await searchParams;
  const one = (k: string) =>
    typeof sp[k] === "string" ? (sp[k] as string).trim() : "";
  // Filtros vêm do endereço: valida tudo antes de usar.
  const owner = z.string().uuid().safeParse(one("owner")).data ?? "";
  const status =
    z.enum(["pending", "ok", "broken"]).safeParse(one("status")).data ?? "";
  const search = one("q")
    .replace(/[\u0000-\u001f]/g, "")
    .slice(0, 200);
  const page = Math.max(1, Math.min(100000, parseInt(one("page"), 10) || 1));

  const lote = typeof sp.lote === "string" ? sp.lote.slice(0, 60) : null;
  const [people, batches, inStock, list] = await Promise.all([
    team(),
    stock(),
    stockLinks(lote),
    adminLinks({ owner, status, search, page }),
  ]);
  const stockTotal = batches.reduce((n, b) => n + b.n, 0);
  const controls = batches.reduce((n, b) => n + b.controls, 0);
  const [{ n: out }] = await q<{ n: number }>(
    "select count(*)::int n from links where owner_id is not null",
  );
  const members = people.filter((p) => p.active && p.role === "member");
  const stockShown = lote === null ? stockTotal : (batches.find((b) => b.batch === lote)?.n ?? 0);
  const ownerName = people.find((p) => p.id === owner)?.name;

  const query = (extra: Record<string, string | number>) => {
    const p = new URLSearchParams();
    if (owner) p.set("owner", owner);
    if (status) p.set("status", status);
    if (search) p.set("q", search);
    for (const [k, v] of Object.entries(extra)) p.set(k, String(v));
    return p.toString();
  };

  return (
    <>
      <PageHeader
        title="Links"
        subtitle="Carregue os links no estoque, decida quem recebe cada um e acompanhe a situação de todos."
      />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 sm:gap-5 xl:grid-cols-[360px_minmax(0,1fr)]">
        <div className="space-y-4 sm:space-y-5">
          <Panel
            title="1. Carregar no estoque"
            hint="Os links ficam guardados até você distribuir."
            i={1}
          >
            <div className="p-5">
              <StockForm batches={batches.map((b) => b.batch)} />
            </div>
          </Panel>
          <Panel
            title="2. Distribuir"
            hint="Digite a quantidade: o painel sorteia os links e envia de uma vez."
            i={2}
          >
            <div className="p-5">
              {members.length === 0 ? (
                <p className="text-sm text-ink-2">
                  Crie primeiro a conta de um funcionário em{" "}
                  <Link
                    href="/admin/team"
                    className="font-medium text-accent-ink hover:underline"
                  >
                    Equipe
                  </Link>
                  .
                </p>
              ) : stockTotal === 0 ? (
                <p className="text-sm text-ink-2">
                  O estoque está vazio. Carregue links acima.
                </p>
              ) : (
                <PassForm
                  people={members.map((m) => ({ id: m.id, name: m.name }))}
                  sources={batches.map((b) => ({
                    value: b.batch,
                    label: b.batch || "Sem lote",
                    n: b.n,
                  }))}
                  sourceLabel="Lote"
                  askGroup
                  random
                />
              )}
            </div>
          </Panel>
        </div>

        <div className="space-y-4 sm:space-y-5">
          <Panel
            title="Estoque"
            hint={`${stockTotal} link${stockTotal === 1 ? "" : "s"} esperando distribuição · ${out} já distribuído${out === 1 ? "" : "s"}`}
            toolbar={
              <BulkDeleteButton
                scope={{ kind: "stock", batch: lote }}
                count={stockShown}
                what={lote === null ? "todos os links do estoque" : `o lote “${lote || "Sem lote"}” inteiro`}
              />
            }
            i={2}
          >
            {stockTotal === 0 ? (
              <Empty
                icon={<Boxes className="size-6" />}
                title="Estoque vazio"
                hint="Todos os links carregados já foram distribuídos."
              />
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2 border-b border-line p-4">
                 <div className="seg">
                  <Link
                    href="/admin/links"
                    scroll={false}
                    className={cx(lote === null && "on")}
                  >
                    Tudo{" "}
                    <span className="tabular-nums text-ink-3">
                      {stockTotal}
                    </span>
                  </Link>
                  {batches.map((b) => (
                    <Link
                      key={b.batch}
                      href={`/admin/links?lote=${encodeURIComponent(b.batch)}`}
                      scroll={false}
                      className={cx(lote === b.batch && "on")}
                    >
                      {b.batch || "Sem lote"}{" "}
                      <span className="tabular-nums text-ink-3">{b.n}</span>
                      {b.controls > 0 && (
                        <Target
                          className="size-3.5 text-warn"
                          aria-label="lote de iscas"
                        />
                      )}
                    </Link>
                  ))}
                 </div>
                  {controls > 0 && (
                    <span className="ml-auto inline-flex items-center gap-1.5 self-center text-xs text-ink-3">
                      <Target className="size-3.5 text-warn" aria-hidden />{" "}
                      {controls} isca{controls === 1 ? "" : "s"} no estoque
                    </span>
                  )}
                </div>
                <ul className="scroll-thin max-h-[420px] divide-y divide-line overflow-y-auto">
                  {inStock.map((l) => (
                    <li
                      key={l.id}
                      className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3"
                    >
                      <div className="min-w-0 flex-1 basis-44">
                        <span className="flex items-center gap-2 text-sm font-semibold">
                          <span className="truncate">
                            {l.title || host(l.url)}
                          </span>
                          {l.expected && (
                            <span className="chip shrink-0 bg-warn/15 text-warn-ink">
                              Isca:{" "}
                              {l.expected === "ok" ? "funciona" : "quebrado"}
                            </span>
                          )}
                        </span>
                        <span className="block break-all font-mono text-xs text-ink-2">
                          {l.url}
                        </span>
                        {lote === null && (
                          <span className="mt-0.5 block text-xs text-ink-3">
                            {l.batch || "Sem lote"}
                          </span>
                        )}
                      </div>
                      {members.length > 0 && (
                        <PassOne
                          id={l.id}
                          people={members.map((m) => ({
                            id: m.id,
                            name: m.name,
                          }))}
                        />
                      )}
                      <DeleteLinkButton id={l.id} />
                    </li>
                  ))}
                </ul>
                {inStock.length < stockShown && (
                  <p className="border-t border-line px-5 py-3 text-center text-xs text-ink-3">
                    Mostrando os {inStock.length} primeiros. Use “Distribuir”
                    para passar em quantidade.
                  </p>
                )}
              </>
            )}
          </Panel>

          <Panel
            title="Links distribuídos"
            hint={`${list.total} link${list.total === 1 ? "" : "s"}${owner || status || search ? " neste filtro" : ""}`}
            toolbar={
              <>
                <a
                  href={`/api/export/links?${query({})}`}
                  className="btn"
                  download
                >
                  <Download className="size-4" aria-hidden /> Exportar CSV
                </a>
                <ResetRoundButton
                  owner={owner || null}
                  label={ownerName ?? "o time inteiro"}
                />
                <BulkDeleteButton
                  scope={{ kind: "assigned", owner, status, search }}
                  count={list.total}
                  what={
                    owner || status || search
                      ? `os ${list.total} links deste filtro${ownerName ? ` (de ${ownerName})` : ""}`
                      : "TODOS os links já distribuídos, de todo o time"
                  }
                />
              </>
            }
            i={3}
          >
            <form
              className="flex flex-wrap gap-2 border-b border-line p-4"
              role="search"
            >
              <div className="relative w-full">
                <Search
                  className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-3"
                  aria-hidden
                />
                <input
                  name="q"
                  defaultValue={search}
                  className="field !pl-10"
                  placeholder="Buscar por link, título, grupo, pessoa ou observação"
                  aria-label="Buscar"
                />
              </div>
              <select
                name="owner"
                defaultValue={owner}
                className="field w-auto min-w-44 flex-1"
                aria-label="Funcionário"
              >
                <option value="">Todos os funcionários</option>
                {people
                  .filter((p) => p.total > 0 || p.role === "member")
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                      {p.active ? "" : " (desativado)"}
                    </option>
                  ))}
              </select>
              <select
                name="status"
                defaultValue={status}
                className="field w-auto min-w-40 flex-1"
                aria-label="Situação"
              >
                <option value="">Todas as situações</option>
                <option value="pending">Pendentes</option>
                <option value="ok">Funcionando</option>
                <option value="broken">Quebrados</option>
              </select>
              <button className="btn btn-primary h-11">Filtrar</button>
              {(owner || status || search) && (
                <Link href="/admin/links" className="btn h-11">
                  Limpar
                </Link>
              )}
            </form>

            {list.rows.length === 0 ? (
              <Empty
                icon={<Inbox className="size-6" />}
                title="Nenhum link encontrado"
                hint="Distribua links do estoque ou ajuste os filtros."
              />
            ) : (
              <ul className="divide-y divide-line">
                {list.rows.map((l, i) => (
                  <li
                    key={l.id}
                    className="row-in flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3.5"
                    style={{ "--i": Math.min(i, 16) } as React.CSSProperties}
                  >
                    <div className="min-w-0 flex-1 basis-52">
                      <a
                        href={l.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group block rounded-md"
                      >
                        <span className="flex items-center gap-1.5 text-sm font-semibold">
                          <span className="truncate">
                            {l.title || host(l.url)}
                          </span>
                          <ExternalLink
                            className="size-3.5 shrink-0 text-ink-3 group-hover:text-accent"
                            aria-hidden
                          />
                        </span>
                        <span className="block break-all font-mono text-xs text-ink-2">
                          {l.url}
                        </span>
                      </a>
                      {l.note && (
                        <p className="mt-1 inline-block rounded-lg bg-warn/14 px-2 py-0.5 text-xs text-warn-ink">
                          Obs.: {l.note}
                        </p>
                      )}
                      <Link
                        href={`/admin/team/${l.owner_id}`}
                        className="mt-1.5 flex w-fit max-w-full items-center gap-1.5 rounded-full text-[13px] text-ink-2 hover:text-ink"
                      >
                        <Avatar name={l.owner_name} color={l.owner_color} src={l.owner_avatar} size={20} />
                        <span className="truncate">
                          <span className="font-medium text-ink">{l.owner_name}</span> · {l.group_name}
                          {l.checked_at ? ` · ${ago(l.checked_at)}` : ""}
                        </span>
                      </Link>
                    </div>
                    <StatusPill status={l.status} />
                    <DeleteLinkButton id={l.id} />
                  </li>
                ))}
              </ul>
            )}

            {list.pages > 1 && (
              <nav
                className="flex items-center justify-between gap-3 border-t border-line px-5 py-3"
                aria-label="Páginas"
              >
                <p className="text-[13px] text-ink-2">
                  Página{" "}
                  <strong className="font-semibold text-ink">
                    {list.page}
                  </strong>{" "}
                  de {list.pages}
                </p>
                <div className="flex gap-2">
                  <PageLink
                    href={`/admin/links?${query({ page: list.page - 1 })}`}
                    disabled={list.page <= 1}
                  >
                    <ChevronLeft className="size-4" aria-hidden /> Anterior
                  </PageLink>
                  <PageLink
                    href={`/admin/links?${query({ page: list.page + 1 })}`}
                    disabled={list.page >= list.pages}
                  >
                    Próxima <ChevronRight className="size-4" aria-hidden />
                  </PageLink>
                </div>
              </nav>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}

function PageLink({
  href,
  disabled,
  children,
}: {
  href: string;
  disabled: boolean;
  children: React.ReactNode;
}) {
  if (disabled) {
    return (
      <span className={cx("btn pointer-events-none opacity-40")} aria-disabled>
        {children}
      </span>
    );
  }
  return (
    <Link href={href} className="btn">
      {children}
    </Link>
  );
}
