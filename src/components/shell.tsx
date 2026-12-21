"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Contact, FileText, LayoutGrid, Megaphone, MessageCircle, Link2, ListChecks, LogOut, Moon, PawPrint, Radio, Search, Send, ShieldCheck, Sun, Trophy, UserRound, Users, X } from "lucide-react";
import { findOwner, logout } from "@/lib/actions";
import type { ChatFresh, EventRow, LookupHit, Notice, WorkState } from "@/lib/data";
import { ago, eventText } from "@/lib/format";
import { play, unlockSound } from "@/lib/sound";
import { NotifyBell, Toasts, type Toast } from "./notify";
import { NoticeBanners } from "./notices";
import { WorkPill } from "./work-light";
import { Confetti } from "./confetti";
import { Avatar, StatusPill, cx } from "./ui";

type Me = { id: string; name: string; username: string; color: string; avatar: string | null; role: "admin" | "member" };
/** Contagens que viram bolinhas no menu, pela rota. */
type Badges = Record<string, number>;

const NAV = [
  { href: "/", label: "Início", Icon: LayoutGrid, admin: null },
  { href: "/links", label: "Meus links", Icon: ListChecks, admin: false },
  { href: "/ranking", label: "Ranking", Icon: Trophy, admin: null },
  { href: "/team", label: "Minha equipe", Icon: Users, admin: false },
  { href: "/people", label: "Time", Icon: Contact, admin: false },
  { href: "/admin/links", label: "Links", Icon: Link2, admin: true },
  { href: "/admin/team", label: "Equipe", Icon: Users, admin: true },
  { href: "/admin/activity", label: "Ao vivo", Icon: Radio, admin: true },
  { href: "/admin/audit", label: "Auditoria", Icon: ShieldCheck, admin: true },
  { href: "/avisos", label: "Avisos", Icon: Megaphone, admin: null },
  { href: "/pdfs", label: "PDFs", Icon: FileText, admin: null },
  { href: "/chat", label: "Chat", Icon: MessageCircle, admin: null },
  { href: "/settings", label: "Perfil", Icon: UserRound, admin: null },
] as const;

function useNav(role: Me["role"]) {
  const path = usePathname();
  return NAV.filter((n) => n.admin === null || n.admin === (role === "admin")).map((n) => ({
    ...n,
    active: n.href === "/" ? path === "/" : path.startsWith(n.href),
  }));
}

function Logo({ size = 40 }: { size?: number }) {
  return (
    <span
      className="grid shrink-0 place-content-center bg-gradient-to-b from-[#ffb340] to-[#ff5a3c] text-white shadow-[0_6px_16px_-6px_rgb(255_90_60/0.8)]"
      style={{ width: size, height: size, borderRadius: size * 0.28 }}
    >
      <PawPrint style={{ width: size * 0.5, height: size * 0.5 }} strokeWidth={2.4} aria-hidden />
    </span>
  );
}

/* ───────────── Tema claro / escuro ───────────── */

function ThemeToggle({ initial, compact }: { initial: "light" | "dark"; compact?: boolean }) {
  const [theme, setTheme] = useState(initial);
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    document.cookie = `pp_theme=${next}; path=/; max-age=31536000; samesite=lax`;
  };
  const Icon = theme === "dark" ? Moon : Sun;
  if (compact) {
    const label = theme === "dark" ? "Tema claro" : "Tema escuro";
    return (
      <button onClick={toggle} aria-label={label} title={label} className="press grid size-10 cursor-pointer place-content-center rounded-full text-ink-2 hover:bg-fill-2 hover:text-ink">
        <Icon className="size-5" aria-hidden />
      </button>
    );
  }
  return (
    <label className="flex h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-[15px] font-medium text-ink-2">
      <Icon className="size-[18px]" aria-hidden />
      Modo escuro
      <input type="checkbox" className="switch ml-auto scale-[0.82]" checked={theme === "dark"} onChange={toggle} />
    </label>
  );
}

/* ───────────── Barra lateral (computador) ───────────── */

