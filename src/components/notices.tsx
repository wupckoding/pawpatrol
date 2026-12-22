"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { CircleCheck, ImagePlus, Info, LoaderCircle, Megaphone, Mic, Pencil, Pin, PinOff, Send, Square, Trash2, TriangleAlert, Upload, X } from "lucide-react";
import { deleteNotice, saveNotice, unpinNotice, type FormState } from "@/lib/actions";
import type { Notice, Tone } from "@/lib/data";
import { since } from "@/lib/format";
import { blobToDataUrl, record, shrinkImage, type Recording } from "@/lib/media";
import { play } from "@/lib/sound";
import { ConfirmButton } from "./dialog";
import { Feedback } from "./forms";
import { Avatar, Empty, cx } from "./ui";

const TONE = {
  info: { label: "Informação", box: "bg-accent-soft text-accent-ink", bar: "bg-accent", Icon: Info },
  warn: { label: "Atenção", box: "bg-warn/15 text-warn-ink", bar: "bg-warn", Icon: TriangleAlert },
  bad: { label: "Urgente", box: "bg-bad/15 text-bad-ink", bar: "bg-bad", Icon: Megaphone },
  ok: { label: "Boa notícia", box: "bg-ok/15 text-ok-ink", bar: "bg-ok", Icon: CircleCheck },
} as const;

const media = (n: Notice, kind: "image" | "audio") => `/api/notice/${n.id}/${kind}?v=${n.v}`;

