"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Ban, CheckCheck, Download, FileText, LoaderCircle, MessageCircle, Mic, Paperclip, Pin, Plus, Reply, Search, SendHorizontal, Smile, SmilePlus, Square, Trash2, Users, X } from "lucide-react";
import { addSticker, deleteMessage, deleteSticker, pinMessage, reactMessage, sendMessage, sendSticker } from "@/lib/actions";
import type { ChatMsg, ChatRoom, Found, Pin as Pinned, Reaction } from "@/lib/chat";
import type { ChatPeer, Sticker } from "@/lib/data";
import { fileSize, since } from "@/lib/format";
import { ELOS } from "@/lib/medals";
import { previewable } from "@/lib/preview";
import { play } from "@/lib/sound";
import { Elo, EloEmblem } from "./elo";
import { MiniProfile } from "./mini-profile";
import { Avatar, cx } from "./ui";

const MAX_AUDIO = 120; // segundos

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
type Typist = { name: string; kind: 1 | 2 };
type Preview = { title: string | null; description: string | null; site: string | null };

const REACTIONS = ["👍", "❤️", "😂", "🔥", "😮", "😢", "🙏", "✅"];
const isRoom = (id: string | null) => !!id && (id === "all" || id.startsWith("team:"));
const param = (id: string) => (isRoom(id) ? `sala=${encodeURIComponent(id)}` : `with=${id}`);
/** Resumo de uma mensagem em uma linha (lista de conversas, citação, fixado). */
const brief = (kind: string | null, body: string | null) =>
  kind === "image" ? "📷 Foto" : kind === "audio" ? "🎤 Áudio" : kind === "sticker" ? "Figurinha" : kind === "file" ? `📎 ${body ?? "Arquivo"}` : kind === "gone" ? "Mensagem apagada" : (body ?? "");

/** Primeiro link da mensagem que é de um site com prévia liberada. */
function previewUrl(text: string | null) {
  for (const m of (text ?? "").matchAll(URL_RE)) {
    const url = previewable(m[0].replace(/[.,;:!?)\]]+$/, ""));
    if (url) return url;
  }
  return null;
}

const previews = new Map<string, Preview | null>();

/** Cartão com o título da página, embaixo da mensagem. Só para sites da lista de confiança. */
function LinkPreview({ url, onShow }: { url: string; onShow: () => void }) {
  const [p, setP] = useState<Preview | null>(previews.get(url) ?? null);
  useEffect(() => {
    if (previews.has(url)) return;
    let stop = false;
    fetch(`/api/chat/preview?u=${encodeURIComponent(url)}`)
      .then((r) => (r.ok ? (r.json() as Promise<Preview>) : null))
      .then((j) => {
        const v = j?.title ? j : null;
        previews.set(url, v);
        if (!stop) setP(v);
      })
      .catch(() => {});
    return () => {
      stop = true;
    };
  }, [url]);
  // O cartão aumenta a mensagem: a lista acompanha.
  useEffect(() => {
    if (p) onShow();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p]);
  if (!p) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="mt-1 block max-w-full rounded-2xl border border-line border-l-4 border-l-accent bg-fill px-3 py-2 hover:bg-fill-2">
      {p.site && <span className="block truncate text-[11px] font-semibold uppercase tracking-wide text-accent">{p.site}</span>}
      <span className="line-clamp-2 text-[14px] font-semibold leading-snug">{p.title}</span>
      {p.description && <span className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-ink-2">{p.description}</span>}
    </a>
  );
}