function Sidebar({ me, theme, badges, telegram }: { me: Me; theme: "light" | "dark"; badges: Badges; telegram: string | null }) {
  const nav = useNav(me.role);
  return (
    <aside className="slide-right fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-line bg-sunken p-3 lg:flex">
      <Link href="/" className="press mb-5 flex items-center gap-3 rounded-2xl px-2 py-2">
        <Logo />
        <span>
          <span className="block text-[17px] font-semibold leading-tight tracking-tight">PawPatrol</span>
          <span className="block text-[13px] text-ink-3">{me.role === "admin" ? "Administração" : "Meu painel"}</span>
        </span>
      </Link>

      <nav aria-label="Navegação principal" className="flex-1 space-y-0.5">
        {nav.map(({ href, label, Icon, active }) => (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cx(
              "press flex h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-medium",
              active ? "bg-accent text-on-accent" : "text-ink hover:bg-fill-2",
            )}
          >
            <Icon className={cx("size-[19px]", active ? "text-on-accent" : "text-accent")} aria-hidden />
            {label}
            {badges[href] > 0 && <span className={cx("badge ml-auto", href === "/admin/activity" && "!bg-ok", active && "!bg-white/25")}>{badges[href] > 999 ? "999+" : badges[href]}</span>}
          </Link>
        ))}
      </nav>

      <div className="space-y-0.5 border-t border-line pt-2">
        {telegram && (
          <a href={telegram} target="_blank" rel="noreferrer" className="press mb-1 flex h-11 items-center gap-3 rounded-xl bg-[#229ED9]/15 px-3 text-[15px] font-semibold text-[#229ED9] hover:bg-[#229ED9]/25">
            <Send className="size-[18px]" aria-hidden />
            Grupo no Telegram
          </a>
        )}
        <ThemeToggle initial={theme} />
        <form action={logout}>
          <button className="press flex h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-[15px] font-medium text-bad-ink hover:bg-bad/12">
            <LogOut className="size-[18px]" aria-hidden />
            Sair
          </button>
        </form>
        <Link href="/settings" className="press mt-2 flex items-center gap-3 rounded-2xl bg-fill p-3 hover:bg-fill-2">
          <Avatar name={me.name} color={me.color} src={me.avatar} size={40} />
          <div className="min-w-0">
            <p className="truncate text-[15px] font-semibold leading-tight">{me.name}</p>
            <p className="truncate text-[13px] text-ink-3">@{me.username}</p>
          </div>
        </Link>
      </div>
    </aside>
  );
}

/* ───────────── Barra superior e barra inferior (celular) ───────────── */

function TopBar({ me, theme, onSearch, unread, onSeen, work }: { me: Me; theme: "light" | "dark"; onSearch?: () => void; unread: number; onSeen: () => void; work: WorkState }) {
  const mac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
  return (
    <header className="glass sticky top-0 z-20 flex h-14 items-center gap-2 border-b border-line px-4 sm:px-8 lg:h-16">
      <Link href="/" className="press flex items-center gap-2.5 lg:hidden">
        <Logo size={34} />
        <span className="text-[17px] font-semibold tracking-tight max-[430px]:hidden">PawPatrol</span>
      </Link>

      {onSearch && (
        <button
          onClick={onSearch}
          aria-label="De quem é o link? Abrir busca"
          className="press ml-auto flex h-10 cursor-pointer items-center gap-2 rounded-xl bg-fill-2 px-3 text-[15px] text-ink-3 hover:text-ink-2 sm:ml-0 sm:w-80"
        >
          <Search className="size-4 shrink-0" aria-hidden />
          <span className="hidden sm:inline">De quem é o link?</span>
          <kbd suppressHydrationWarning className="ml-auto hidden rounded-md bg-surface px-1.5 py-0.5 font-sans text-[11px] font-medium text-ink-2 sm:inline">
            {mac ? "⌘K" : "Ctrl K"}
          </kbd>
        </button>
      )}

      <div className={cx("flex items-center gap-1", onSearch ? "sm:ml-auto" : "ml-auto")}>
        <WorkPill work={work} canSwitch={me.role === "admin"} />
        <NotifyBell me={me.id} isAdmin={me.role === "admin"} unread={unread} onSeen={onSeen} />
        <div className="lg:hidden">
          <ThemeToggle initial={theme} compact />
        </div>
        <form action={logout} className="lg:hidden">
          <button aria-label="Sair" title="Sair" className="press grid size-10 cursor-pointer place-content-center rounded-full text-ink-2 hover:bg-bad/12 hover:text-bad-ink">
            <LogOut className="size-5" aria-hidden />
          </button>
        </form>
        <Link href="/settings" aria-label="Meu perfil" className="press ml-1 flex items-center gap-2.5 rounded-full p-1 hover:bg-fill-2 lg:pr-3.5">
          <Avatar name={me.name} color={me.color} src={me.avatar} size={34} />
          <span className="hidden max-w-40 truncate text-[15px] font-medium lg:block">{me.name}</span>
        </Link>
      </div>
    </header>
  );
}

