"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Ban, CheckCheck, LoaderCircle, MessageCircle, Mic, Paperclip, Plus, Search, SendHorizontal, Smile, Square, Trash2, X } from "lucide-react";
import { addSticker, deleteMessage, deleteSticker, sendMessage, sendSticker } from "@/lib/actions";
import type { ChatMsg, ChatPeer, Sticker } from "@/lib/data";
import { since } from "@/lib/format";
import { play } from "@/lib/sound";
import { Avatar, cx } from "./ui";

const MAX_AUDIO = 120; // segundos

const preview = (p: ChatPeer) =>
  p.last_kind === null ? `@${p.username}` : (p.last_mine ? "Você: " : "") + (p.last_kind === "image" ? "📷 Foto" : p.last_kind === "audio" ? "🎤 Áudio" : p.last_kind === "sticker" ? "Figurinha" : (p.last_body ?? ""));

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

/** Figurinha: no máximo 320 px, mantendo o fundo transparente. */
async function shrinkSticker(file: Blob) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 320 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bmp.width * scale));
  canvas.height = Math.max(1, Math.round(bmp.height * scale));
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return canvas.toDataURL("image/webp", 0.9); // navegador sem WebP devolve PNG, que também serve
}

/** Tipos de áudio aceitos, pelo tipo que o navegador informa ou pela extensão do arquivo. */
const AUDIO: Record<string, string> = {
  "audio/mpeg": "audio/mpeg",
  "audio/mp3": "audio/mpeg",
  "audio/mp4": "audio/mp4",
  "audio/x-m4a": "audio/mp4",
  "audio/m4a": "audio/mp4",
  "audio/aac": "audio/aac",
  "audio/ogg": "audio/ogg",
  "audio/opus": "audio/ogg",
  "audio/webm": "audio/webm",
  "audio/wav": "audio/wav",
  "audio/x-wav": "audio/wav",
  "audio/wave": "audio/wav",
};
const AUDIO_EXT: Record<string, string> = { mp3: "audio/mpeg", m4a: "audio/mp4", aac: "audio/aac", ogg: "audio/ogg", oga: "audio/ogg", opus: "audio/ogg", webm: "audio/webm", wav: "audio/wav" };
const audioMime = (f: File) => AUDIO[f.type.split(";")[0]] ?? AUDIO_EXT[f.name.split(".").pop()?.toLowerCase() ?? ""] ?? null;

/** Explica, em português, por que o microfone não abriu. */
function micError(e: unknown) {
  const name = e instanceof DOMException ? e.name : "";
  if (name === "NotAllowedError" || name === "SecurityError")
    return "O microfone está bloqueado para este site. Clique no cadeado ao lado do endereço, libere o Microfone e tente de novo. No Windows, confira também Configurações › Privacidade › Microfone.";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "Nenhum microfone foi encontrado neste computador. Conecte um microfone ou envie um arquivo de áudio pelo clipe.";
  if (name === "NotReadableError" || name === "AbortError") return "O microfone está em uso por outro programa ou não respondeu. Feche o outro programa e tente de novo.";
  return "Este navegador não conseguiu gravar áudio. Envie um arquivo de áudio pelo clipe.";
}

const EMOJIS = "😀 😂 🤣 😊 😍 😘 😎 🤔 😅 😭 😡 🥳 😴 🤯 🙏 👍 👎 👏 🙌 💪 🤝 👀 🔥 💯 ✅ ❌ ⚠️ ❤️ 💙 💚 🎉 🚀 💰 📄 📎 🔗 ⏰ 📞 🐶 🐾 ☕ 🍕 🍺 🏆 ⭐ 💡 🛑 🆗".split(" ");
/** Mensagem só de emojis (até 3): aparece grande, sem balão. */
const bigEmoji = (t: string | null) => !!t && t.length <= 16 && /^(?:\p{Extended_Pictographic}|\p{Emoji_Modifier}|\u200d|\ufe0f|\s)+$/u.test(t) && (t.match(/\p{Extended_Pictographic}/gu)?.length ?? 9) <= 3;