/** Conversas: pessoas e grupos de um lado, mensagens do outro. Atualiza sozinho a cada 3 segundos. */
export function ChatBoard({ initialPeers, initialRooms, initial, me }: { initialPeers: ChatPeer[]; initialRooms: ChatRoom[]; initial: string | null; me: { id: string; role: "admin" | "member" } }) {
  const [peers, setPeers] = useState(initialPeers);
  const [rooms, setRooms] = useState(initialRooms);
  const [chat, setChat] = useState(initial);
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [reacts, setReacts] = useState<Reaction[]>([]);
  const [pin, setPin] = useState<Pinned | null>(null);
  const [typing, setTyping] = useState<Typist[]>([]);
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
  const [reply, setReply] = useState<ChatMsg | null>(null);
  const [pick, setPick] = useState<number | null>(null); // mensagem com o seletor de reação aberto
  const [flash, setFlash] = useState<number | null>(null);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<Found[] | null>(null);
  const [profile, setProfile] = useState<string | null>(null); // pessoa com o mini perfil aberto
  const closeProfile = useCallback(() => setProfile(null), []);
  const stickerFile = useRef<HTMLInputElement>(null);
  const reload = useRef<(() => Promise<void>) | null>(null);
  const recorder = useRef<Recorder | null>(null);
  const typedAt = useRef(0);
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
        const kind = recorder.current ? 2 : Date.now() - typedAt.current < 4000 ? 1 : 0;
        const res = await fetch(`/api/chat${chat ? `?${param(chat)}&after=${after}${kind ? `&typing=${kind}` : ""}` : ""}`, { cache: "no-store" });
        if (res.status === 401) return window.location.reload();
        if (!res.ok || stop) return;
        const data = (await res.json()) as { peers: ChatPeer[]; rooms: ChatRoom[]; messages?: ChatMsg[]; seen?: number; gone?: number[]; reacts?: Reaction[]; pin?: Pinned | null; typing?: Typist[] };
        setPeers(data.peers);
        setRooms(data.rooms);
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
        setReacts(data.reacts ?? []);
        setPin(data.pin ?? null);
        setTyping(data.typing ?? []);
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
  }, [chat]);

  useEffect(() => {
    // Rola só a lista de mensagens (nunca a página) até a última.
    if (scroller.current) scroller.current.scrollTop = scroller.current.scrollHeight;
  }, [msgs.length, chat]);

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

  // Busca dentro da conversa, um instante depois de parar de digitar.
  useEffect(() => {
    if (!searching || !chat || query.trim().length < 2) return;
    let stop = false;
    const t = setTimeout(async () => {
      const res = await fetch(`/api/chat/search?${param(chat)}&q=${encodeURIComponent(query.trim())}`, { cache: "no-store" }).catch(() => null);
      if (!stop && res?.ok) setFound(((await res.json()) as { found: Found[] }).found);
    }, 300);
    return () => {
      stop = true;
      clearTimeout(t);
    };
  }, [query, searching, chat]);

  const open = (id: string | null) => {
    setChat(id);
    setMsgs([]);
    setReacts([]);
    setPin(null);
    setTyping([]);
    setSeen(0);
    setLoaded(false);
    setErr(null);
    setText("");
    setPanel(null);
    setReply(null);
    setPick(null);
    setSearching(false);
    setQuery("");
    setFound(null);
    typedAt.current = 0;
    window.history.replaceState(null, "", id ? `/chat?${isRoom(id) ? "sala" : "com"}=${id}` : "/chat");
  };

  /** Se a lista estava perto do fim, volta para o fim (depois que uma prévia de link aparece). */
  const settle = () => {
    const list = scroller.current;
    if (list && list.scrollHeight - list.clientHeight - list.scrollTop < 260) list.scrollTop = list.scrollHeight;
  };

  /** Vai até uma mensagem que já está na tela e a destaca por um instante. */
  const jump = (id: number) => {
    const el = document.getElementById(`msg-${id}`);
    if (!el) return setErr("Essa mensagem é mais antiga que as que estão abertas aqui.");
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    setFlash(id);
    setTimeout(() => setFlash((now) => (now === id ? null : now)), 1800);
  };

  const send = async (to: string, body: string, media?: string) => {
    setBusy(true);
    setErr(null);
    const res = await sendMessage(to, body, media, reply?.id ?? null).catch(() => ({ error: "Não foi possível enviar. Tente de novo." }) as { error?: string });
    setBusy(false);
    if (res.error) return setErr(res.error);
    if (!media) setText((now) => (now.trim() === body.trim() ? "" : now)); // não apaga o que foi digitado durante o envio
    setReply(null);
    typedAt.current = 0;
    play("send");
    void reload.current?.();
    input.current?.focus();
  };

  const sendText = () => {
    const body = text.trim();
    if (chat && body && !busy) void send(chat, body);
  };

  /** PDF, planilha, zip…: vai inteiro pela rota de envio (até 10 MB). */
  const upload = async (to: string, f: File) => {
    if (f.size > 10 * 1024 * 1024) return setErr("Arquivo grande demais (até 10 MB).");
    setBusy(true);
    setErr(null);
    const form = new FormData();
    form.set("to", to);
    form.set("file", f);
    if (reply) form.set("reply", String(reply.id));
    const res = await fetch("/api/chat/upload", { method: "POST", body: form }).catch(() => null);
    const out = (await res?.json().catch(() => null)) as { error?: string } | null;
    setBusy(false);
    if (!res?.ok) return setErr(out?.error ?? "Não foi possível enviar o arquivo.");
    setReply(null);
    play("send");
    void reload.current?.();
  };

  /** Foto, áudio ou qualquer arquivo escolhido, colado ou arrastado. */
  const sendFile = async (f: File | null | undefined) => {
    if (!chat || !f || busy) return;
    if (f.type.startsWith("image/") && f.type !== "image/svg+xml") {
      try {
        await send(chat, "", await shrink(f));
      } catch {
        setErr("Não consegui ler essa imagem.");
      }
      return;
    }
    const mime = audioMime(f);
    if (!mime || f.size > 2_500_000) return upload(chat, f);
    try {
      const b64 = (await readAsDataUrl(f)).split(",")[1] ?? "";
      await send(chat, "", `data:${mime};base64,${b64}`);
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
    if (!chat || busy) return;
    setBusy(true);
    setErr(null);
    const res = await sendSticker(chat, id).catch(() => ({ error: "Não foi possível enviar. Tente de novo." }));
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

  const react = async (id: number, emoji: string) => {
    setPick(null);
    // Mostra na hora; o servidor confirma no próximo ciclo.
    setReacts((old) => {
      const hit = old.find((r) => r.id === id && r.emoji === emoji);
      if (!hit) return [...old, { id, emoji, n: 1, mine: true }];
      const n = hit.n + (hit.mine ? -1 : 1);
      return n <= 0 ? old.filter((r) => r !== hit) : old.map((r) => (r === hit ? { ...r, n, mine: !hit.mine } : r));
    });
    const res = await reactMessage(id, emoji).catch(() => ({ error: "Não foi possível reagir." }));
    if (res.error) setErr(res.error);
    void reload.current?.();
  };

  const setPinned = async (id: number | null) => {
    if (!chat) return;
    const res = await pinMessage(chat, id).catch(() => ({ error: "Não foi possível fixar." }));
    if (res.error) return setErr(res.error);
    void reload.current?.();
  };

  const startRecording = async () => {
    if (!chat || busy || recorder.current) return;
    const to = chat;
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

  const room = rooms.find((r) => r.id === chat) ?? null;
  const person = peers.find((p) => p.id === chat) ?? null;
  const title = room?.name ?? person?.name ?? null;
  const needle = filter.trim().toLowerCase();
  const shownRooms = needle ? rooms.filter((r) => r.name.toLowerCase().includes(needle)) : rooms;
  const shownPeers = needle ? peers.filter((p) => `${p.name} ${p.username}`.toLowerCase().includes(needle)) : peers;
  const lastMine = [...msgs].reverse().find((m) => m.mine);
  const canPin = !room || me.role === "admin" || room.id === `team:${me.id}`;
  const byMsg = useMemo(() => {
    const map = new Map<number, Reaction[]>();
    for (const r of reacts) map.set(r.id, [...(map.get(r.id) ?? []), r]);
    return map;
  }, [reacts]);
  const doing = typing.length
    ? `${room ? `${typing.map((t) => t.name).join(", ")} ` : ""}${typing.some((t) => t.kind === 2) ? "gravando áudio…" : typing.length > 1 ? "digitando…" : room ? "está digitando…" : "digitando…"}`
    : null;

  const row = (active: boolean) => cx("press flex w-full cursor-pointer items-center gap-3 rounded-2xl px-3 py-2.5 text-left", active ? "bg-accent text-on-accent" : "hover:bg-fill");

  return (
    <div ref={box} className="card rise grid h-[60dvh] overflow-hidden rounded-[22px] lg:grid-cols-[320px_minmax(0,1fr)]">
      {/* Grupos e pessoas */}
      <aside className={cx("min-h-0 flex-col border-line lg:flex lg:border-r", chat ? "hidden" : "flex")}>
        <div className="border-b border-line p-3">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
            <input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Buscar pessoa ou grupo" aria-label="Buscar pessoa ou grupo" className="field !h-10 !pl-9" />
          </label>
        </div>
        <ul className="scroll-thin min-h-0 flex-1 overflow-y-auto p-2">
          {shownRooms.length > 0 && <li className="px-3 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wide text-ink-3">Grupos</li>}
          {shownRooms.map((r) => {
            const on = r.id === chat;
            return (
              <li key={r.id}>
                <button onClick={() => open(r.id)} aria-current={on ? "true" : undefined} className={row(on)}>
                  <span className={cx("grid size-11 shrink-0 place-content-center rounded-full", on ? "bg-white/20" : "bg-accent-soft text-accent")}>
                    <Users className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline gap-2">
                      <span className="truncate text-[15px] font-semibold">{r.name}</span>
                      {r.last_s !== null && <span className={cx("ml-auto shrink-0 text-xs tabular-nums", on ? "text-on-accent/80" : "text-ink-3")}>{since(r.last_s)}</span>}
                    </span>
                    <span className="flex items-center gap-2">
                      <span className={cx("truncate text-[13px]", on ? "text-on-accent/85" : r.unread ? "font-medium text-ink" : "text-ink-3")}>
                        {r.last_kind === null ? `${r.members} pessoas` : `${r.last_mine ? "Você" : (r.last_name ?? "").split(" ")[0]}: ${brief(r.last_kind, r.last_body)}`}
                      </span>
                      {r.unread > 0 && !on && <span className="badge ml-auto shrink-0">{r.unread > 99 ? "99+" : r.unread}</span>}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
          {shownRooms.length > 0 && shownPeers.length > 0 && <li className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wide text-ink-3">Pessoas</li>}
          {shownRooms.length === 0 && shownPeers.length === 0 && <li className="px-3 py-8 text-center text-sm text-ink-3">Ninguém encontrado.</li>}
          {shownPeers.map((p) => {
            const on = p.id === chat;
            return (
              <li key={p.id}>
                <button onClick={() => open(p.id)} aria-current={on ? "true" : undefined} className={row(on)}>
                  <Avatar name={p.name} color={p.color} src={p.avatar} size={44} online={p.online} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-[15px] font-semibold">{p.name}</span>
                      {p.elo !== undefined && (
                        <span className="shrink-0" title={`Elo ${ELOS[p.elo]?.name ?? ""}`}>
                          <EloEmblem i={p.elo} size={18} />
                        </span>
                      )}
                      {!!p.streak && (
                        <span className={cx("shrink-0 text-[11px] font-semibold tabular-nums", on ? "text-on-accent/90" : "text-warn-ink")} title={`${p.streak} dias seguidos batendo a meta`}>
                          🔥{p.streak}
                        </span>
                      )}
                      {p.role === "admin" && <span className={cx("shrink-0 text-[11px] font-medium", on ? "text-on-accent/80" : "text-warn-ink")}>Admin</span>}
                      {p.last_s !== null && <span className={cx("ml-auto shrink-0 text-xs tabular-nums", on ? "text-on-accent/80" : "text-ink-3")}>{since(p.last_s)}</span>}
                    </span>
                    <span className="flex items-center gap-2">
                      <span className={cx("truncate text-[13px]", on ? "text-on-accent/85" : p.unread ? "font-medium text-ink" : "text-ink-3")}>
                        {p.last_kind === null ? `@${p.username}` : (p.last_mine ? "Você: " : "") + brief(p.last_kind, p.last_body)}
                      </span>
                      {p.unread > 0 && !on && <span className="badge ml-auto shrink-0">{p.unread > 99 ? "99+" : p.unread}</span>}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      {/* Conversa */}
      <section
        className={cx("relative min-h-0 min-w-0 flex-col lg:flex", chat ? "flex" : "hidden")}
        onDragOver={(e) => {
          if (!chat || !e.dataTransfer.types.includes("Files")) return;
          e.preventDefault();
          setDrag(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag(false);
        }}
        onDrop={(e) => {
          if (!chat) return;
          e.preventDefault();
          setDrag(false);
          void sendFile(e.dataTransfer.files[0]);
        }}
      >
        {drag && (
          <div className="pointer-events-none absolute inset-2 z-20 grid place-content-center rounded-[18px] border-2 border-dashed border-accent bg-accent-soft text-[16px] font-semibold text-accent">
            Solte o arquivo para enviar
          </div>
        )}
        {!title ? (
          <div className="m-auto max-w-xs p-8 text-center">
            <span className="mx-auto grid size-14 place-content-center rounded-2xl bg-accent-soft text-accent">
              <MessageCircle className="size-7" aria-hidden />
            </span>
            <p className="mt-4 text-[17px] font-semibold">Escolha uma conversa</p>
            <p className="mt-1 text-sm text-ink-2">Fale no grupo Geral, com a sua equipe ou com uma pessoa: texto, foto, áudio, arquivo ou figurinha.</p>
          </div>
        ) : (
          <>
            <header className="flex items-center gap-3 border-b border-line px-3 py-2.5 sm:px-5">
              <button onClick={() => open(null)} aria-label="Voltar para a lista" className="press grid size-9 cursor-pointer place-content-center rounded-full text-accent hover:bg-fill-2 lg:hidden">
                <ArrowLeft className="size-5" aria-hidden />
              </button>
              {room ? (
                <span className="grid size-10 shrink-0 place-content-center rounded-full bg-accent-soft text-accent">
                  <Users className="size-5" aria-hidden />
                </span>
              ) : (
                person && (
                  <button onClick={() => setProfile(person.id)} aria-label={`Ver o perfil de ${person.name}`} title="Ver o perfil" className="press shrink-0 cursor-pointer rounded-full">
                    <Avatar name={person.name} color={person.color} src={person.avatar} size={40} online={person.online} />
                  </button>
                )
              )}
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-[16px] font-semibold leading-tight">
                  {person ? (
                    <button onClick={() => setProfile(person.id)} title="Ver o perfil" className="min-w-0 cursor-pointer truncate hover:underline">
                      {title}
                    </button>
                  ) : (
                    <span className="truncate">{title}</span>
                  )}
                  {person?.elo !== undefined && <Elo i={person.elo} />}
                  {!!person?.streak && (
                    <span className="shrink-0 text-[12px] font-semibold tabular-nums text-warn-ink" title={`${person.streak} dias seguidos batendo a meta`}>
                      🔥{person.streak}
                    </span>
                  )}
                </p>
                <p className={cx("truncate text-[13px]", doing ? "font-medium text-accent" : "text-ink-3")} aria-live="polite">
                  {doing ?? (room ? `${room.members} pessoas` : person?.online ? "online agora" : `@${person?.username}`)}
                </p>
              </div>
              <button
                onClick={() => {
                  setSearching((s) => !s);
                  setQuery("");
                  setFound(null);
                }}
                aria-label="Buscar na conversa"
                aria-pressed={searching}
                title="Buscar na conversa"
                className={cx("press grid size-9 shrink-0 cursor-pointer place-content-center rounded-full hover:bg-fill-2", searching ? "bg-accent-soft text-accent" : "text-ink-2")}
              >
                <Search className="size-[18px]" aria-hidden />
              </button>
            </header>

            {searching && (
              <div className="border-b border-line bg-fill">
                <div className="p-2.5 sm:px-4">
                  <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar nesta conversa" aria-label="Buscar nesta conversa" className="field !h-10" />
                </div>
                {found && query.trim().length >= 2 && (
                  <ul className="scroll-thin max-h-56 overflow-y-auto px-2 pb-2">
                    {found.length === 0 && <li className="px-3 py-3 text-center text-sm text-ink-3">Nada encontrado.</li>}
                    {found.map((f) => (
                      <li key={f.id}>
                        <button onClick={() => jump(f.id)} className="block w-full cursor-pointer rounded-xl px-3 py-2 text-left hover:bg-fill-2">
                          <span className="flex items-baseline gap-2 text-[12px] text-ink-3">
                            <span className="font-semibold text-ink-2">{f.name}</span>
                            {new Date(f.at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                          </span>
                          <span className="line-clamp-2 break-words text-[14px]">{f.body}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}

            {pin && (
              <div className="flex items-center gap-2 border-b border-line bg-accent-soft px-3 py-1.5 sm:px-5">
                <Pin className="size-4 shrink-0 text-accent" aria-hidden />
                <button onClick={() => jump(pin.id)} className="min-w-0 flex-1 cursor-pointer truncate text-left text-[13px]" title="Ir para a mensagem fixada">
                  <span className="font-semibold">{pin.name.split(" ")[0]}:</span> {brief(pin.kind, pin.body)}
                </button>
                {canPin && (
                  <button onClick={() => void setPinned(null)} aria-label="Tirar a mensagem fixada" title="Desafixar" className="grid size-7 shrink-0 cursor-pointer place-content-center rounded-full text-ink-3 hover:bg-fill-2">
                    <X className="size-4" aria-hidden />
                  </button>
                )}
              </div>
            )}

            <div ref={scroller} className="scroll-thin min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-5">
              {!loaded ? (
                <p className="py-10 text-center text-sm text-ink-3">Carregando…</p>
              ) : msgs.length === 0 ? (
                <p className="py-10 text-center text-sm text-ink-3">Nenhuma mensagem ainda. {room ? "Comece a conversa do grupo." : `Diga oi para ${title.split(" ")[0]}.`}</p>
              ) : (
                <ul className="flex flex-col gap-1.5">
                  {msgs.map((m, i) => {
                    const newDay = i === 0 || new Date(msgs[i - 1].at).toDateString() !== new Date(m.at).toDateString();
                    const src = `/api/chat/media/${m.id}`;
                    const head = !!room && !m.mine && (newDay || msgs[i - 1].from_id !== m.from_id); // em grupo: quem está falando
                    const mine = byMsg.get(m.id) ?? [];
                    const link = m.kind === "text" && !m.deleted ? previewUrl(m.body) : null;
                    return (
                      <li key={m.id} className="contents">
                        {newDay && <p className="my-2 self-center rounded-full bg-fill-2 px-3 py-1 text-xs text-ink-3">{day(m.at)}</p>}
                        <div id={`msg-${m.id}`} className={cx("flex max-w-[86%] gap-2 rounded-2xl transition-colors duration-500 sm:max-w-[72%]", m.mine ? "self-end" : "self-start", flash === m.id && "bg-accent-soft")}>
                          {room && !m.mine && <span className="w-7 shrink-0 pt-5">{head && (
                              <button onClick={() => setProfile(m.from_id)} aria-label={`Ver o perfil de ${m.name}`} title="Ver o perfil" className="press cursor-pointer rounded-full">
                                <Avatar name={m.name} color={m.color} src={m.avatar} size={28} />
                              </button>
                            )}
                          </span>}
                          <div className={cx("group relative flex min-w-0 flex-col", m.mine ? "items-end" : "items-start")}>
                            {head && (
                              <button onClick={() => setProfile(m.from_id)} title="Ver o perfil" className="mb-0.5 cursor-pointer px-1 text-[12px] font-semibold hover:underline" style={{ color: `color-mix(in srgb, ${m.color} 55%, var(--ink))` }}>
                                {m.name}
                              </button>
                            )}
                            {m.reply && !m.deleted && (
                              <button onClick={() => jump(m.reply!.id)} className="mb-0.5 max-w-full cursor-pointer rounded-xl border-l-[3px] border-accent bg-fill px-2.5 py-1 text-left text-[12.5px] hover:bg-fill-2" title="Ir para a mensagem respondida">
                                <span className="block truncate font-semibold text-accent">{m.reply.name}</span>
                                <span className="block truncate text-ink-2">{brief(m.reply.kind, m.reply.body)}</span>
                              </button>
                            )}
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
                            ) : m.kind === "file" ? (
                              <a href={src} target="_blank" rel="noreferrer" className={cx("flex max-w-full items-center gap-3 rounded-[20px] px-3.5 py-2.5", m.mine ? "bg-accent text-on-accent" : "bg-fill-2")} title="Abrir ou baixar o arquivo">
                                <span className={cx("grid size-10 shrink-0 place-content-center rounded-xl", m.mine ? "bg-white/20" : "bg-accent-soft text-accent")}>
                                  <FileText className="size-5" aria-hidden />
                                </span>
                                <span className="min-w-0">
                                  <span className="block truncate text-[14.5px] font-semibold">{m.body ?? "Arquivo"}</span>
                                  <span className={cx("block text-[12px]", m.mine ? "text-on-accent/80" : "text-ink-3")}>
                                    {m.mime === "application/pdf" ? "PDF" : (m.body?.split(".").pop() ?? "arquivo").toUpperCase().slice(0, 6)} · {fileSize(m.size ?? 0)}
                                  </span>
                                </span>
                                <Download className="size-4 shrink-0 opacity-80" aria-hidden />
                              </a>
                            ) : (
                              <p className={cx("whitespace-pre-wrap break-words rounded-[20px] px-3.5 py-2 text-[15px] leading-snug", m.mine ? "bg-accent text-on-accent" : "bg-fill-2")}>{linkify(m.body ?? "")}</p>
                            )}
                            {link && <LinkPreview url={link} onShow={settle} />}
                            {mine.length > 0 && !m.deleted && (
                              <span className="mt-1 flex flex-wrap gap-1">
                                {mine.map((r) => (
                                  <button
                                    key={r.emoji}
                                    onClick={() => void react(m.id, r.emoji)}
                                    aria-pressed={r.mine}
                                    title={r.mine ? "Tirar a minha reação" : "Reagir também"}
                                    className={cx("flex h-6 cursor-pointer items-center gap-1 rounded-full border px-2 text-[12px] tabular-nums", r.mine ? "border-accent bg-accent-soft text-accent" : "border-line bg-fill hover:bg-fill-2")}
                                  >
                                    <span className="text-[13px]">{r.emoji}</span> {r.n}
                                  </button>
                                ))}
                              </span>
                            )}
                            {pick === m.id && (
                              <span className={cx("card absolute bottom-6 z-10 flex gap-0.5 rounded-full p-1 shadow-lg", m.mine ? "right-0" : "left-0")}>
                                {REACTIONS.map((e) => (
                                  <button key={e} onClick={() => void react(m.id, e)} aria-label={`Reagir com ${e}`} className="press grid size-8 cursor-pointer place-content-center rounded-full text-[18px] hover:bg-fill-2">
                                    {e}
                                  </button>
                                ))}
                              </span>
                            )}
                            <span className="mt-0.5 flex items-center gap-0.5 px-1 text-[11px] tabular-nums text-ink-3">
                              {!m.deleted && (
                                <span className={cx("flex items-center opacity-70 focus-within:opacity-100 lg:opacity-0 lg:group-hover:opacity-100", pick === m.id && "!opacity-100")}>
                                  <button
                                    onClick={() => {
                                      setReply(m);
                                      input.current?.focus();
                                    }}
                                    aria-label="Responder"
                                    title="Responder"
                                    className="cursor-pointer rounded-full p-1 hover:text-accent"
                                  >
                                    <Reply className="size-3.5" aria-hidden />
                                  </button>
                                  <button onClick={() => setPick((now) => (now === m.id ? null : m.id))} aria-label="Reagir" aria-expanded={pick === m.id} title="Reagir" className="cursor-pointer rounded-full p-1 hover:text-accent">
                                    <SmilePlus className="size-3.5" aria-hidden />
                                  </button>
                                  {canPin && (
                                    <button onClick={() => void setPinned(pin?.id === m.id ? null : m.id)} aria-label={pin?.id === m.id ? "Desafixar" : "Fixar no topo"} title={pin?.id === m.id ? "Desafixar" : "Fixar no topo"} className={cx("cursor-pointer rounded-full p-1 hover:text-accent", pin?.id === m.id && "text-accent")}>
                                      <Pin className="size-3.5" aria-hidden />
                                    </button>
                                  )}
                                  {m.mine && (
                                    <button
                                      onClick={() => {
                                        if (window.confirm("Apagar esta mensagem para todos da conversa?")) void removeMessage(m.id);
                                      }}
                                      aria-label="Apagar mensagem"
                                      title="Apagar mensagem"
                                      className="cursor-pointer rounded-full p-1 hover:text-bad"
                                    >
                                      <Trash2 className="size-3.5" aria-hidden />
                                    </button>
                                  )}
                                </span>
                              )}
                              <span className="ml-0.5">{clock(m.at)}</span>
                              {!room && m.mine && m.id === lastMine?.id && m.id <= seen && (
                                <>
                                  <CheckCheck className="size-3.5 text-accent" aria-hidden /> Visto
                                </>
                              )}
                            </span>
                          </div>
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

            {reply && recording === null && (
              <div className="flex items-center gap-2 border-t border-line bg-fill px-3 py-1.5 sm:px-5">
                <Reply className="size-4 shrink-0 text-accent" aria-hidden />
                <p className="min-w-0 flex-1 truncate text-[13px]">
                  <span className="font-semibold text-accent">Respondendo a {reply.mine ? "você" : reply.name.split(" ")[0]}:</span> <span className="text-ink-2">{brief(reply.kind, reply.body)}</span>
                </p>
                <button onClick={() => setReply(null)} aria-label="Cancelar a resposta" title="Cancelar" className="grid size-7 shrink-0 cursor-pointer place-content-center rounded-full text-ink-3 hover:bg-fill-2">
                  <X className="size-4" aria-hidden />
                </button>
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
                    className="hidden"
                    onChange={(e) => {
                      void sendFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  <button onClick={() => file.current?.click()} disabled={busy} aria-label="Enviar foto, áudio ou arquivo" title="Enviar foto, áudio ou arquivo (até 10 MB)" className="press grid size-11 shrink-0 cursor-pointer place-content-center rounded-full text-accent hover:bg-fill-2 disabled:opacity-40">
                    <Paperclip className="size-[21px]" aria-hidden />
                  </button>
                  <button onClick={() => togglePanel(panel ?? "stickers")} aria-label="Figurinhas e emojis" aria-expanded={panel !== null} title="Figurinhas e emojis" className={cx("press grid size-11 shrink-0 cursor-pointer place-content-center rounded-full hover:bg-fill-2", panel ? "bg-accent-soft text-accent" : "text-accent")}>
                    <Smile className="size-[22px]" aria-hidden />
                  </button>
                  <textarea
                    ref={input}
                    value={text}
                    onChange={(e) => {
                      setText(e.target.value);
                      typedAt.current = e.target.value.trim() ? Date.now() : 0;
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        sendText();
                      } else if (e.key === "Escape" && reply) setReply(null);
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
                    aria-label={`Mensagem para ${title}`}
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
      {profile && <MiniProfile id={profile} onClose={closeProfile} />}
    </div>
  );
}