function BottomNav({ role, badges, telegram }: { role: Me["role"]; badges: Badges; telegram: string | null }) {
  // No celular o Perfil fica na foto da barra de cima: sobra espaço para as outras abas.
  const nav = useNav(role).filter((n) => n.href !== "/settings");
  return (
    <nav aria-label="Navegação principal" className="glass slide-up fixed inset-x-0 bottom-0 z-30 flex overflow-x-auto border-t border-line pb-[env(safe-area-inset-bottom)] [scrollbar-width:none] lg:hidden">
      {nav.map(({ href, label, Icon, active }) => (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          className={cx("press relative flex h-[58px] min-w-[54px] flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium", active ? "text-accent" : "text-ink-3")}
        >
          <span className="relative">
            <Icon className="size-6" strokeWidth={active ? 2.4 : 2} aria-hidden />
            {badges[href] > 0 && <span className={cx("badge absolute -right-3 -top-1.5 !h-4 !min-w-4 !px-1 !text-[10px]", href === "/admin/activity" && "!bg-ok")}>{badges[href] > 99 ? "99+" : badges[href]}</span>}
          </span>
          <span className="max-w-full truncate px-0.5">{label}</span>
        </Link>
      ))}
      {telegram && (
        <a href={telegram} target="_blank" rel="noreferrer" className="press flex h-[58px] min-w-[54px] flex-1 flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#229ED9]">
          <Send className="size-6" aria-hidden />
          <span className="max-w-full truncate px-0.5">Telegram</span>
        </a>
      )}
    </nav>
  );
}

/* ───────────── Busca: de quem é este link? ───────────── */

const MATCH = {
  exact: { label: "Link exato", cls: "bg-ok/12 text-ok-ink" },
  similar: { label: "Mesmo endereço", cls: "bg-warn/15 text-warn-ink" },
  partial: { label: "Parecido", cls: "bg-fill-2 text-ink-2" },
} as const;

