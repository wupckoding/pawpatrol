"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ChevronDown, Contact, Ellipsis, FileText, LayoutGrid, Megaphone, MessageCircle, Link2, ListChecks, LogOut, Moon, PawPrint, Radio, Search, Send, ShieldCheck, Sun, Trophy, Users, X } from "lucide-react";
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

/** `main` fica sempre à vista na barra do computador; o resto abre em "Mais". No celular cabem os 4 primeiros. */
const NAV = [
  { href: "/", label: "Início", Icon: LayoutGrid, admin: null, main: true },
  { href: "/links", label: "Meus links", Icon: ListChecks, admin: false, main: true },
  { href: "/admin/links", label: "Links", Icon: Link2, admin: true, main: true },
  { href: "/admin/activity", label: "Ao vivo", Icon: Radio, admin: true, main: true },
  { href: "/chat", label: "Chat", Icon: MessageCircle, admin: null, main: true },
  { href: "/ranking", label: "Ranking", Icon: Trophy, admin: null, main: true },
  { href: "/admin/team", label: "Equipe", Icon: Users, admin: true, main: true },
  { href: "/admin/audit", label: "Auditoria", Icon: ShieldCheck, admin: true, main: true },
  { href: "/team", label: "Minha equipe", Icon: Users, admin: false, main: true },
  { href: "/people", label: "Time", Icon: Contact, admin: false, main: false },
  { href: "/avisos", label: "Avisos", Icon: Megaphone, admin: null, main: false },
  { href: "/pdfs", label: "PDFs", Icon: FileText, admin: null, main: false },
] as const;

function useNav(role: Me["role"]) {
  const path = usePathname();
  return NAV.filter((n) => n.admin === null || n.admin === (role === "admin")).map((n) => ({
    ...n,
    active: n.href === "/" ? path === "/" : path.startsWith(n.href),
  }));
}
type NavItem = ReturnType<typeof useNav>[number];

const short = (n: number) => (n > 99 ? "99+" : n);
/** Contagem que pede uma ação sua vira bolinha laranja; as outras (estoque, online) ficam discretas. */
const quiet = (href: string) => href === "/admin/activity" || href === "/admin/links" || href === "/links";

function Logo({ size = 40 }: { size?: number }) {
  return (
    <span className="grid shrink-0 place-content-center rounded-full bg-accent text-on-accent" style={{ width: size, height: size }}>
      <PawPrint style={{ width: size * 0.5, height: size * 0.5 }} strokeWidth={2.2} aria-hidden />
    </span>
  );
}

/* ───────────── Tema claro / escuro ───────────── */

function ThemeToggle({ initial }: { initial: "light" | "dark" }) {
  // O menu monta e desmonta: o tema atual está no <html>, não no valor que veio do servidor.
  const [theme, setTheme] = useState(() => (typeof document === "undefined" ? initial : document.documentElement.dataset.theme === "dark" ? "dark" : "light"));
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.dataset.theme = next;
    document.cookie = `pp_theme=${next}; path=/; max-age=31536000; samesite=lax`;
  };
  const Icon = theme === "dark" ? Moon : Sun;
  return (
    <label className="flex h-11 cursor-pointer items-center gap-3 rounded-xl px-3 text-[15px] font-medium hover:bg-fill-2">
      <Icon className="size-[18px] text-ink-2" aria-hidden />
      Modo escuro
      <input type="checkbox" className="switch -mr-1 ml-auto scale-[0.8]" checked={theme === "dark"} onChange={toggle} />
    </label>
  );
}

/* ───────────── Menus que abrem da barra ───────────── */

