"use client";

import { useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import { createPortal } from "react-dom";
import { Camera, Check, ClipboardPaste, Copy, ExternalLink, Folder, Inbox, LoaderCircle, MessageSquareText, PartyPopper, Search, TriangleAlert, Undo2, X } from "lucide-react";
import { markLink, openLink } from "@/lib/actions";
import type { LinkRow, Status } from "@/lib/data";
import { ago, host } from "@/lib/format";
import { Empty, Progress, copyText, cx } from "./ui";
import { play } from "@/lib/sound";
import { PassOne } from "./forms";

const FILTERS: { key: Status | "all"; label: string }[] = [
  { key: "pending", label: "Pendentes" },
  { key: "all", label: "Todos" },
  { key: "ok", label: "Funcionando" },
  { key: "broken", label: "Quebrados" },
];
const REASONS = ["Erro 404", "Página em branco", "Não carrega", "Conteúdo errado"];
const PAGE = 60;

type Patch = { id: string; status: Status; note?: string };

/** `team`: as pessoas da equipe de quem está vendo; com elas, cada link pendente pode ser repassado. */
export function LinksBoard({ links, team = [] }: { links: LinkRow[]; team?: { id: string; name: string }[] }) {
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
  const [query, setQuery] = useState("");
  // Prova de trabalho: links já copiados/abertos, aviso de erro e pedido de print.
  const [opened, setOpened] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState<string | null>(null);
  const [err, setErr] = useState<{ id: string; msg: string } | null>(null);
  const [proofFor, setProofFor] = useState<{ id: string; status: Status; url: string } | null>(null);

  /** Copiar ou abrir o link avisa o servidor: o tempo de verificação conta a partir daqui. */
  const open = (id: string) => {
    setOpened((o) => new Set(o).add(id));
    void openLink(id);
  };

  const view = (g: string, f: Status | "all") => {
    setGroup(g);
    setFilter(f);
    setKept(new Set());
    setNoteFor(null);
    setLimit(PAGE);
  };

  const mark = (id: string, status: Status, note?: string, proof?: string) => {
    setKept((k) => new Set(k).add(id));
    setErr(null);
    setNoteFor(null);
    start(async () => {
      apply({ id, status, note });
      const res = await markLink(id, status, note, proof);
      if (res?.needProof) {
        setProofFor({ id, status, url: links.find((l) => l.id === id)?.url ?? "" });
      } else if (res?.error) {
        setErr({ id, msg: res.error });
      } else {
        setProofFor(null);
        if (status !== "pending") play(status === "ok" ? "ok" : "bad");
        if (status !== "pending") window.dispatchEvent(new Event("pp-ping")); // busca na hora o aviso de meta, recorde ou medalha
        if (status === "pending") setOpened((o) => (o.delete(id) ? new Set(o) : o));
        if (status === "broken" && note === undefined) setNoteFor(id);
      }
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

  const needle = query.trim().toLowerCase();
  const inGroup = list.filter(
    (l) => (group === "all" || l.group_id === group) && (!needle || l.url.toLowerCase().includes(needle) || (l.title ?? "").toLowerCase().includes(needle) || (l.note ?? "").toLowerCase().includes(needle)),
  );
  const matching = inGroup.filter((l) => filter === "all" || l.status === filter || kept.has(l.id));
  // Os já marcados que ficaram na lista não ocupam vaga: a página sempre mostra os próximos pendentes.
  const stay = filter === "all" ? 0 : matching.filter((l) => l.status !== filter).length;
  const shown = matching.slice(0, limit + stay);
  const count = (k: Status | "all") => (k === "all" ? inGroup.length : inGroup.filter((l) => l.status === k).length);
  const totals = { total: list.length, ok: list.filter((l) => l.status === "ok").length, broken: list.filter((l) => l.status === "broken").length };

  if (!links.length) {
    return <Empty icon={<Inbox className="size-6" />} title="Nenhum link por aqui ainda" hint="Quando o administrador enviar seus links, eles aparecem aqui." />;
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] md:grid-cols-[250px_minmax(0,1fr)]">
      {/* Grupos */}
      <aside className="scroll-thin flex gap-2 overflow-x-auto border-b border-line bg-sunken p-3 md:block md:space-y-1.5 md:border-b-0 md:border-r">
        <p className="hidden px-2 pb-1 pt-1 text-[13px] font-semibold uppercase tracking-wide text-ink-3 md:block">Grupos</p>
        {[{ id: "all", name: "Todos os grupos", ...totals }, ...groups].map((g) => {
          const on = group === g.id;
          return (
            <button
              key={g.id}
              onClick={() => view(g.id, filter)}
              aria-pressed={on}
              className={cx(
                "press min-w-44 shrink-0 cursor-pointer rounded-2xl p-3 text-left md:w-full md:min-w-0",
                on ? "bg-accent text-on-accent" : "hover:bg-fill-2",
              )}
            >
              <span className="flex items-center gap-2 text-sm font-medium">
                <Folder className={cx("size-4 shrink-0", on ? "text-on-accent" : "text-accent")} aria-hidden />
                <span className="truncate">{g.name}</span>
                <span className={cx("ml-auto text-xs tabular-nums", on ? "text-on-accent/80" : "text-ink-2")}>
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
        <div className="flex flex-wrap items-center gap-2 p-3">
          <div className="seg" role="group" aria-label="Filtrar por situação">
            {FILTERS.map((f) => (
              <button key={f.key} aria-pressed={filter === f.key} onClick={() => view(group, f.key)}>
                {f.label} <span className="tabular-nums opacity-60">{count(f.key)}</span>
              </button>
            ))}
          </div>
          <div className="relative min-w-44 flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(PAGE);
              }}
              className="field !h-10 !pl-10"
              placeholder="Buscar nos meus links"
              aria-label="Buscar nos meus links"
            />
          </div>
        </div>

        {shown.length === 0 ? (
          filter === "pending" && !needle ? (
            <Empty icon={<PartyPopper className="size-6" />} title="Tudo verificado!" hint={group === "all" ? "Você não tem links pendentes." : "Não há links pendentes neste grupo."} />
          ) : (
            <Empty icon={<Inbox className="size-6" />} title={needle ? "Nenhum link com esse texto" : "Nada neste filtro"} />
          )
        ) : (
          <ul className="divide-y divide-line">
            {shown.map((l, i) => (
              <li key={l.id} className="row-in px-4 py-3.5" style={{ "--i": Math.min(i, 14) } as React.CSSProperties}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2.5">
                  <span
                    key={l.status}
                    className={cx(
                      "grid size-9 shrink-0 place-content-center rounded-full",
                      l.status === "ok" && "stamp bg-ok/15 text-ok-ink",
                      l.status === "broken" && "stamp bg-bad/15 text-bad-ink",
                      l.status === "pending" && "border-2 border-line-2",
                    )}
                    aria-hidden
                  >
                    {l.status === "ok" && <Check className="size-4" strokeWidth={3} />}
                    {l.status === "broken" && <TriangleAlert className="size-4" strokeWidth={2.5} />}
                  </span>
                  <a href={l.url} target="_blank" rel="noopener noreferrer" className="group min-w-0 flex-1 basis-60 rounded-lg" title="Abrir em nova aba" onClick={() => l.status === "pending" && open(l.id)}>
                    <span className="flex items-center gap-1.5 text-sm font-semibold">
                      <span className="truncate">{l.title || host(l.url)}</span>
                      <ExternalLink className="size-3.5 shrink-0 text-ink-3 transition-colors group-hover:text-accent" aria-hidden />
                    </span>
                    <span className="block break-all font-mono text-xs text-ink-2 group-hover:text-accent-ink">{l.url}</span>
                  </a>
                  <div className="ml-auto flex flex-wrap items-center justify-end gap-2 max-sm:w-full max-sm:[&>.btn]:min-w-0 max-sm:[&>.btn]:flex-1 max-sm:[&>.btn]:gap-1 max-sm:[&>.btn]:px-1 max-sm:[&>.btn]:text-[13px]">
                    {l.status === "pending" ? (
                      <>
                        {team.length > 0 && <PassOne id={l.id} people={team} />}
                        <button
                          className={cx("btn h-11 sm:h-10", opened.has(l.id) && "!bg-accent-soft text-accent-ink")}
                          title="Copiar o link para abrir no seu navegador"
                          onClick={async () => {
                            await copyText(l.url);
                            open(l.id);
                            setCopied(l.id);
                            setTimeout(() => setCopied((c) => (c === l.id ? null : c)), 1500);
                          }}
                        >
                          {copied === l.id ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
                          {copied === l.id ? "Copiado" : "Copiar"}
                        </button>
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

                {err?.id === l.id && (
                  <p role="alert" className="shake ml-12 mt-2 rounded-xl bg-bad/14 px-3 py-2 text-[13px] font-medium text-bad-ink">
                    {err.msg}
                  </p>
                )}
                {l.note && noteFor !== l.id && <p className="ml-12 mt-2 rounded-xl bg-warn/14 px-3 py-2 text-[13px] text-warn-ink">Obs.: {l.note}</p>}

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
                      <button className="btn btn-primary h-11">Salvar</button>
                      <button type="button" className="btn h-11" onClick={() => setNoteFor(null)}>
                        Fechar
                      </button>
                    </div>
                  </form>
                )}
              </li>
            ))}
          </ul>
        )}

        {proofFor && (
          <ProofDialog
            url={proofFor.url}
            status={proofFor.status}
            fail={err?.id === proofFor.id ? err.msg : null}
            onClose={() => setProofFor(null)}
            onSend={(image) => mark(proofFor.id, proofFor.status, undefined, image)}
          />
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

/* ───────────── Print como prova ───────────── */

/** Reduz a imagem para caber no envio: no máximo 1600 px de largura, JPEG. */
async function shrink(file: Blob): Promise<string> {
  const src = await new Promise<string>((ok, fail) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = () => fail(r.error);
    r.readAsDataURL(file);
  });
  const img = await new Promise<HTMLImageElement>((ok, fail) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => fail(new Error("imagem inválida"));
    i.src = src;
  });
  const scale = Math.min(1, 1600 / img.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.75, 0.55, 0.4]) {
    const out = canvas.toDataURL("image/jpeg", quality);
    if (out.length < 1_400_000) return out;
  }
  throw new Error("imagem grande demais");
}

function ProofDialog({ url, status, fail, onClose, onSend }: { url: string; status: Status; fail: string | null; onClose: () => void; onSend: (image: string) => void }) {
  const [image, setImage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);

  const take = async (blob: Blob | null | undefined) => {
    if (!blob) return;
    setError(null);
    try {
      setImage(await shrink(blob));
    } catch {
      setError("Não consegui ler essa imagem. Tente outro print.");
    }
  };

  // Ctrl+V em qualquer lugar da tela cola o print.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith("image/"));
      if (item) {
        e.preventDefault();
        void take(item.getAsFile());
      }
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("paste", onPaste);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("paste", onPaste);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  // Vai direto para o <body>: dentro do cartão, a animação de entrada prenderia o diálogo ali.
  return createPortal(
    <div className="fade fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-black/55 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal aria-label="Enviar print de prova" className="card-pop sheet w-full max-w-lg rounded-t-[28px] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:rounded-[28px]">
        <div className="flex items-start gap-3">
          <span className="grid size-11 shrink-0 place-content-center rounded-[13px] bg-accent text-on-accent">
            <Camera className="size-5" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold">Este link pede um print</h2>
            <p className="mt-0.5 text-[13px] text-ink-2">
              Tire um print da página aberta no seu navegador mostrando que {status === "ok" ? "ela funciona" : "ela está quebrada"}, e cole aqui.
            </p>
          </div>
          <button onClick={onClose} aria-label="Fechar" className="press grid size-9 shrink-0 cursor-pointer place-content-center rounded-full bg-fill-2 text-ink-2 hover:text-ink">
            <X className="size-5" aria-hidden />
          </button>
        </div>
        <p className="mt-4 break-all rounded-xl bg-fill px-3 py-2 font-mono text-xs text-ink-2">{url}</p>

        <button
          type="button"
          onClick={() => file.current?.click()}
          className="mt-4 grid min-h-44 w-full cursor-pointer place-content-center gap-2 overflow-hidden rounded-2xl border-2 border-dashed border-line-2 bg-fill p-3 text-center text-sm text-ink-2 transition-colors hover:border-accent"
        >
          {image ? (
            // eslint-disable-next-line @next/next/no-img-element -- prévia local de um data URL
            <img src={image} alt="Prévia do print" className="max-h-64 rounded-lg" />
          ) : (
            <>
              <ClipboardPaste className="mx-auto size-7 text-accent" aria-hidden />
              <span>
                Aperte <kbd className="rounded border border-line bg-fill px-1.5 py-0.5 text-xs font-medium">Ctrl</kbd> + <kbd className="rounded border border-line bg-fill px-1.5 py-0.5 text-xs font-medium">V</kbd> para colar o print
              </span>
              <span className="text-xs text-ink-3">ou clique para escolher um arquivo de imagem</span>
            </>
          )}
        </button>
        <input ref={file} type="file" accept="image/*" hidden onChange={(e) => void take(e.target.files?.[0])} />
        {(error || fail) && <p className="mt-2 text-[13px] font-medium text-bad-ink">{error || fail}</p>}

        <div className="mt-5 flex gap-2">
          <button
            className="btn btn-primary h-12 flex-1"
            disabled={!image || (busy && !fail)}
            onClick={() => {
              setBusy(true);
              onSend(image!);
            }}
          >
            {busy && !fail ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Check className="size-4" aria-hidden />}
            Enviar print e marcar
          </button>
          <button className="btn h-12" onClick={onClose}>
            Cancelar
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