/** Avisos fixados no topo do painel, para todo mundo. O admin pode tirar do topo. */
export function NoticeBanners({ notices, canRemove }: { notices: Notice[]; canRemove: boolean }) {
  const [, start] = useTransition();
  if (notices.length === 0) return null;
  return (
    <ul className="mb-5 space-y-2" aria-label="Avisos fixados">
      {notices.map((n) => {
        const { box, Icon } = TONE[n.tone];
        const extra = [n.has_image && "foto", n.has_audio && "áudio"].filter(Boolean).join(" e ");
        return (
          <li key={n.id} className={cx("rise flex items-start gap-3 rounded-2xl px-4 py-3", box)}>
            <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
            <Link href="/avisos" className="min-w-0 flex-1">
              <p className="line-clamp-3 whitespace-pre-wrap break-words text-[15px] font-medium leading-snug">{n.body || `Aviso com ${extra}`}</p>
              <p className="mt-0.5 text-xs opacity-75">
                {n.author ?? "Administração"} · {since(n.s)}
                {extra && n.body ? ` · tem ${extra}: toque para abrir` : ""}
              </p>
            </Link>
            {canRemove && (
              <button
                onClick={() => start(() => unpinNotice(n.id))}
                aria-label="Tirar do topo (continua na aba Avisos)"
                title="Tirar do topo (continua na aba Avisos)"
                className="press -my-1 -mr-1.5 grid size-9 shrink-0 cursor-pointer place-content-center rounded-full hover:bg-black/10"
              >
                <PinOff className="size-4" aria-hidden />
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** undefined = não mexeu · null = removeu · string = data URL novo */
type Change = string | null | undefined;

/** Escreve um aviso novo ou edita um que já existe: texto, tipo, foto, áudio e se fica fixado no topo. */
function NoticeEditor({ initial, onDone }: { initial?: Notice; onDone?: () => void }) {
  const [body, setBody] = useState(initial?.body ?? "");
  const [tone, setTone] = useState<Tone>(initial?.tone ?? "info");
  const [pin, setPin] = useState(initial ? -2 : 0);
  const [image, setImage] = useState<Change>(undefined);
  const [audio, setAudio] = useState<Change>(undefined);
  const [notify, setNotify] = useState(false);
  const [seconds, setSeconds] = useState<number | null>(null);
  const [state, setState] = useState<FormState>(null);
  const [pending, start] = useTransition();
  const rec = useRef<Recording | null>(null);
  const photo = useRef<HTMLInputElement>(null);
  const sound = useRef<HTMLInputElement>(null);

  // Saiu da tela gravando: solta o microfone.
  useEffect(() => () => rec.current?.stop(true), []);

  const imageSrc = image === undefined ? (initial?.has_image ? media(initial, "image") : null) : image;
  const audioSrc = audio === undefined ? (initial?.has_audio ? media(initial, "audio") : null) : audio;

  const pickPhoto = async (f: File | undefined) => {
    if (!f) return;
    try {
      setImage(await shrinkImage(f));
      setState(null);
    } catch {
      setState({ error: "Não consegui ler essa imagem." });
    }
  };

  const pickAudio = async (f: File | undefined) => {
    if (!f) return;
    if (!/^audio\/(webm|ogg|mp4|mpeg)/.test(f.type)) return setState({ error: "Use um áudio MP3, M4A, OGG ou WebM, ou grave pelo microfone." });
    if (f.size > 1_500_000) return setState({ error: "Áudio grande demais (até 1,5 MB, uns 2 minutos). Grave pelo microfone." });
    const b64 = (await blobToDataUrl(f)).split(",")[1] ?? "";
    setAudio(`data:${f.type.split(";")[0]};base64,${b64}`);
    setState(null);
  };

  const startRec = async () => {
    setState(null);
    try {
      rec.current = await record(setSeconds, (url) => {
        rec.current = null;
        setSeconds(null);
        if (url) setAudio(url);
      });
    } catch {
      setState({ error: "Não consegui usar o microfone. Libere o microfone para este site no navegador." });
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    start(async () => {
      const res = await saveNotice({ id: initial?.id, body, tone, pin, image, audio, notify }).catch(() => ({ error: "Não foi possível salvar. Tente de novo." }) as FormState);
      setState(res);
      if (!res?.ok) return;
      play("send");
      if (!initial) {
        setBody("");
        setTone("info");
        setPin(0);
        setImage(undefined);
        setAudio(undefined);
      }
      onDone?.();
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={2000}
        rows={4}
        aria-label="Texto do aviso"
        placeholder="Escreva o aviso para todo mundo…"
        className="field !h-auto min-h-28 resize-y !py-3 [field-sizing:content]"
      />

      {imageSrc && (
        <div className="relative min-h-12 w-fit min-w-24 overflow-hidden rounded-2xl border border-line bg-fill-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={imageSrc} alt="Foto do aviso" className="max-h-64 w-auto max-w-full" />
          <button type="button" onClick={() => setImage(null)} aria-label="Tirar a foto" title="Tirar a foto" className="press absolute right-2 top-2 grid size-8 cursor-pointer place-content-center rounded-full bg-black/60 text-white">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}

      {audioSrc && seconds === null && (
        <div className="flex items-center gap-2">
          <audio controls preload="metadata" src={audioSrc} className="h-11 min-w-0 flex-1" />
          <button type="button" onClick={() => setAudio(null)} aria-label="Tirar o áudio" title="Tirar o áudio" className="press grid size-10 shrink-0 cursor-pointer place-content-center rounded-full text-bad hover:bg-bad/12">
            <Trash2 className="size-[18px]" aria-hidden />
          </button>
        </div>
      )}

      {seconds !== null ? (
        <div className="flex items-center gap-2">
          <p className="flex h-11 flex-1 items-center gap-2.5 rounded-full bg-bad/10 px-4 text-[15px] font-medium tabular-nums text-bad-ink" role="status">
            <span className="live-dot !bg-bad" aria-hidden />
            Gravando {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, "0")}
            <span className="ml-auto text-xs font-normal text-ink-3">máx. 2 min</span>
          </p>
          <button type="button" onClick={() => rec.current?.stop(true)} className="btn !h-11">
            Cancelar
          </button>
          <button type="button" onClick={() => rec.current?.stop()} className="btn btn-primary !h-11">
            <Square className="size-3.5 fill-current" aria-hidden /> Parar
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <input ref={photo} type="file" accept="image/*" className="hidden" onChange={(e) => (void pickPhoto(e.target.files?.[0]), (e.target.value = ""))} />
          <input ref={sound} type="file" accept="audio/mpeg,audio/mp4,audio/ogg,audio/webm,.mp3,.m4a,.ogg,.webm" className="hidden" onChange={(e) => (void pickAudio(e.target.files?.[0]), (e.target.value = ""))} />
          <button type="button" onClick={() => photo.current?.click()} className="btn !h-10 text-[14px]">
            <ImagePlus className="size-4" aria-hidden /> {imageSrc ? "Trocar foto" : "Foto"}
          </button>
          <button type="button" onClick={startRec} className="btn !h-10 text-[14px]">
            <Mic className="size-4" aria-hidden /> {audioSrc ? "Gravar de novo" : "Gravar áudio"}
          </button>
          <button type="button" onClick={() => sound.current?.click()} className="btn !h-10 text-[14px]">
            <Upload className="size-4" aria-hidden /> Arquivo de áudio
          </button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <span className="label">Tipo</span>
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tipo do aviso">
            {(Object.keys(TONE) as Tone[]).map((k) => (
              <button key={k} type="button" aria-pressed={tone === k} onClick={() => setTone(k)} className={cx("press h-9 cursor-pointer rounded-full px-3.5 text-[14px] font-medium", TONE[k].box, tone === k ? "ring-2 ring-current" : "opacity-60")}>
                {TONE[k].label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label htmlFor={`pin-${initial?.id ?? "new"}`} className="label">
            Fixar no topo do painel
          </label>
          <select id={`pin-${initial?.id ?? "new"}`} className="field" value={pin} onChange={(e) => setPin(Number(e.target.value))}>
            {initial && <option value={-2}>Manter como está ({initial.pinned ? "fixado" : "não fixado"})</option>}
            <option value={0}>Fixar até eu tirar</option>
            <option value={1}>Fixar por 1 hora</option>
            <option value={8}>Fixar por 8 horas</option>
            <option value={24}>Fixar por 1 dia</option>
            <option value={168}>Fixar por 1 semana</option>
            <option value={-1}>Não fixar (só na aba Avisos)</option>
          </select>
        </div>
      </div>

      {initial && (
        <label className="flex cursor-pointer items-center gap-3 text-[15px]">
          Avisar todo mundo de novo, com som
          <input type="checkbox" className="switch ml-auto" checked={notify} onChange={(e) => setNotify(e.target.checked)} />
        </label>
      )}

      <Feedback state={state} />
      <div className="flex gap-2">
        {initial && (
          <button type="button" onClick={onDone} className="btn flex-1">
            Cancelar
          </button>
        )}
        <button disabled={pending || seconds !== null} className="btn btn-primary flex-1">
          {pending ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
          {initial ? "Salvar alterações" : "Enviar para todos"}
        </button>
      </div>
    </form>
  );
}

/** Aba Avisos: o admin publica e edita; todo mundo lê, vê a foto e ouve o áudio. */
export function NoticeBoard({ notices, isAdmin }: { notices: Notice[]; isAdmin: boolean }) {
  const [editing, setEditing] = useState<number | null>(null);
  const [, start] = useTransition();

  return (
    <div className={cx("grid grid-cols-[minmax(0,1fr)] items-start gap-4 sm:gap-5", isAdmin ? "lg:grid-cols-[minmax(0,440px)_minmax(0,1fr)]" : "max-w-3xl")}>
      {isAdmin && (
        <section className="card rise rounded-[22px] p-5">
          <h2 className="text-[17px] font-semibold tracking-tight">Novo aviso</h2>
          <p className="mb-4 text-[13px] text-ink-2">Vai para todos os usuários, com notificação e som. Dá para editar depois.</p>
          <NoticeEditor />
        </section>
      )}

      {notices.length === 0 ? (
        <div className="card rise rounded-[22px]">
          <Empty icon={<Megaphone className="size-6" />} title="Nenhum aviso ainda" hint={isAdmin ? "Escreva o primeiro no formulário Novo aviso." : "Quando a administração publicar um aviso, ele aparece aqui."} />
        </div>
      ) : (
        <ul className="space-y-4 sm:space-y-5">
          {notices.map((n, i) => {
            const { label, box, bar, Icon } = TONE[n.tone];
            return (
              <li key={n.id} className="card rise relative overflow-hidden rounded-[22px]" style={{ "--i": Math.min(i + 1, 10) } as React.CSSProperties}>
                <span className={cx("absolute inset-y-0 left-0 w-1.5", bar)} aria-hidden />
                <div className="p-5 pl-6">
                  {editing === n.id ? (
                    <NoticeEditor key={n.v} initial={n} onDone={() => setEditing(null)} />
                  ) : (
                    <>
                      <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
                        <Avatar name={n.author ?? "Administração"} color={n.author_color ?? "#8e8e93"} src={n.author_avatar} size={38} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[15px] font-semibold leading-tight">{n.author ?? "Administração"}</p>
                          <p className="text-[13px] text-ink-3">
                            {since(n.s)}
                            {n.edited && " · editado"}
                          </p>
                        </div>
                        {n.pinned && (
                          <span className="chip bg-fill-2 text-ink-2">
                            <Pin className="size-3" aria-hidden /> No topo
                          </span>
                        )}
                        <span className={cx("chip", box)}>
                          <Icon className="size-3" aria-hidden /> {label}
                        </span>
                      </header>

                      {n.body && <p className="mt-4 whitespace-pre-wrap break-words text-[16px] leading-relaxed">{n.body}</p>}
                      {n.has_image && (
                        <a href={media(n, "image")} target="_blank" rel="noreferrer" className="mt-4 block w-fit overflow-hidden rounded-2xl border border-line">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={media(n, "image")} alt="Foto do aviso" className="max-h-[480px] w-auto max-w-full" />
                        </a>
                      )}
                      {n.has_audio && <audio controls preload="metadata" src={media(n, "audio")} className="mt-4 h-11 w-full max-w-md" />}

                      {isAdmin && (
                        <footer className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                          <button onClick={() => setEditing(n.id)} className="btn !h-10 text-[14px]">
                            <Pencil className="size-4" aria-hidden /> Editar
                          </button>
                          {n.pinned && (
                            <button onClick={() => start(() => unpinNotice(n.id))} className="btn !h-10 text-[14px]">
                              <PinOff className="size-4" aria-hidden /> Tirar do topo
                            </button>
                          )}
                          <ConfirmButton
                            className="btn btn-danger ml-auto !h-10 text-[14px]"
                            title="Excluir este aviso?"
                            message="Ele some da aba Avisos e do topo do painel de todo mundo. Não dá para desfazer."
                            confirmLabel="Excluir"
                            danger
                            onConfirm={() => start(() => deleteNotice(n.id))}
                          >
                            <Trash2 className="size-4" aria-hidden /> Excluir
                          </ConfirmButton>
                        </footer>
                      )}
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