function Menu({ label, button, className, children }: { label: string; button: React.ReactNode; className: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return (
    <div ref={box} className="relative">
      <button type="button" aria-label={label} title={label} aria-expanded={open} onClick={() => setOpen((v) => !v)} className={className}>
        {button}
      </button>
      {open && (
        // Escolher um link fecha o menu; trocar o tema não.
        <div className="card-pop pop absolute right-0 top-[calc(100%+10px)] z-40 w-60 origin-top-right rounded-[20px] p-1.5" onClick={(e) => (e.target as HTMLElement).closest("a") && setOpen(false)}>
          {children}
        </div>
      )}
    </div>
  );
}

const ROW = "flex h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-[15px] font-medium hover:bg-fill-2";

function MenuLink({ item: { href, label, Icon, active }, n }: { item: NavItem; n: number }) {
  return (
    <Link href={href} aria-current={active ? "page" : undefined} className={cx(ROW, active && "bg-fill-2")}>
      <Icon className="size-[18px] text-ink-2" aria-hidden />
      {label}
      {n > 0 && <span className="badge ml-auto">{short(n)}</span>}
    </Link>
  );
}

/** Conta: perfil, tema, Telegram e sair. */
function Account({ me, theme, telegram }: { me: Me; theme: "light" | "dark"; telegram: string | null }) {
  return (
    <>
      <Link href="/settings" className="flex items-center gap-3 rounded-xl p-2.5 hover:bg-fill-2">
        <Avatar name={me.name} color={me.color} src={me.avatar} size={40} />
        <span className="min-w-0">
          <span className="block truncate text-[15px] font-semibold leading-tight">{me.name}</span>
          <span className="block truncate text-[13px] text-ink-2">Ver meu perfil</span>
        </span>
      </Link>
      <div className="mx-2 my-1.5 h-px bg-line" />
      {telegram && (
        <a href={telegram} target="_blank" rel="noreferrer" className={ROW}>
          <Send className="size-[18px] text-ink-2" aria-hidden />
          Grupo no Telegram
        </a>
      )}
      <ThemeToggle initial={theme} />
      <form action={logout}>
        <button className={cx(ROW, "text-bad-ink")}>
          <LogOut className="size-[18px]" aria-hidden />
          Sair
        </button>
      </form>
    </>
  );
}

/* ───────────── Barra superior ───────────── */

function TopBar({ me, theme, badges, telegram, onSearch, unread, onSeen, work }: { me: Me; theme: "light" | "dark"; badges: Badges; telegram: string | null; onSearch?: () => void; unread: number; onSeen: () => void; work: WorkState }) {
  const nav = useNav(me.role);
  const more = nav.filter((n) => !n.main);
  const waiting = more.reduce((n, m) => n + (badges[m.href] ?? 0), 0);
  return (
    <header className="glass sticky top-0 z-30">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-3 px-4 sm:px-6 lg:h-[76px]">
        <Link href="/" aria-label="PawPatrol, início" className="press flex shrink-0 items-center gap-2.5 rounded-full">
          <Logo size={38} />
          <span className="text-[18px] font-semibold tracking-[-0.03em] max-sm:hidden lg:max-[1340px]:hidden">PawPatrol</span>
        </Link>

        <nav aria-label="Navegação principal" className="mx-auto hidden items-center gap-0.5 rounded-full bg-surface p-1 lg:flex">
          {nav
            .filter((n) => n.main)
            .map(({ href, label, Icon, active }) => (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cx("press flex h-10 items-center gap-2 rounded-full px-3.5 text-[14px] font-medium", active ? "bg-accent text-on-accent" : "text-ink-2 hover:bg-fill hover:text-ink")}
              >
                <Icon className="size-4 max-[1240px]:hidden" aria-hidden />
                {label}
                {badges[href] > 0 && <span className={cx("badge -mr-1", quiet(href) && (active ? "!bg-on-accent/20 !text-on-accent" : "!bg-fill-2 !text-ink"))}>{short(badges[href])}</span>}
              </Link>
            ))}
          <Menu
            label="Mais"
            className={cx("press flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[14px] font-medium", more.some((m) => m.active) ? "bg-accent text-on-accent" : "text-ink-2 hover:bg-fill hover:text-ink")}
            button={
              <>
                {more.find((m) => m.active)?.label ?? "Mais"}
                {waiting > 0 ? <span className="badge">{short(waiting)}</span> : <ChevronDown className="size-4" aria-hidden />}
              </>
            }
          >
            {more.map((m) => (
              <MenuLink key={m.href} item={m} n={badges[m.href] ?? 0} />
            ))}
          </Menu>
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 lg:ml-0">
          {onSearch && (
            <button onClick={onSearch} aria-label="De quem é o link? Abrir busca" title="De quem é o link? (Ctrl K)" className="press grid size-10 cursor-pointer place-content-center rounded-full bg-surface text-ink-2 hover:text-ink">
              <Search className="size-[18px]" aria-hidden />
            </button>
          )}
          <WorkPill work={work} canSwitch={me.role === "admin"} />
          <NotifyBell me={me.id} isAdmin={me.role === "admin"} unread={unread} onSeen={onSeen} />
          <Menu label="Minha conta" className="press flex cursor-pointer rounded-full" button={<Avatar name={me.name} color={me.color} src={me.avatar} size={40} />}>
            <Account me={me} theme={theme} telegram={telegram} />
          </Menu>
        </div>
      </div>
    </header>
  );
}

