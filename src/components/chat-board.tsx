"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, CheckCheck, ImagePlus, LoaderCircle, MessageCircle, Mic, Search, SendHorizontal, Square, Trash2 } from "lucide-react";
import { sendMessage } from "@/lib/actions";
import type { ChatMsg, ChatPeer } from "@/lib/data";
import { since } from "@/lib/format";
import { play } from "@/lib/sound";
import { Avatar, cx } from "./ui";

const MAX_AUDIO = 120; // segundos

const preview = (p: ChatPeer) =>
  p.last_kind === null ? `@${p.username}` : (p.last_mine ? "Você: " : "") + (p.last_kind === "image" ? "📷 Foto" : p.last_kind === "audio" ? "🎤 Áudio" : (p.last_body ?? ""));

const clock = (at: number) => new Date(at).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const day = (at: number) => new Date(at).toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" });

function readAsDataUrl(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

/** Reduz a foto para no máximo 1280 px e devolve um JPEG em data URL. */
async function shrink(file: File) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return canvas.toDataURL("image/jpeg", 0.82);
}

type Recorder = { rec: MediaRecorder; cancel: boolean; tick: ReturnType<typeof setInterval> };

/** Conversas: lista de pessoas de um lado, mensagens do outro. Atualiza sozinho a cada 3 segundos. */
export function ChatBoard({ initialPeers, initialPeer }: { initialPeers: ChatPeer[]; initialPeer: string | null }) {
  const [peers, setPeers] = useState(initialPeers);
  const [peer, setPeer] = useState(initialPeer);
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [seen, setSeen] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [filter, setFilter] = useState("");
  const [recording, setRecording] = useState<number | null>(null);
  const reload = useRef<(() => Promise<void>) | null>(null);
  const recorder = useRef<Recorder | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    let stop = false;
    let after = 0;
    let first = true;
    let running = false;
    const load = async () => {
      if (running) return;
      running = true;
      try {
        const res = await fetch(`/api/chat${peer ? `?with=${peer}&after=${after}` : ""}`, { cache: "no-store" });
        if (res.status === 401) return window.location.reload();
        if (!res.ok || stop) return;
        const data = (await res.json()) as { peers: ChatPeer[]; messages?: ChatMsg[]; seen?: number };
        setPeers(data.peers);
        if (!data.messages) return;
        const fresh = data.messages;
        if (fresh.length) {
          after = fresh[fresh.length - 1].id;
          setMsgs((old) => [...old.filter((m) => !fresh.some((f) => f.id === m.id)), ...fresh]);
          if (!first && fresh.some((m) => !m.mine)) play("notify");
        }
        if (first || fresh.some((m) => !m.mine)) window.dispatchEvent(new Event("pp-ping")); // atualiza o selo do menu
        setSeen(data.seen ?? 0);
        setLoaded(true);
        first = false;
      } catch {
        /* sem conexão: tenta de novo no próximo ciclo */
      } finally {
        running = false;
      }
    };
    reload.current = load;
    void load();
    const t = setInterval(load, 3000);
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [peer]);

  useEffect(() => {
    // Rola só a lista de mensagens (nunca a página) até a última.
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [msgs.length, peer]);

  // O chat ocupa exatamente o que sobra da tela (abaixo do título e dos avisos fixados, acima da barra do celular),
  // em qualquer tamanho: o campo de escrever fica sempre à vista, sem rolar a página.
  useEffect(() => {
    const el = box.current;
    const main = el?.closest("main");
    if (!el || !main) return;
    const fit = () => {
      const top = el.getBoundingClientRect().top + window.scrollY;
      const bottom = parseFloat(getComputedStyle(main).paddingBottom) || 0;
      // No computador a página não rola mais nada; no celular sobra só a barra de abas embaixo.
      const gap = window.innerWidth >= 1024 ? bottom : Math.max(0, bottom - 28);
      const list = scroller.current;
      const atEnd = list ? list.scrollHeight - list.clientHeight - list.scrollTop < 120 : false;
      el.style.height = `${Math.max(320, window.innerHeight - top - gap)}px`;
      if (list && atEnd) list.scrollTop = list.scrollHeight; // continua mostrando a última mensagem
    };
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(main);
    window.addEventListener("resize", fit);
    return () => {
      watch.disconnect();
      window.removeEventListener("resize", fit);
    };
  }, []);

  // Ao sair da tela no meio de uma gravação: solta o microfone sem enviar.
  useEffect(
    () => () => {
      const r = recorder.current;
      if (r) {
        r.cancel = true;
        if (r.rec.state !== "inactive") r.rec.stop();
      }
    },
    [],
  );

  const open = (id: string | null) => {
    setPeer(id);
    setMsgs([]);
    setSeen(0);
    setLoaded(false);
    setErr(null);
    setText("");
    if (id) window.history.replaceState(null, "", `/chat?com=${id}`);
    else window.history.replaceState(null, "", "/chat");
  };

  const send = async (to: string, body: string, media?: string) => {
    setBusy(true);
    setErr(null);
    const res = await sendMessage(to, body, media).catch(() => ({ error: "Não foi possível enviar. Tente de novo." }) as { error?: string });
    setBusy(false);
    if (res.error) return setErr(res.error);
    if (!media) setText("");
    play("send");
    void reload.current?.();
    input.current?.focus();
  };

  const sendText = () => {
    const body = text.trim();
    if (peer && body && !busy) void send(peer, body);
  };

  const sendPhoto = async (f: File | null | undefined) => {
    if (!peer || !f || busy) return;
    if (!f.type.startsWith("image/")) return setErr("Escolha uma imagem.");
    try {
      await send(peer, "", await shrink(f));
    } catch {
      setErr("Não consegui ler essa imagem.");
    }
  };

  const startRecording = async () => {
    if (!peer || busy || recorder.current) return;
    const to = peer;
    setErr(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((t) => MediaRecorder.isTypeSupported(t));
      const rec = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32000 });
      const chunks: Blob[] = [];
      const started = Date.now();
      const state: Recorder = {
        rec,
        cancel: false,
        tick: setInterval(() => {
          const s = Math.round((Date.now() - started) / 1000);
          setRecording(s);
          if (s >= MAX_AUDIO && rec.state !== "inactive") rec.stop();
        }, 250),
      };
      rec.ondataavailable = (e) => {
        if (e.data.size) chunks.push(e.data);
      };
      rec.onstop = async () => {
        clearInterval(state.tick);
        stream.getTracks().forEach((t) => t.stop());
        recorder.current = null;
        setRecording(null);
        if (state.cancel || chunks.length === 0) return;
        const mime = (rec.mimeType || type || "audio/webm").split(";")[0];
        const b64 = (await readAsDataUrl(new Blob(chunks))).split(",")[1] ?? "";
        void send(to, "", `data:${mime};base64,${b64}`);
      };
      recorder.current = state;
      setRecording(0);
      rec.start();
    } catch {
      setErr("Não consegui usar o microfone. Libere o microfone para este site no navegador.");
    }
  };

  const stopRecording = (cancel: boolean) => {
    const r = recorder.current;
    if (!r) return;
    r.cancel = cancel;
    if (r.rec.state !== "inactive") r.rec.stop();
  };

  const current = peers.find((p) => p.id === peer) ?? null;
  const shown = filter.trim() ? peers.filter((p) => `${p.name} ${p.username}`.toLowerCase().includes(filter.trim().toLowerCase())) : peers;
  const lastMine = [...msgs].reverse().find((m) => m.mine);

  return (
    <div ref={box} className="card rise grid h-[60dvh] overflow-hidden rounded-[22px] lg:grid-cols-[320px_minmax(0,1fr)]">
      {/* Pessoas */}
      <aside className={cx("min-h-0 flex-col border-line lg:flex lg:border-r", peer ? "hidden" : "flex")}>
        <div className="border-b border-line p-3">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
            <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Buscar pessoa" aria-label="Buscar pessoa" className="field !h-10 !pl-9" />
          </label>
        </div>
        <ul className="scroll-thin min-h-0 flex-1 overflow-y-auto p-2">
          {shown.length === 0 && <li className="px-3 py-8 text-center text-sm text-ink-3">Ninguém encontrado.</li>}
          {shown.map((p) => (
            <li key={p.id}>
              <button
                onClick={() => open(p.id)}
                aria-current={p.id === peer ? "true" : undefined}
                className={cx("press flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 text-left", p.id === peer ? "bg-accent text-on-accent" : "hover:bg-fill")}
              >
                <Avatar name={p.name} color={p.color} src={p.avatar} size={44} online={p.online} />
                <span className="min-w-0 flex-1">
                  <span className="flex items-baseline gap-2">
                    <span className="truncate text-[15px] font-semibold">{p.name}</span>
                    {p.role === "admin" && <span className={cx("shrink-0 text-[11px] font-medium", p.id === peer ? "text-on-accent/80" : "text-warn-ink")}>Admin</span>}
                    {p.last_s !== null && <span className={cx("ml-auto shrink-0 text-xs tabular-nums", p.id === peer ? "text-on-accent/80" : "text-ink-3")}>{since(p.last_s)}</span>}
                  </span>
                  <span className="flex items-center gap-2">
                    <span className={cx("truncate text-[13px]", p.id === peer ? "text-on-accent/85" : p.unread ? "font-medium text-ink" : "text-ink-3")}>{preview(p)}</span>
                    {p.unread > 0 && p.id !== peer && <span className="badge ml-auto shrink-0">{p.unread > 99 ? "99+" : p.unread}</span>}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      {/* Conversa */}
      <section className={cx("min-h-0 min-w-0 flex-col lg:flex", peer ? "flex" : "hidden")}>
        {!current ? (
          <div className="m-auto max-w-xs p-8 text-center">
            <span className="mx-auto grid size-14 place-content-center rounded-2xl bg-accent-soft text-accent">
              <MessageCircle className="size-7" aria-hidden />
            </span>
            <p className="mt-4 text-[17px] font-semibold">Escolha uma pessoa</p>
            <p className="mt-1 text-sm text-ink-2">Mande texto, foto ou áudio para qualquer pessoa do painel.</p>
          </div>
        ) : (
          <>
            <header className="flex items-center gap-3 border-b border-line px-3 py-2.5 sm:px-5">
              <button onClick={() => open(null)} aria-label="Voltar para a lista" className="press grid size-9 cursor-pointer place-content-center rounded-full text-accent hover:bg-fill-2 lg:hidden">
                <ArrowLeft className="size-5" aria-hidden />
              </button>
              <Avatar name={current.name} color={current.color} src={current.avatar} size={40} online={current.online} />
              <div className="min-w-0">
                <p className="truncate text-[16px] font-semibold leading-tight">{current.name}</p>
                <p className="truncate text-[13px] text-ink-3">{current.online ? "online agora" : `@${current.username}`}</p>
              </div>
            </header>

            <div ref={scroller} className="scroll-thin min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-5" aria-live="polite">
              {!loaded ? (
                <p className="py-10 text-center text-sm text-ink-3">Carregando…</p>
              ) : msgs.length === 0 ? (
                <p className="py-10 text-center text-sm text-ink-3">Nenhuma mensagem ainda. Diga oi para {current.name.split(" ")[0]}.</p>
              ) : (
                <ul className="flex flex-col gap-1.5">
                  {msgs.map((m, i) => {
                    const newDay = i === 0 || new Date(msgs[i - 1].at).toDateString() !== new Date(m.at).toDateString();
                    const src = `/api/chat/media/${m.id}`;
                    return (
                      <li key={m.id} className="contents">
                        {newDay && <p className="my-2 self-center rounded-full bg-fill-2 px-3 py-1 text-xs text-ink-3">{day(m.at)}</p>}
                        <div className={cx("flex max-w-[82%] flex-col sm:max-w-[70%]", m.mine ? "items-end self-end" : "items-start self-start")}>
                          {m.kind === "image" ? (
                            <a href={src} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-2xl border border-line">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={src} alt="Foto enviada" className="max-h-80 w-auto max-w-full" />
                            </a>
                          ) : m.kind === "audio" ? (
                            <audio controls preload="metadata" src={src} className="h-11 w-64 max-w-full" />
                          ) : (
                            <p className={cx("whitespace-pre-wrap break-words rounded-[20px] px-3.5 py-2 text-[15px] leading-snug", m.mine ? "bg-accent text-on-accent" : "bg-fill-2")}>{m.body}</p>
                          )}
                          <span className="mt-0.5 flex items-center gap-1 px-1 text-[11px] tabular-nums text-ink-3">
                            {clock(m.at)}
                            {m.mine && m.id === lastMine?.id && m.id <= seen && (
                              <>
                                <CheckCheck className="size-3.5 text-accent" aria-hidden /> Visto
                              </>
                            )}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            {err && (
              <p role="alert" className="border-t border-line bg-bad/10 px-5 py-2 text-[13px] text-bad-ink">
                {err}
              </p>
            )}

            <footer className="flex items-end gap-1.5 border-t border-line p-2.5 sm:px-4">
              {recording !== null ? (
                <>
                  <button onClick={() => stopRecording(true)} aria-label="Cancelar gravação" title="Cancelar" className="press grid size-11 shrink-0 cursor-pointer place-content-center rounded-full text-bad hover:bg-bad/12">
                    <Trash2 className="size-5" aria-hidden />
                  </button>
                  <p className="flex h-11 flex-1 items-center gap-2.5 rounded-full bg-bad/10 px-4 text-[15px] font-medium tabular-nums text-bad-ink" role="status">
                    <span className="live-dot !bg-bad" aria-hidden />
                    Gravando {Math.floor(recording / 60)}:{String(recording % 60).padStart(2, "0")}
                    <span className="ml-auto text-xs font-normal text-ink-3">máx. 2 min</span>
                  </p>
                  <button onClick={() => stopRecording(false)} aria-label="Parar e enviar o áudio" title="Enviar áudio" className="press grid size-11 shrink-0 cursor-pointer place-content-center rounded-full bg-accent text-on-accent">
                    <Square className="size-4 fill-current" aria-hidden />
                  </button>
                </>
              ) : (
                <>
                  <input
                    ref={file}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      void sendPhoto(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  <button onClick={() => file.current?.click()} disabled={busy} aria-label="Enviar foto" title="Enviar foto" className="press grid size-11 shrink-0 cursor-pointer place-content-center rounded-full text-accent hover:bg-fill-2 disabled:opacity-40">
                    <ImagePlus className="size-[22px]" aria-hidden />
                  </button>
                  <textarea
                    ref={input}
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        sendText();
                      }
                    }}
                    onPaste={(e) => {
                      const img = [...e.clipboardData.files].find((f) => f.type.startsWith("image/"));
                      if (img) {
                        e.preventDefault();
                        void sendPhoto(img);
                      }
                    }}
                    rows={1}
                    maxLength={2000}
                    placeholder="Mensagem"
                    aria-label={`Mensagem para ${current.name}`}
                    className="field !h-auto max-h-32 min-h-11 flex-1 resize-none !rounded-[22px] !py-2.5 [field-sizing:content]"
                  />
                  {text.trim() ? (
                    <button onClick={sendText} disabled={busy} aria-label="Enviar" title="Enviar" className="press grid size-11 shrink-0 cursor-pointer place-content-center rounded-full bg-accent text-on-accent disabled:opacity-50">
                      {busy ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : <SendHorizontal className="size-5" aria-hidden />}
                    </button>
                  ) : (
                    <button onClick={startRecording} disabled={busy} aria-label="Gravar áudio" title="Gravar áudio" className="press grid size-11 shrink-0 cursor-pointer place-content-center rounded-full text-accent hover:bg-fill-2 disabled:opacity-40">
                      {busy ? <LoaderCircle className="size-5 animate-spin" aria-hidden /> : <Mic className="size-[22px]" aria-hidden />}
                    </button>
                  )}
                </>
              )}
            </footer>
          </>
        )}
      </section>
    </div>
  );
}
