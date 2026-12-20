"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { Activity, LayoutGrid, Link2, ListChecks, LogOut, Moon, PawPrint, Search, Settings, ShieldCheck, Sun, Users, X } from "lucide-react";
import { findOwner, logout } from "@/lib/actions";
import type { LookupHit } from "@/lib/data";
import { ago } from "@/lib/format";
import { Avatar, StatusPill, cx } from "./ui";
import { LiveClock } from "./fx";

type Me = { name: string; username: string; color: string; role: "admin" | "member" };

const NAV = [
  { href: "/", label: "Início", Icon: LayoutGrid, admin: null },
  { href: "/links", label: "Meus links", Icon: ListChecks, admin: false },
  { href: "/team", label: "Minha equipe", Icon: Users, admin: false },
  { href: "/admin/links", label: "Links", Icon: Link2, admin: true },
  { href: "/admin/team", label: "Equipe", Icon: Users, admin: true },
  { href: "/admin/activity", label: "Atividade", Icon: Activity, admin: true },
  { href: "/admin/audit", label: "Auditoria", Icon: ShieldCheck, admin: true },
  { href: "/settings", label: "Ajustes", Icon: Settings, admin: null },
] as const;

function useNav(role: Me["role"]) {
  const path = usePathname();
  return NAV.filter((n) => n.admin === null || n.admin === (role === "admin")).map((n) => ({
    ...n,
    active: n.href === "/" ? path === "/" : path.startsWith(n.href),
  }));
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
  const Icon = theme === "dark" ? Sun : Moon;
  const label = theme === "dark" ? "Tema claro" : "Tema escuro";
  if (compact) {
    return (
      <button onClick={toggle} aria-label={label} title={label} className="grid size-11 cursor-pointer place-content-center rounded-xl text-ink-2 transition-colors hover:bg-fill-2 hover:text-ink">
        <Icon className="size-5" aria-hidden />
      </button>
    );
  }
  return (
    <button onClick={toggle} className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-medium text-ink-2 transition-colors hover:bg-fill hover:text-ink">
      <Icon className="size-[18px]" aria-hidden />
      {label}
    </button>
  );
}

/* ───────────── Barra lateral (computador) ───────────── */

function Sidebar({ me, theme }: { me: Me; theme: "light" | "dark" }) {
  const nav = useNav(me.role);
  return (
    <aside className="slide-right fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line bg-surface p-4 lg:flex">
      <Link href="/" className="mb-6 flex items-center gap-3 rounded-xl px-2 py-1.5">
        <span className="relative grid size-10 place-content-center rounded-2xl bg-gradient-to-br from-[#ffb340] to-[#ff5a3c] text-white shadow-[0_8px_18px_-6px_rgb(255_90_60/0.7)]">
          <svg viewBox="0 0 100 100" className="absolute -inset-1.5" aria-hidden>
            <circle cx="50" cy="50" r="48" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeDasharray="50 252" className="spin-slow" style={{ "--spin": "5s" } as React.CSSProperties} />
          </svg>
          <PawPrint className="size-5" strokeWidth={2.4} aria-hidden />
        </span>
        <span>
          <span className="block text-base font-semibold leading-tight tracking-tight">PawPatrol</span>
          <span className="block text-xs text-ink-3">{me.role === "admin" ? "Administração" : "Meu painel"}</span>
        </span>
      </Link>

      <nav aria-label="Navegação principal" className="flex-1 space-y-1">
        {nav.map(({ href, label, Icon, active }) => (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cx(
              "group relative flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors",
              active ? "bg-accent-soft text-accent-ink ring-1 ring-accent/20" : "text-ink-2 hover:translate-x-1 hover:bg-fill hover:text-ink",
              "transition-transform duration-300",
            )}
          >
            <span className={cx("neon-box absolute left-0 top-1/2 h-5 w-1 -translate-y-1/2 rounded-full bg-accent transition-transform duration-300", active ? "scale-y-100" : "scale-y-0")} />
            <Icon className="size-[18px] transition-transform duration-300 group-hover:scale-110" aria-hidden />
            {label}
          </Link>
        ))}
      </nav>

      <div className="space-y-1 border-t border-line pt-3">
        <ThemeToggle initial={theme} />
        <form action={logout}>
          <button className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-medium text-ink-2 transition-colors hover:bg-bad/10 hover:text-bad-ink">
            <LogOut className="size-[18px]" aria-hidden />
            Sair
          </button>
        </form>
        <div className="mt-2 flex items-center gap-3 rounded-2xl bg-fill p-3">
          <Avatar name={me.name} color={me.color} size={36} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{me.name}</p>
            <p className="truncate text-xs text-ink-3">@{me.username}</p>
          </div>
        </div>
      </div>
    </aside>
  );
}

/* ───────────── Barra superior e barra inferior (celular) ───────────── */