/* ───────────── Barra de baixo (celular) ───────────── */

function BottomNav({ role, badges }: { role: Me["role"]; badges: Badges }) {
  const [open, setOpen] = useState(false);
  const nav = useNav(role);
  const main = nav.slice(0, 4);
  const more = nav.slice(4);
  const waiting = more.reduce((n, m) => n + (quiet(m.href) ? 0 : (badges[m.href] ?? 0)), 0);
  const tab = "press relative flex h-[52px] min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-full text-[11px] font-medium";
  const dot = "badge absolute -right-3 -top-1.5 !h-4 !min-w-4 !px-1 !text-[10px]";
  return (
    <div className="lg:hidden">
      {open && (
        <div className="fade fixed inset-0 z-30 bg-black/40" onClick={() => setOpen(false)}>
          <div role="dialog" aria-label="Mais telas" className="card-pop sheet-in absolute inset-x-3 bottom-[calc(84px+env(safe-area-inset-bottom))] rounded-[24px] p-2">
            {more.map((m) => (
              <MenuLink key={m.href} item={m} n={badges[m.href] ?? 0} />
            ))}
          </div>
        </div>
      )}
      <nav aria-label="Navegação principal" className="slide-up fixed inset-x-3 bottom-[max(12px,env(safe-area-inset-bottom))] z-30 flex rounded-full bg-[#15191a] p-1.5 text-white/65 shadow-[0_16px_40px_-12px_rgb(0_0_0/0.5)] ring-1 ring-white/10">
        {main.map(({ href, label, Icon, active }) => (
          <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={active ? "page" : undefined} className={cx(tab, active && "bg-white text-[#15191a]")}>
            <span className="relative">
              <Icon className="size-5" aria-hidden />
              {badges[href] > 0 && <span className={cx(dot, quiet(href) && "!bg-[#5b6668]")}>{short(badges[href])}</span>}
            </span>
            <span className="max-w-full truncate px-1">{label}</span>
          </Link>
        ))}
        <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className={cx(tab, more.some((m) => m.active) && "bg-white text-[#15191a]")}>
          <span className="relative">
            <Ellipsis className="size-5" aria-hidden />
            {waiting > 0 && <span className={dot}>{short(waiting)}</span>}
          </span>
          Mais
        </button>
      </nav>
    </div>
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
      <div ref={dialog} role="dialog" aria-modal aria-label="De quem é este link?" onKeyDown={onKeyDown} className="card-pop alert-in w-full max-w-2xl overflow-hidden rounded-[22px]">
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
      <div>
        {demo && (
          <p className="bg-warn/15 px-4 py-2 text-center text-[13px] font-medium text-warn-ink">
            Modo demonstração: contas e dados de exemplo, com senhas públicas. Não use em produção.
          </p>
        )}
        <TopBar me={me} theme={theme} badges={badges} telegram={work.telegram} onSearch={isAdmin ? () => setSpot(true) : undefined} unread={unread} onSeen={() => setUnread(0)} work={work} />
        <main id="conteudo" className="mx-auto w-full max-w-[1440px] px-4 pb-28 pt-5 sm:px-6 sm:pt-7 lg:pb-10">
          <NoticeBanners notices={notices} canRemove={isAdmin} />
          {children}
        </main>
      </div>
      <BottomNav role={me.role} badges={badges} />
      {party > 0 && <Confetti key={party} />}
      <Toasts items={toasts} onClose={(id) => setToasts((t) => t.filter((x) => x.id !== id))} />
      {isAdmin && spot && <Spotlight onClose={() => setSpot(false)} />}
    </>
  );
}
