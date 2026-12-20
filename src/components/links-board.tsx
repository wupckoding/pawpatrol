"use client";

import { useMemo, useOptimistic, useState, useTransition } from "react";
import { Check, ExternalLink, Folder, Inbox, PartyPopper, StickyNote, TriangleAlert, Undo2 } from "lucide-react";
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

export function LinksBoard({ links }: { links: LinkRow[] }) {
  const [list, apply] = useOptimistic(links, (state, p: { id: string; status: Status; note?: string }) =>
    state.map((l) =>
      l.id === p.id
        ? { ...l, status: p.status, note: p.status === "pending" ? null : (p.note ?? l.note), checked_at: p.status === "pending" ? null : new Date() }
        : l,
    ),
  );
  const [, start] = useTransition();
  const [group, setGroup] = useState<string>("all");
  const [filter, setFilter] = useState<Status | "all">("pending");
  const [noteFor, setNoteFor] = useState<string | null>(null);

  const mark = (id: string, status: Status, note?: string) =>
    start(async () => {
      apply({ id, status, note });
      await markLink(id, status, note);
    });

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
  const shown = inGroup.filter((l) => filter === "all" || l.status === filter);
  const count = (k: Status | "all") => (k === "all" ? inGroup.length : inGroup.filter((l) => l.status === k).length);
  const totals = { total: list.length, ok: list.filter((l) => l.status === "ok").length, broken: list.filter((l) => l.status === "broken").length };

  if (!links.length) {
    return <Empty icon={<Inbox className="size-6" />} title="Nenhum link por aqui ainda" hint="Quando o administrador enviar seus links, eles aparecem nesta janela." />;
  }

  return (
    <div className="grid md:grid-cols-[230px_1fr]">
      {/* Barra lateral: grupos */}
      <aside className="scroll-thin flex gap-1 overflow-x-auto border-b border-line bg-black/15 p-2 md:block md:space-y-0.5 md:border-b-0 md:border-r md:p-2.5">
        <p className="hidden px-2 pb-1.5 pt-1 text-[11px] font-semibold uppercase tracking-wider text-ink-3 md:block">Grupos</p>
        {[{ id: "all", name: "Todos os grupos", ...totals }, ...groups].map((g) => (
          <button
            key={g.id}
            onClick={() => setGroup(g.id)}
            aria-pressed={group === g.id}
            className={cx(
              "min-w-40 shrink-0 cursor-pointer rounded-lg px-2.5 py-2 text-left transition-colors md:w-full md:min-w-0",
              group === g.id ? "bg-accent/85 text-white" : "hover:bg-fill",
            )}
          >
            <span className="flex items-center gap-2 text-[13px] font-medium">
              <Folder className="size-4 shrink-0" aria-hidden />
              <span className="truncate">{g.name}</span>
              <span className={cx("ml-auto text-xs tabular-nums", group === g.id ? "text-white/80" : "text-ink-3")}>
                {g.ok + g.broken}/{g.total}
              </span>
            </span>
            <span className="mt-2 block">
              <Progress ok={g.ok} broken={g.broken} total={g.total} />
            </span>
          </button>
        ))}
      </aside>

      <div className="min-w-0">
        {/* Filtros */}
        <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-3 py-2.5" role="tablist" aria-label="Filtrar por situação">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={cx(
                "h-8 cursor-pointer rounded-lg px-3 text-[13px] font-medium transition-colors",
                filter === f.key ? "bg-fill-2 text-ink" : "text-ink-2 hover:bg-fill",
              )}
            >
              {f.label} <span className="ml-1 tabular-nums text-ink-3">{count(f.key)}</span>
            </button>
          ))}
        </div>

        {shown.length === 0 ? (
          filter === "pending" ? (
            <Empty icon={<PartyPopper className="size-6 text-warn" />} title="Tudo verificado!" hint="Não há links pendentes neste grupo." />
          ) : (
            <Empty icon={<Inbox className="size-6" />} title="Nada neste filtro" />
          )
        ) : (
          <ul className="divide-y divide-line">
            {shown.map((l, i) => (
              <li key={l.id} className="row-in px-3 py-2.5 transition-colors hover:bg-fill sm:px-4" style={{ "--i": Math.min(i, 16) } as React.CSSProperties}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <span
                    key={l.status}
                    className={cx(
                      "grid size-8 shrink-0 place-content-center rounded-full",
                      l.status !== "pending" && "stamp",
                      l.status === "ok" && "bg-ok/20 text-ok",
                      l.status === "broken" && "bg-bad/20 text-bad",
                      l.status === "pending" && "border border-dashed border-white/30 text-ink-3",
                    )}
                    aria-hidden
                  >
                    {l.status === "ok" && <Check className="size-4" strokeWidth={3} />}
                    {l.status === "broken" && <TriangleAlert className="size-4" strokeWidth={2.5} />}
                  </span>
                  <a
                    href={l.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group min-w-0 flex-1 basis-56 rounded-md"
                    title="Abrir em nova aba"
                  >
                    <span className="flex items-center gap-1.5 text-sm font-medium">
                      <span className="truncate">{l.title || host(l.url)}</span>
                      <ExternalLink className="size-3.5 shrink-0 text-ink-3 transition-colors group-hover:text-accent" aria-hidden />
                    </span>
                    <span className="block truncate font-mono text-xs text-ink-2 group-hover:text-[#6cb6ff]">{l.url}</span>
                  </a>
                  <div className="ml-auto flex shrink-0 items-center gap-1.5">
                    {l.status === "pending" ? (
                      <>
                        <button className="btn h-9 border-ok/30 bg-ok/15 text-[#5be37d] hover:bg-ok/25" onClick={() => mark(l.id, "ok")}>
                          <Check className="size-4" strokeWidth={2.5} aria-hidden /> Funciona
                        </button>
                        <button className="btn h-9 border-bad/30 bg-bad/15 text-[#ff6961] hover:bg-bad/25" onClick={() => mark(l.id, "broken")}>
                          <TriangleAlert className="size-4" aria-hidden /> Quebrado
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="mr-1 hidden text-xs text-ink-3 sm:inline">{l.status === "ok" ? "Funciona" : "Quebrado"} · {ago(l.checked_at)}</span>
                        <button
                          className={cx("btn h-9 px-2.5", l.note && "text-warn")}
                          onClick={() => setNoteFor(noteFor === l.id ? null : l.id)}
                          aria-label="Observação"
                          title="Observação"
                        >
                          <StickyNote className="size-4" aria-hidden />
                        </button>
                        <button className="btn h-9 px-2.5" onClick={() => mark(l.id, "pending")} aria-label="Desfazer" title="Desfazer">
                          <Undo2 className="size-4" aria-hidden />
                        </button>
                      </>
                    )}
                  </div>
                </div>
                {l.note && noteFor !== l.id && <p className="ml-11 mt-1.5 text-xs text-warn/90">Obs.: {l.note}</p>}
                {noteFor === l.id && l.status !== "pending" && (
                  <form
                    className="ml-11 mt-2 flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const note = String(new FormData(e.currentTarget).get("note") || "").trim();
                      if (note) mark(l.id, l.status, note);
                      setNoteFor(null);
                    }}
                  >
                    <input name="note" defaultValue={l.note ?? ""} maxLength={500} autoFocus className="field !h-9" placeholder="O que aconteceu? (ex.: erro 404, página em branco)" aria-label="Observação" />
                    <button className="btn btn-primary h-9">Salvar</button>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
