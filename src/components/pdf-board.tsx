"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { Check, Download, FileText, LoaderCircle, Pencil, Search, Trash2, Upload, X } from "lucide-react";
import { deletePdf, renamePdf } from "@/lib/actions";
import type { Pdf } from "@/lib/data";
import { fileSize, since } from "@/lib/format";
import { play } from "@/lib/sound";
import { ConfirmButton } from "./dialog";
import { Empty, cx } from "./ui";

const MAX = 30 * 1024 * 1024;

type Job = { name: string; state: "sending" | "ok" | "error"; note?: string };

/** Área do admin para subir PDFs: clique ou arraste; vários de uma vez. */
function Uploader() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [over, setOver] = useState(false);
  const busy = jobs.some((j) => j.state === "sending");

  const send = async (files: File[]) => {
    if (files.length === 0 || busy) return;
    setJobs(files.map((f) => ({ name: f.name, state: "sending" })));
    const mark = (i: number, job: Partial<Job>) => setJobs((all) => all.map((j, k) => (k === i ? { ...j, ...job } : j)));
    let sent = 0;
    // Um por vez: arquivos grandes não disputam a conexão.
    for (const [i, f] of files.entries()) {
      if (f.size > MAX) {
        mark(i, { state: "error", note: "Grande demais (até 30 MB)." });
        continue;
      }
      const body = new FormData();
      body.set("file", f);
      try {
        const res = await fetch("/api/pdfs", { method: "POST", body });
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        if (res.ok) {
          sent++;
          mark(i, { state: "ok" });
        } else {
          mark(i, { state: "error", note: data?.error ?? "Não foi possível enviar." });
        }
      } catch {
        mark(i, { state: "error", note: "Sem conexão. Tente de novo." });
      }
    }
    if (sent) {
      play("send");
      router.refresh();
    }
  };

  return (
    <section className="card rise rounded-[22px] p-5">
      <h2 className="text-[17px] font-semibold tracking-tight">Subir PDFs</h2>
      <p className="mb-4 text-[13px] text-ink-2">Todo mundo do painel consegue abrir e baixar, e recebe um aviso de cada PDF novo. Até 30 MB por arquivo.</p>
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        multiple
        className="hidden"
        onChange={(e) => {
          void send([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void send([...e.dataTransfer.files]);
        }}
        className={cx(
          "press flex w-full cursor-pointer flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-colors disabled:cursor-wait",
          over ? "border-accent bg-accent-soft" : "border-line hover:bg-fill",
        )}
      >
        <span className="grid size-12 place-content-center rounded-2xl bg-accent-soft text-accent">
          {busy ? <LoaderCircle className="size-6 animate-spin" aria-hidden /> : <Upload className="size-6" aria-hidden />}
        </span>
        <span className="text-[16px] font-semibold">{busy ? "Enviando…" : "Escolher PDFs"}</span>
        <span className="text-[13px] text-ink-3">ou arraste os arquivos para cá</span>
      </button>

      {jobs.length > 0 && (
        <ul className="mt-4 space-y-1.5" aria-live="polite">
          {jobs.map((j, i) => (
            <li key={i} className="flex items-center gap-2.5 text-[14px]">
              {j.state === "sending" ? (
                <LoaderCircle className="size-4 shrink-0 animate-spin text-ink-3" aria-hidden />
              ) : j.state === "ok" ? (
                <Check className="size-4 shrink-0 text-ok" aria-hidden />
              ) : (
                <X className="size-4 shrink-0 text-bad" aria-hidden />
              )}
              <span className="min-w-0 flex-1 truncate">{j.name}</span>
              <span className={cx("shrink-0 text-[13px]", j.state === "error" ? "text-bad-ink" : "text-ink-3")}>
                {j.state === "sending" ? "enviando" : j.state === "ok" ? "enviado" : j.note}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function Row({ pdf, isAdmin }: { pdf: Pdf; isAdmin: boolean }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(pdf.title);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const href = `/api/pdfs/${pdf.id}`;

  const save = () =>
    start(async () => {
      const res = await renamePdf(pdf.id, title);
      if (res?.error) return setError(res.error);
      setError(null);
      setEditing(false);
    });

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-5 py-3.5">
      <span className="grid size-11 shrink-0 place-content-center rounded-[12px] bg-bad/12 text-bad">
        <FileText className="size-[22px]" aria-hidden />
      </span>
      {editing ? (
        <form
          className="flex min-w-0 flex-1 basis-56 items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required autoFocus aria-label="Nome do PDF" className="field !h-10 min-w-0 flex-1" />
          <button disabled={pending} className="btn btn-primary !h-10 text-[14px]">
            Salvar
          </button>
          <button
            type="button"
            onClick={() => {
              setEditing(false);
              setTitle(pdf.title);
              setError(null);
            }}
            className="btn !h-10 text-[14px]"
          >
            Cancelar
          </button>
        </form>
      ) : (
        <a href={href} target="_blank" rel="noreferrer" className="min-w-0 flex-1 basis-56">
          <span className="block truncate text-[16px] font-semibold tracking-tight hover:underline">{pdf.title}</span>
          <span className="block truncate text-[13px] text-ink-3">
            {fileSize(pdf.size)} · {pdf.author ?? "Administração"} · {since(pdf.s)}
          </span>
        </a>
      )}
      {!editing && (
        <div className="flex items-center gap-1.5">
          <a href={href} target="_blank" rel="noreferrer" className="btn btn-primary !h-10 text-[14px]">
            Abrir
          </a>
          <a href={`${href}?baixar=1`} aria-label={`Baixar ${pdf.title}`} title="Baixar" className="btn !h-10 !px-3">
            <Download className="size-4" aria-hidden />
          </a>
          {isAdmin && (
            <>
              <button onClick={() => setEditing(true)} aria-label={`Renomear ${pdf.title}`} title="Renomear" className="btn !h-10 !px-3">
                <Pencil className="size-4" aria-hidden />
              </button>
              <ConfirmButton
                className="btn btn-danger !h-10 !px-3"
                aria-label={`Excluir ${pdf.title}`}
                title="Excluir este PDF?"
                message={`“${pdf.title}” some do painel de todo mundo. Não dá para desfazer.`}
                confirmLabel="Excluir"
                danger
                onConfirm={() => start(() => deletePdf(pdf.id))}
              >
                <Trash2 className="size-4" aria-hidden />
              </ConfirmButton>
            </>
          )}
        </div>
      )}
      {error && <p className="w-full text-[13px] text-bad-ink">{error}</p>}
    </li>
  );
}

/** Aba PDFs: o admin sobe, renomeia e exclui; todo mundo procura, abre e baixa. */
export function PdfBoard({ pdfs, isAdmin }: { pdfs: Pdf[]; isAdmin: boolean }) {
  const [filter, setFilter] = useState("");
  const text = filter.trim().toLowerCase();
  const shown = text ? pdfs.filter((p) => `${p.title} ${p.filename}`.toLowerCase().includes(text)) : pdfs;

  return (
    <div className="mx-auto max-w-3xl space-y-4 sm:space-y-5">
      {isAdmin && <Uploader />}
      <section className="card rise overflow-hidden rounded-[22px]" style={{ "--i": 1 } as React.CSSProperties}>
        <header className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-4">
          <h2 className="text-[17px] font-semibold tracking-tight">
            {pdfs.length} PDF{pdfs.length === 1 ? "" : "s"}
          </h2>
          {pdfs.length > 5 && (
            <label className="relative ml-auto block w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
              <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Buscar PDF" aria-label="Buscar PDF" className="field !h-10 !pl-9" />
            </label>
          )}
        </header>
        {pdfs.length === 0 ? (
          <Empty icon={<FileText className="size-6" />} title="Nenhum PDF ainda" hint={isAdmin ? "Suba o primeiro PDF acima." : "Quando a administração subir um PDF, ele aparece aqui."} />
        ) : shown.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-ink-3">Nenhum PDF com esse nome.</p>
        ) : (
          <ul className="divide-y divide-line">
            {shown.map((p) => (
              <Row key={p.id} pdf={p} isAdmin={isAdmin} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