const URL_RE = /((?:https?:\/\/|www\.)[^\s<>"']+)/gi;

/** Texto da mensagem com os links clicáveis (abrem em outra aba). Só http e https viram link. */
function linkify(text: string) {
  return text.split(URL_RE).map((part, i) => {
    if (i % 2 === 0) return part;
    // Pontuação no fim da frase não faz parte do endereço.
    const tail = /[.,;:!?)\]]+$/.exec(part)?.[0] ?? "";
    const shown = tail ? part.slice(0, -tail.length) : part;
    const href = /^https?:\/\//i.test(shown) ? shown : `https://${shown}`;
    let ok = false;
    try {
      ok = /^https?:$/.test(new URL(href).protocol);
    } catch {
      /* não é um endereço válido: fica como texto */
    }
    if (!ok) return part;
    return (
      <span key={i}>
        <a href={href} target="_blank" rel="noopener noreferrer" className="break-all font-medium underline underline-offset-2 hover:opacity-80">
          {shown}
        </a>
        {tail}
      </span>
    );
  });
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
  const [panel, setPanel] = useState<"stickers" | "emojis" | null>(null);
  const [stickers, setStickers] = useState<Sticker[] | null>(null);
  const [drag, setDrag] = useState(false);
  const stickerFile = useRef<HTMLInputElement>(null);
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
        const data = (await res.json()) as { peers: ChatPeer[]; messages?: ChatMsg[]; seen?: number; gone?: number[] };
        setPeers(data.peers);
        if (!data.messages) return;
        const gone = data.gone ?? [];
        if (gone.length) setMsgs((old) => (old.some((m) => gone.includes(m.id) && !m.deleted) ? old.map((m) => (gone.includes(m.id) ? { ...m, deleted: true } : m)) : old));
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
    setPanel(null);
    if (id) window.history.replaceState(null, "", `/chat?com=${id}`);
    else window.history.replaceState(null, "", "/chat");
  };

  const send = async (to: string, body: string, media?: string) => {
    setBusy(true);
    setErr(null);
    const res = await sendMessage(to, body, media).catch(() => ({ error: "Não foi possível enviar. Tente de novo." }) as { error?: string });
    setBusy(false);
    if (res.error) return setErr(res.error);
    if (!media) setText((now) => (now.trim() === body.trim() ? "" : now)); // não apaga o que foi digitado durante o envio
    play("send");
    void reload.current?.();
    input.current?.focus();
  };

  const sendText = () => {
    const body = text.trim();
    if (peer && body && !busy) void send(peer, body);
  };

  /** Foto ou arquivo de áudio escolhido, colado ou arrastado. */
  const sendFile = async (f: File | null | undefined) => {
    if (!peer || !f || busy) return;
    if (f.type.startsWith("image/")) {
      try {
        await send(peer, "", await shrink(f));
      } catch {
        setErr("Não consegui ler essa imagem.");
      }
      return;
    }
    const mime = audioMime(f);
    if (!mime) return setErr("Envie uma foto ou um áudio (mp3, m4a, ogg, wav).");
    if (f.size > 2_500_000) return setErr("Áudio grande demais (até 2,5 MB, uns 2 a 3 minutos).");
    try {
      const b64 = (await readAsDataUrl(f)).split(",")[1] ?? "";
      await send(peer, "", `data:${mime};base64,${b64}`);
    } catch {
      setErr("Não consegui ler esse arquivo.");
    }
  };

  const loadStickers = async () => {
    const res = await fetch("/api/stickers", { cache: "no-store" }).catch(() => null);
    if (res?.ok) setStickers(((await res.json()) as { stickers: Sticker[] }).stickers);
    else setStickers((old) => old ?? []);
  };

  const togglePanel = (which: "stickers" | "emojis") => {
    setPanel((now) => (now === which ? null : which));
    if (which === "stickers" && stickers === null) void loadStickers();
  };

  const pickSticker = async (id: number) => {
    if (!peer || busy) return;
    setBusy(true);
    setErr(null);
    const res = await sendSticker(peer, id).catch(() => ({ error: "Não foi possível enviar. Tente de novo." }));
    setBusy(false);
    if (res.error) return setErr(res.error);
    setPanel(null);
    play("send");
    void reload.current?.();
  };

  const createSticker = async (f: File | null | undefined) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) return setErr("Escolha uma imagem para virar figurinha.");
    setErr(null);
    try {
      const res = await addSticker(await shrinkSticker(f));
      if (res.error) return setErr(res.error);
      await loadStickers();
    } catch {
      setErr("Não consegui usar essa imagem como figurinha.");
    }
  };

  const removeSticker = async (id: number) => {
    const res = await deleteSticker(id).catch(() => ({ error: "Não foi possível excluir." }));
    if (res.error) return setErr(res.error);
    setStickers((old) => old?.filter((s) => s.id !== id) ?? null);
  };

  const removeMessage = async (id: number) => {
    const res = await deleteMessage(id).catch(() => ({ error: "Não foi possível apagar." }));
    if (res.error) return setErr(res.error);
    setMsgs((old) => old.map((m) => (m.id === id ? { ...m, deleted: true } : m)));
    void reload.current?.();
  };

  const startRecording = async () => {
    if (!peer || busy || recorder.current) return;
    const to = peer;
    setErr(null);
    setPanel(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return setErr(micError(null));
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
        const blob = new Blob(chunks);
        if (blob.size < 600) return setErr("A gravação saiu vazia. Fale por pelo menos 1 segundo e confira se o microfone certo está escolhido no navegador.");
        const b64 = (await readAsDataUrl(blob)).split(",")[1] ?? "";
        void send(to, "", `data:${mime};base64,${b64}`);
      };
      recorder.current = state;
      setRecording(0);
      rec.start(1000); // em pedaços de 1 s: nada se perde se a gravação for interrompida
    } catch (e) {
      setErr(micError(e));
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
      <section
        className={cx("relative min-h-0 min-w-0 flex-col lg:flex", peer ? "flex" : "hidden")}
        onDragOver={(e) => {
          if (!peer || !e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag(false);
        }}
        onDrop={(e) => {
          if (!peer) return;
          e.preventDefault();
          setDrag(false);
          void sendFile(e.dataTransfer.files[0]);
        }}
      >
        {drag && (
          <div className="pointer-events-none absolute inset-2 z-20 grid place-content-center rounded-[18px] border-2 border-dashed border-accent bg-accent-soft text-[16px] font-semibold text-accent">
            Solte a foto ou o áudio para enviar
          </div>
        )}
        {!current ? (
          <div className="m-auto max-w-xs p-8 text-center">
            <span className="mx-auto grid size-14 place-content-center rounded-2xl bg-accent-soft text-accent">
              <MessageCircle className="size-7" aria-hidden />
            </span>
            <p className="mt-4 text-[17px] font-semibold">Escolha uma pessoa</p>
            <p className="mt-1 text-sm text-ink-2">Mande texto, foto, áudio ou figurinha para qualquer pessoa do painel.</p>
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
                        <div className={cx("group flex max-w-[82%] flex-col sm:max-w-[70%]", m.mine ? "items-end self-end" : "items-start self-start")}>
                          {m.deleted ? (
                            <p className="flex items-center gap-1.5 rounded-[20px] border border-line px-3.5 py-2 text-[14px] italic text-ink-3">
                              <Ban className="size-3.5" aria-hidden /> Mensagem apagada
                            </p>
                          ) : m.kind === "sticker" ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={src} alt="Figurinha" className="size-36 object-contain" />
                          ) : m.kind === "text" && bigEmoji(m.body) ? (
                            <p className="px-1 text-[44px] leading-tight">{m.body}</p>
                          ) : m.kind === "image" ? (
                            <a href={src} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-2xl border border-line">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={src} alt="Foto enviada" className="max-h-80 w-auto max-w-full" />
                            </a>
                          ) : m.kind === "audio" ? (
                            <audio controls preload="metadata" src={src} className="h-11 w-64 max-w-full" />
                          ) : (
                            <p className={cx("whitespace-pre-wrap break-words rounded-[20px] px-3.5 py-2 text-[15px] leading-snug", m.mine ? "bg-accent text-on-accent" : "bg-fill-2")}>{linkify(m.body ?? "")}</p>
                          )}
                          <span className="mt-0.5 flex items-center gap-1 px-1 text-[11px] tabular-nums text-ink-3">
                            {m.mine && !m.deleted && (
                              <button
                                onClick={() => {
                                  if (window.confirm("Apagar esta mensagem para os dois?")) void removeMessage(m.id);
                                }}
                                aria-label="Apagar mensagem"
                                title="Apagar mensagem"
                                className="cursor-pointer rounded-full p-1 text-ink-3 opacity-60 hover:text-bad focus-visible:opacity-100 lg:opacity-0 lg:group-hover:opacity-100"
                              >
                                <Trash2 className="size-3.5" aria-hidden />
                              </button>
                            )}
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

            {panel && recording === null && (
              <div className="border-t border-line bg-fill">
                <div className="flex items-center gap-1 px-3 pt-2">
                  {(["stickers", "emojis"] as const).map((t) => (
                    <button key={t} onClick={() => togglePanel(t)} aria-pressed={panel === t} className={cx("cursor-pointer rounded-full px-3 py-1.5 text-[13px] font-semibold", panel === t ? "bg-accent text-on-accent" : "text-ink-2 hover:bg-fill-2")}>
                      {t === "stickers" ? "Figurinhas" : "Emojis"}
                    </button>
                  ))}
                  <button onClick={() => setPanel(null)} aria-label="Fechar" className="ml-auto grid size-8 cursor-pointer place-content-center rounded-full text-ink-3 hover:bg-fill-2">
                    <X className="size-4" aria-hidden />
                  </button>
                </div>
                {panel === "emojis" ? (
                  <div className="scroll-thin grid max-h-44 grid-cols-[repeat(auto-fill,minmax(40px,1fr))] gap-0.5 overflow-y-auto p-3">
                    {EMOJIS.map((e) => (
                      <button
                        key={e}
                        onClick={() => {
                          setText((t) => t + e);
                          input.current?.focus();
                        }}
                        className="press grid size-10 cursor-pointer place-content-center rounded-xl text-[24px] hover:bg-fill-2"
                      >
                        {e}
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="scroll-thin grid max-h-52 grid-cols-[repeat(auto-fill,minmax(76px,1fr))] gap-2 overflow-y-auto p-3">
                    <input
                      ref={stickerFile}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        void createSticker(e.target.files?.[0]);
                        e.target.value = "";
                      }}
                    />
                    <button onClick={() => stickerFile.current?.click()} title="Criar figurinha a partir de uma imagem" className="press flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-line text-[11px] font-medium text-ink-2 hover:bg-fill-2">
                      <Plus className="size-5" aria-hidden />
                      Criar
                    </button>
                    {stickers === null ? (
                      <p className="col-span-3 self-center text-sm text-ink-3">Carregando…</p>
                    ) : stickers.length === 0 ? (
                      <p className="col-span-3 self-center text-[13px] text-ink-3">Nenhuma figurinha ainda. Crie a primeira com uma imagem (PNG sem fundo fica melhor).</p>
                    ) : (
                      stickers.map((s) => (
                        <div key={s.id} className="group/st relative aspect-square">
                          <button onClick={() => void pickSticker(s.id)} disabled={busy} aria-label="Enviar figurinha" className="press size-full cursor-pointer rounded-2xl p-1 hover:bg-fill-2 disabled:opacity-50">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={`/api/stickers/${s.id}`} alt="" loading="lazy" className="size-full object-contain" />
                          </button>
                          {s.can && (
                            <button
                              onClick={() => {
                                if (window.confirm("Excluir esta figurinha do painel?")) void removeSticker(s.id);
                              }}
                              aria-label="Excluir figurinha"
                              title="Excluir figurinha"
                              className="absolute -right-1 -top-1 grid size-6 cursor-pointer place-content-center rounded-full bg-bad text-white opacity-70 focus-visible:opacity-100 lg:opacity-0 lg:group-hover/st:opacity-100"
                            >
                              <X className="size-3.5" aria-hidden />
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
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
                    accept="image/*,audio/*,.mp3,.m4a,.ogg,.opus,.wav,.aac"
                    className="hidden"
                    onChange={(e) => {
                      void sendFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  <button onClick={() => file.current?.click()} disabled={busy} aria-label="Enviar foto ou arquivo de áudio" title="Enviar foto ou arquivo de áudio" className="press grid size-11 shrink-0 cursor-pointer place-content-center rounded-full text-accent hover:bg-fill-2 disabled:opacity-40">
                    <Paperclip className="size-[21px]" aria-hidden />
                  </button>
                  <button onClick={() => togglePanel(panel ?? "stickers")} aria-label="Figurinhas e emojis" aria-expanded={panel !== null} title="Figurinhas e emojis" className={cx("press grid size-11 shrink-0 cursor-pointer place-content-center rounded-full hover:bg-fill-2", panel ? "bg-accent-soft text-accent" : "text-accent")}>
                    <Smile className="size-[22px]" aria-hidden />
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
                        void sendFile(img);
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
