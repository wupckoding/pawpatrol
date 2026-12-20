"use client";

import { useMemo, useOptimistic, useState, useTransition } from "react";
import { Check, ExternalLink, Folder, Inbox, MessageSquareText, PartyPopper, TriangleAlert, Undo2 } from "lucide-react";
import { markLink } from "@/lib/actions";
import type { LinkRow, Status } from "@/lib/data";
import { ago, host } from "@/lib/format";
import { Empty, Progress, cx } from "./ui";

const FILTERS: { key: Status | "all"; label: string }[] = [
  { key: "pending", label: "Pendentes" },
  { key: "all", label: "Todos" },
  { key: "ok", label: "Funcionando" },
  { key: "broken", label: "Quebrados" },
];
const REASONS = ["Erro 404", "Página em branco", "Não carrega", "Conteúdo errado"];
const PAGE = 60;

type Patch = { id: string; status: Status; note?: string };

export function LinksBoard({ links }: { links: LinkRow[] }) {
  const [list, apply] = useOptimistic(links, (state, p: Patch) =>
    state.map((l) =>
      l.id !== p.id
        ? l
        : {
            ...l,
            status: p.status,
            note: p.status === "pending" ? null : p.note === undefined ? l.note : p.note || null,
            checked_at: p.status === "pending" ? null : l.status === p.status ? l.checked_at : new Date(),
          },
    ),
  );
  const [, start] = useTransition();
  const [group, setGroup] = useState("all");
  const [filter, setFilter] = useState<Status | "all">("pending");
  // Links marcados continuam na lista até trocar de filtro: nada pula de lugar debaixo do cursor.
  const [kept, setKept] = useState<Set<string>>(new Set());
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE);

  const view = (g: string, f: Status | "all") => {
    setGroup(g);
    setFilter(f);
    setKept(new Set());
    setNoteFor(null);
    setLimit(PAGE);
  };

  const mark = (id: string, status: Status, note?: string) => {
    setKept((k) => new Set(k).add(id));
    setNoteFor(status === "broken" && note === undefined ? id : null);
    start(async () => {
      apply({ id, status, note });
      await markLink(id, status, note);
    });
  };

  const groups = useMemo(() => {
    const m = new Map<string, { id: string; name: string; total: number; ok: number; broken: number }>();
    for (const l of list) {
      const g = m.get(l.group_id) ?? { id: l.group_id, name: l.group_name, total: 0, ok: 0, broken: 0 };
      g.total++;
      if (l.status === "ok") g.ok++;
      if (l.status === "broken") g.broken++;
      m.set(l.group_id, g);
    }
    return [...m.values()];
  }, [list]);

  const inGroup = list.filter((l) => group === "all" || l.group_id === group);
  const matching = inGroup.filter((l) => filter === "all" || l.status === filter || kept.has(l.id));
  const shown = matching.slice(0, limit);
  const count = (k: Status | "all") => (k === "all" ? inGroup.length : inGroup.filter((l) => l.status === k).length);
  const totals = { total: list.length, ok: list.filter((l) => l.status === "ok").length, broken: list.filter((l) => l.status === "broken").length };

  if (!links.length) {
    return <Empty icon={<Inbox className="size-6" />} title="Nenhum link por aqui ainda" hint="Quando o administrador enviar seus links, eles aparecem aqui." />;
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-[250px_minmax(0,1fr)]">
      {/* Grupos */}
      <aside className="scroll-thin flex gap-2 overflow-x-auto border-b border-line bg-sunken p-3 md:block md:space-y-1.5 md:border-b-0 md:border-r">
        <p className="hidden px-2 pb-1 pt-1 text-xs font-semibold uppercase tracking-wider text-ink-3 md:block">Grupos</p>
        {[{ id: "all", name: "Todos os grupos", ...totals }, ...groups].map((g) => {
          const on = group === g.id;
          return (
            <button
              key={g.id}
              onClick={() => view(g.id, filter)}
              aria-pressed={on}
              className={cx(
                "min-w-44 shrink-0 cursor-pointer rounded-2xl border p-3 text-left transition-all md:w-full md:min-w-0",
                on ? "border-accent bg-surface shadow-[0_6px_18px_-10px_var(--accent)]" : "border-transparent hover:bg-fill-2",
              )}
            >
              <span className="flex items-center gap-2 text-sm font-medium">
                <Folder className={cx("size-4 shrink-0", on ? "text-accent" : "text-ink-3")} aria-hidden />
                <span className="truncate">{g.name}</span>
                <span className="ml-auto text-xs tabular-nums text-ink-2">
                  {g.ok + g.broken}/{g.total}
                </span>
              </span>
              <span className="mt-2.5 block">
                <Progress ok={g.ok} broken={g.broken} total={g.total} />
              </span>
            </button>
          );
        })}
      </aside>

      <div className="min-w-0">
        {/* Filtros */}
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3" role="group" aria-label="Filtrar por situação">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              aria-pressed={filter === f.key}
              onClick={() => view(group, f.key)}
              className={cx(
                "h-11 cursor-pointer rounded-xl px-3.5 text-sm font-medium transition-colors sm:h-10",
                filter === f.key ? "bg-accent text-on-accent" : "text-ink-2 hover:bg-fill-2",
              )}
            >
              {f.label} <span className={cx("ml-1 tabular-nums", filter === f.key ? "text-on-accent/80" : "text-ink-3")}>{count(f.key)}</span>
            </button>
          ))}
        </div>

        {shown.length === 0 ? (
          filter === "pending" ? (
            <Empty icon={<PartyPopper className="size-6" />} title="Tudo verificado!" hint={group === "all" ? "Você não tem links pendentes." : "Não há links pendentes neste grupo."} />
          ) : (
            <Empty icon={<Inbox className="size-6" />} title="Nada neste filtro" />
          )
        ) : (
          <ul className="divide-y divide-line">
            {shown.map((l, i) => (
              <li key={l.id} className="row-in px-4 py-3 transition-colors hover:bg-fill" style={{ "--i": Math.min(i, 14) } as React.CSSProperties}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
                  <span
                    key={l.status}
                    className={cx(
                      "grid size-9 shrink-0 place-content-center rounded-full",
                      l.status === "ok" && "stamp bg-ok/15 text-ok-ink",
                      l.status === "broken" && "stamp bg-bad/15 text-bad-ink",
                      l.status === "pending" && "border-2 border-dashed border-line-2",
                    )}
                    aria-hidden
                  >
                    {l.status === "ok" && <Check className="size-4" strokeWidth={3} />}
                    {l.status === "broken" && <TriangleAlert className="size-4" strokeWidth={2.5} />}
                  </span>
                  <a href={l.url} target="_blank" rel="noopener noreferrer" className="group min-w-0 flex-1 basis-60 rounded-lg" title="Abrir em nova aba">
                    <span className="flex items-center gap-1.5 text-sm font-semibold">
                      <span className="truncate">{l.title || host(l.url)}</span>
                      <ExternalLink className="size-3.5 shrink-0 text-ink-3 transition-colors group-hover:text-accent" aria-hidden />
                    </span>
                    <span className="block break-all font-mono text-xs text-ink-2 group-hover:text-accent-ink">{l.url}</span>
                  </a>
                  <div className="ml-auto flex shrink-0 items-center gap-2">
                    {l.status === "pending" ? (
                      <>
                        <button className="btn btn-ok h-11 sm:h-10" onClick={() => mark(l.id, "ok")}>
                          <Check className="size-4" strokeWidth={2.5} aria-hidden /> Funciona
                        </button>
                        <button className="btn btn-bad h-11 sm:h-10" onClick={() => mark(l.id, "broken")}>
                          <TriangleAlert className="size-4" aria-hidden /> Quebrado
                        </button>
                      </>
                    ) : (
                      <>
                        <span className={cx("mr-1 text-xs font-medium", l.status === "ok" ? "text-ok-ink" : "text-bad-ink")}>
                          {l.status === "ok" ? "Funciona" : "Quebrado"} <span className="font-normal text-ink-3">· {ago(l.checked_at)}</span>
                        </span>
                        <button className="btn h-11 px-3 sm:h-10" onClick={() => setNoteFor(noteFor === l.id ? null : l.id)}>
                          <MessageSquareText className="size-4" aria-hidden />
                          <span className="hidden sm:inline">{l.note ? "Editar obs." : "Observação"}</span>
                          <span className="sr-only sm:hidden">Observação</span>
                        </button>
                        <button className="btn h-11 px-3 sm:h-10" onClick={() => mark(l.id, "pending")}>
                          <Undo2 className="size-4" aria-hidden />
                          <span className="hidden sm:inline">Desfazer</span>
                          <span className="sr-only sm:hidden">Desfazer</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {l.note && noteFor !== l.id && <p className="ml-12 mt-2 rounded-lg bg-warn/12 px-2.5 py-1.5 text-[13px] text-warn-ink">Obs.: {l.note}</p>}

                {noteFor === l.id && l.status !== "pending" && (
                  <form
                    className="pop ml-12 mt-3 space-y-2"
                    onKeyDown={(e) => e.key === "Escape" && setNoteFor(null)}
                    onSubmit={(e) => {
                      e.preventDefault();
                      mark(l.id, l.status, String(new FormData(e.currentTarget).get("note") || "").trim());
                    }}
                  >
                    {l.status === "broken" && (
                      <div className="flex flex-wrap gap-1.5">
                        {REASONS.map((r) => (
                          <button key={r} type="button" className="btn h-9 rounded-full px-3 text-xs" onClick={() => mark(l.id, l.status, r)}>
                            {r}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="flex gap-2">
                      <input name="note" defaultValue={l.note ?? ""} maxLength={500} autoFocus className="field" placeholder={l.status === "broken" ? "O que aconteceu? (opcional)" : "Observação (opcional)"} aria-label="Observação" />
                      <button className="btn btn-primary h-[42px]">Salvar</button>
                      <button type="button" className="btn h-[42px]" onClick={() => setNoteFor(null)}>
                        Fechar
                      </button>
                    </div>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}

        {matching.length > shown.length && (
          <div className="border-t border-line p-3 text-center">
            <button className="btn" onClick={() => setLimit((n) => n + PAGE * 2)}>
              Mostrar mais ({matching.length - shown.length} restantes)
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