function Spotlight({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ for: string; hits: LookupHit[] } | null>(null);
  const [pending, start] = useTransition();
  const dialog = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const text = query.trim();
  // Só mostra resultados que pertencem ao texto que está no campo agora.
  const hits = result && result.for === text ? result.hits : null;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    input.current?.focus();
    return () => opener?.focus();
  }, []);

  useEffect(() => {
    if (text.length < 3) return;
    const t = setTimeout(() => start(async () => setResult({ for: text, hits: await findOwner(text) })), 220);
    return () => clearTimeout(t);
  }, [text]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") onClose();
    if (e.key !== "Tab") return;
    // Mantém o foco dentro do diálogo.
    const items = dialog.current?.querySelectorAll<HTMLElement>("input, button, a[href]");
    if (!items?.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    const from = e.shiftKey ? first : last;
    if (document.activeElement !== from) return;
    e.preventDefault();
    (e.shiftKey ? last : first).focus();
  };

  return (
    <div className="fade fixed inset-0 z-50 flex items-start justify-center bg-black/50 px-4 pt-[12vh]" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={dialog} role="dialog" aria-modal aria-label="De quem é este link?" onKeyDown={onKeyDown} className="glass alert-in w-full max-w-2xl overflow-hidden rounded-[22px] shadow-[0_30px_80px_-20px_rgb(0_0_0/0.7)] ring-1 ring-white/10">
        <div className="flex items-center gap-3 px-5">
          <Search className={cx("size-5 shrink-0", pending ? "animate-pulse text-accent" : "text-ink-3")} aria-hidden />
          <input
            ref={input}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cole o link para saber de quem ele é…"
            aria-label="Link para consultar"
            className="h-16 min-w-0 flex-1 bg-transparent text-base !outline-none placeholder:text-ink-3 sm:text-lg"
            autoComplete="off"
            spellCheck={false}
          />
          <button onClick={onClose} aria-label="Fechar busca" className="press grid size-10 cursor-pointer place-content-center rounded-full bg-fill-2 text-ink-2 hover:text-ink">
            <X className="size-5" aria-hidden />
          </button>
        </div>

        <div aria-live="polite">
          {hits && hits.length === 0 && (
            <p className="border-t border-line px-5 py-10 text-center text-sm text-ink-2">Nenhum funcionário tem esse link. Confira se o endereço está completo.</p>
          )}
          {hits && hits.length > 0 && (
            <ul className="scroll-thin max-h-[56vh] overflow-y-auto border-t border-line p-2">
              {hits.map((h, i) => (
                <li key={h.id} className="row-in" style={{ "--i": i } as React.CSSProperties}>
                  <Link
                    href={`/admin/links?q=${encodeURIComponent(h.url)}`}
                    onClick={onClose}
                    className="flex items-start gap-3 rounded-2xl p-3 transition-colors hover:bg-fill"
                  >
                    <Avatar name={h.owner_name} color={h.owner_color} src={h.owner_avatar} size={44} />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="text-[15px] font-semibold">{h.owner_name}</span>
                        <span className={cx("rounded-full px-2 py-0.5 text-[11px] font-semibold", MATCH[h.match].cls)}>{MATCH[h.match].label}</span>
                        {!h.owner_active && <span className="rounded-full bg-bad/12 px-2 py-0.5 text-[11px] font-semibold text-bad-ink">Conta desativada</span>}
                      </p>
                      <p className="text-[13px] text-ink-2">
                        {h.group_name}
                        {h.title ? ` · ${h.title}` : ""}
                      </p>
                      <p className="mt-0.5 break-all font-mono text-xs text-ink-3">{h.url}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      <StatusPill status={h.status} />
                      {h.checked_at && <span className="text-[11px] text-ink-3">{ago(h.checked_at)}</span>}
                    </div>
                  </Link>
                </li>
              ))}
              {hits.length >= 8 && <li className="px-3 py-2 text-center text-xs text-ink-3">Mostrando os 8 primeiros. Cole o endereço completo para refinar.</li>}
            </ul>
          )}
          {!hits && (
            <p className="border-t border-line px-5 py-3.5 text-[13px] text-ink-2">
              Mostra o funcionário e o grupo donos do link, mesmo sem http://, com www ou com parâmetros diferentes.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ───────────── Casca: junta tudo e registra a presença ───────────── */

export function Shell({
  me,
  theme,
  demo,
  badges: base = {},
  notices = [],
  work,
  children,
}: {
  me: Me;
  theme: "light" | "dark";
  demo: boolean;
  badges?: Badges;
  notices?: Notice[];
  work: WorkState;
  children: React.ReactNode;
}) {
  const [spot, setSpot] = useState(false);
  const [unread, setUnread] = useState(0);
  const [chat, setChat] = useState(base["/chat"] ?? 0);
  // O que a tela mostra agora, para o ping perceber quando o admin vira a luz.
  const workOn = useRef(work.on);
  useEffect(() => {
    workOn.current = work.on;
  }, [work.on]);
  const path = usePathname();
  // Na própria aba Avisos tudo já está sendo lido: o selo some na hora.
  const badges = { ...base, "/chat": chat, ...(path === "/avisos" ? { "/avisos": 0 } : {}) };
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [party, setParty] = useState(0);
  const router = useRouter();
  const isAdmin = me.role === "admin";

  useEffect(() => {
    if (!isAdmin) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSpot((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isAdmin]);

  // Presença: um ping a cada 20 s enquanto o painel está aberto, dizendo há quanto tempo a pessoa não mexe
  // (mouse, teclado, toque). Vale com a aba em segundo plano, porque verificar um link é feito em outro navegador.
  useEffect(() => {
    let last = Date.now();
    let since: number | null = null; // id do aviso mais novo já conhecido
    let chatSince: number | null = null; // id da mensagem de chat mais nova já conhecida
    const timers: ReturnType<typeof setTimeout>[] = [];
    const touch = (e: Event) => {
      if (!e.isTrusted) return;
      last = Date.now();
      if (e.type === "pointerdown" || e.type === "keydown") unlockSound();
    };
    const events = ["pointerdown", "pointermove", "keydown", "scroll", "focus"] as const;
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    const ping = async () => {
      const res = await fetch("/api/heartbeat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idle: Math.round((Date.now() - last) / 1000), since, chat: chatSince }),
      }).catch(() => null);
      if (res?.status === 401) return window.location.reload(); // sessão encerrada pelo admin
      if (!res?.ok) return;
      const box = (await res.json().catch(() => null)) as { unread: number; last: number; fresh: EventRow[]; chat: { unread: number; last: number; fresh: ChatFresh[] }; work: boolean } | null;
      if (!box) return;
      if (box.work !== workOn.current) {
        workOn.current = box.work;
        router.refresh(); // a luz mudou: mostra o estado novo na hora
      }
      const first = since === null;
      since = Math.max(since ?? 0, box.last);
      setUnread(box.unread);
      setChat(box.chat.unread);
      const talk = first ? [] : box.chat.fresh.filter((m) => m.id > (chatSince ?? 0));
      chatSince = Math.max(chatSince ?? 0, box.chat.last);
      if (first || (box.fresh.length === 0 && talk.length === 0)) return;
      // Chegou aviso ou mensagem: som, cartão na tela, aviso do sistema (se permitido) e dados atualizados.
      play("notify");
      // Conquista de quem está olhando a tela: confete.
      if (box.fresh.some((e) => e.actor_id === me.id && ["goal", "lead", "record", "medal", "elo"].includes(e.kind))) setParty((n) => n + 1);
      const fresh: Toast[] = [
        ...box.fresh.map((e) => ({ id: e.id, kind: e.kind as string, ...eventText(e, me.id, isAdmin) })),
        // ids de mensagens não podem colidir com os de avisos
        ...talk.map((m) => ({
          id: -m.id,
          kind: "chat",
          text: `${m.name}${m.room ? ` em ${m.room_name ?? "grupo"}` : ""}: ${m.kind === "image" ? "📷 Foto" : m.kind === "audio" ? "🎤 Áudio" : m.kind === "sticker" ? "Figurinha" : m.kind === "file" ? `📎 ${m.body ?? "Arquivo"}` : (m.body ?? "")}`,
          href: m.room ? `/chat?sala=${m.room}` : `/chat?com=${m.from_id}`,
        })),
      ];
      setToasts((t) => [...fresh.filter((f) => !t.some((x) => x.id === f.id)), ...t].slice(0, 3));
      timers.push(setTimeout(() => setToasts((t) => t.filter((x) => !fresh.some((f) => f.id === x.id))), 9000));
      if (document.hidden && "Notification" in window && Notification.permission === "granted") {
        for (const f of fresh) new Notification("PawPatrol", { body: f.text, icon: "/icon.svg", tag: `pp-${f.id}` });
      }
      if (box.fresh.length) router.refresh();
    };
    void ping();
    const t = setInterval(ping, 15_000);
    const now = () => void ping(); // a tela de chat pede uma contagem nova assim que lê as mensagens
    window.addEventListener("pp-ping", now);
    return () => {
      clearInterval(t);
      window.removeEventListener("pp-ping", now);
      timers.forEach(clearTimeout);
      events.forEach((e) => window.removeEventListener(e, touch));
    };
  }, [me.id, isAdmin, router]);

  return (
    <>
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-on-accent">
        Pular para o conteúdo
      </a>
      <Sidebar me={me} theme={theme} badges={badges} telegram={work.telegram} />
      <div className="lg:pl-[264px]">
        {demo && (
          <p className="bg-warn/15 px-4 py-2 text-center text-[13px] font-medium text-warn-ink">
            Modo demonstração: contas e dados de exemplo, com senhas públicas. Não use em produção.
          </p>
        )}
        <TopBar me={me} theme={theme} onSearch={isAdmin ? () => setSpot(true) : undefined} unread={unread} onSeen={() => setUnread(0)} work={work} />
        <main id="conteudo" className="mx-auto w-full max-w-[1280px] px-4 pb-28 pt-6 sm:px-8 sm:pt-8 lg:pb-12">
          <NoticeBanners notices={notices} canRemove={isAdmin} />
          {children}
        </main>
      </div>
      <BottomNav role={me.role} badges={badges} telegram={work.telegram} />
      {party > 0 && <Confetti key={party} />}
      <Toasts items={toasts} onClose={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
      {isAdmin && spot && <Spotlight onClose={() => setSpot(false)} />}
    </>
  );
}