function TopBar({ me, theme, onSearch }: { me: Me; theme: "light" | "dark"; onSearch?: () => void }) {
  const mac = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
  return (
    <header className="sticky top-0 z-20 flex h-16 items-center gap-2 border-b border-line bg-bg/85 px-4 backdrop-blur-md sm:px-8">
      <Link href="/" className="flex items-center gap-2 lg:hidden">
        <span className="grid size-9 place-content-center rounded-xl bg-gradient-to-br from-[#ffb340] to-[#ff5a3c] text-white">
          <PawPrint className="size-[18px]" strokeWidth={2.4} aria-hidden />
        </span>
        <span className="text-base font-semibold tracking-tight">PawPatrol</span>
      </Link>

      {onSearch && (
        <button
          onClick={onSearch}
          aria-label="De quem é o link? Abrir busca"
          className="ml-auto flex h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-line bg-surface px-3 text-sm text-ink-2 transition-all hover:border-line-2 hover:text-ink sm:ml-0 sm:w-80"
        >
          <Search className="size-4 shrink-0" aria-hidden />
          <span className="hidden sm:inline">De quem é o link?</span>
          <kbd suppressHydrationWarning className="ml-auto hidden rounded-md border border-line bg-fill px-1.5 py-0.5 font-sans text-[11px] font-medium sm:inline">
            {mac ? "⌘K" : "Ctrl K"}
          </kbd>
        </button>
      )}

      <div className={cx("flex items-center gap-1", onSearch ? "sm:ml-auto" : "ml-auto")}>
        <LiveClock />
        <div className="lg:hidden">
          <ThemeToggle initial={theme} compact />
        </div>
        <form action={logout} className="lg:hidden">
          <button aria-label="Sair" title="Sair" className="grid size-11 cursor-pointer place-content-center rounded-xl text-ink-2 transition-colors hover:bg-bad/10 hover:text-bad-ink">
            <LogOut className="size-5" aria-hidden />
          </button>
        </form>
        <Link href="/settings" className="ml-1 hidden items-center gap-2.5 rounded-xl py-1 pl-1 pr-3 transition-colors hover:bg-fill lg:flex">
          <Avatar name={me.name} color={me.color} size={34} />
          <span className="max-w-40 truncate text-sm font-medium">{me.name}</span>
        </Link>
      </div>
    </header>
  );
}

function BottomNav({ role }: { role: Me["role"] }) {
  const nav = useNav(role);
  return (
    <nav aria-label="Navegação principal" className="slide-up fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
      {nav.map(({ href, label, Icon, active }) => (
        <Link
          key={href}
          href={href}
          aria-current={active ? "page" : undefined}
          className={cx("relative flex h-16 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors", active ? "text-accent-ink" : "text-ink-3")}
        >
          <span className={cx("absolute top-0 h-1 w-8 rounded-b-full bg-accent transition-transform duration-300", active ? "scale-x-100" : "scale-x-0")} />
          <Icon className={cx("size-5 transition-transform duration-300", active && "-translate-y-0.5 scale-110")} aria-hidden />
          {label}
        </Link>
      ))}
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
    <div className="fade fixed inset-0 z-50 flex items-start justify-center bg-black/40 px-4 pt-[12vh] backdrop-blur-sm" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={dialog} role="dialog" aria-modal aria-label="De quem é este link?" onKeyDown={onKeyDown} className="card-pop pop w-full max-w-2xl overflow-hidden rounded-3xl">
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
          <button onClick={onClose} aria-label="Fechar busca" className="grid size-11 cursor-pointer place-content-center rounded-xl text-ink-2 hover:bg-fill-2">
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
                    <Avatar name={h.owner_name} color={h.owner_color} size={44} />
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

export function Shell({ me, theme, demo, children }: { me: Me; theme: "light" | "dark"; demo: boolean; children: React.ReactNode }) {
  const [spot, setSpot] = useState(false);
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

  // Presença: 1 ping por minuto enquanto houve uso (mouse, teclado, toque) nos últimos 5 minutos.
  // Vale mesmo com a aba em segundo plano, porque verificar um link é feito em outra aba.
  useEffect(() => {
    let last = Date.now();
    const touch = (e: Event) => {
      if (e.isTrusted) last = Date.now();
    };
    const events = ["pointerdown", "pointermove", "keydown", "scroll", "focus"] as const;
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    const ping = async () => {
      if (Date.now() - last > 5 * 60_000) return;
      const res = await fetch("/api/heartbeat", { method: "POST" }).catch(() => null);
      if (res?.status === 401) window.location.reload(); // sessão encerrada pelo admin
    };
    const t = setInterval(ping, 60_000);
    return () => {
      clearInterval(t);
      events.forEach((e) => window.removeEventListener(e, touch));
    };
  }, []);

  return (
    <>
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-accent focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-on-accent">
        Pular para o conteúdo
      </a>
      <Sidebar me={me} theme={theme} />
      <div className="lg:pl-64">
        {demo && (
          <p className="bg-warn/20 px-4 py-2 text-center text-xs font-medium text-warn-ink">
            Modo demonstração: contas e dados de exemplo, com senhas públicas. Não use em produção.
          </p>
        )}
        <TopBar me={me} theme={theme} onSearch={isAdmin ? () => setSpot(true) : undefined} />
        <main id="conteudo" className="mx-auto w-full max-w-[1280px] px-4 pb-28 pt-6 sm:px-8 sm:pt-8 lg:pb-12">
          {children}
        </main>
      </div>
      <BottomNav role={me.role} />
      {isAdmin && spot && <Spotlight onClose={() => setSpot(false)} />}
    </>
  );
}
