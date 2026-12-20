"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  Activity,
  LayoutGrid,
  Link2,
  ListChecks,
  LogOut,
  PawPrint,
  Search,
  Settings,
  Users,
  X,
} from "lucide-react";
import { findOwner, logout } from "@/lib/actions";
import type { LookupHit } from "@/lib/data";
import { ago, host } from "@/lib/format";
import { Avatar, StatusPill, cx } from "./ui";

type Me = { name: string; color: string; role: "admin" | "member" };

/* ───────────── Barra de menu ───────────── */

function Clock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const t = setInterval(tick, 15_000);
    return () => clearInterval(t);
  }, []);
  if (!now) return <span className="w-28" />;
  const date = now.toLocaleDateString("pt-BR", { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "");
  const time = now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return (
    <time className="hidden text-[13px] tabular-nums text-ink sm:block" dateTime={now.toISOString()}>
      {date} <span className="ml-1 font-medium">{time}</span>
    </time>
  );
}

export function MenuBar({ me, onSearch }: { me: Me; onSearch?: () => void }) {
  return (
    <header className="glass-thin menubar-in fixed inset-x-0 top-0 z-40 flex h-10 items-center gap-3 px-3 sm:px-4">
      <Link href="/" className="flex items-center gap-2 rounded-md px-1 text-[13px] font-semibold">
        <PawPrint className="size-4 text-amber" strokeWidth={2.4} aria-hidden />
        PawPatrol
      </Link>
      <span className="hidden text-[13px] text-ink-2 sm:block">{me.role === "admin" ? "Administração" : "Meu painel"}</span>
      <div className="ml-auto flex items-center gap-1 sm:gap-3">
        {onSearch && (
          <button
            onClick={onSearch}
            className="flex h-7 cursor-pointer items-center gap-2 rounded-md px-2 text-[13px] text-ink-2 transition-colors hover:bg-fill-2 hover:text-ink"
          >
            <Search className="size-3.5" aria-hidden />
            <span className="hidden sm:inline">De quem é o link?</span>
            <kbd className="hidden rounded border border-line bg-fill px-1 font-sans text-[11px] sm:inline">⌘K</kbd>
          </button>
        )}
        <Clock />
        <div className="flex items-center gap-2">
          <Avatar name={me.name} color={me.color} size={24} />
          <span className="hidden max-w-32 truncate text-[13px] font-medium md:block">{me.name}</span>
        </div>
        <form action={logout}>
          <button
            className="grid size-7 cursor-pointer place-content-center rounded-md text-ink-2 transition-colors hover:bg-fill-2 hover:text-ink"
            aria-label="Sair"
            title="Sair"
          >
            <LogOut className="size-4" aria-hidden />
          </button>
        </form>
      </div>
    </header>
  );
}

/* ───────────── Dock ───────────── */

const APPS = [
  { href: "/", label: "Início", Icon: LayoutGrid, bg: "from-[#5e5ce6] to-[#3634a3]", admin: null },
  { href: "/links", label: "Meus links", Icon: ListChecks, bg: "from-[#30d158] to-[#0e8a35]", admin: false },
  { href: "/admin/links", label: "Links", Icon: Link2, bg: "from-[#0a84ff] to-[#0055c4]", admin: true },
  { href: "/admin/team", label: "Equipe", Icon: Users, bg: "from-[#ff9f0a] to-[#d96a00]", admin: true },
  { href: "/admin/activity", label: "Atividade", Icon: Activity, bg: "from-[#ff375f] to-[#b8002e]", admin: true },
  { href: "/settings", label: "Ajustes", Icon: Settings, bg: "from-[#8e8e93] to-[#48484a]", admin: null },
] as const;

export function Dock({ role }: { role: Me["role"] }) {
  const path = usePathname();
  const [bouncing, setBouncing] = useState<string | null>(null);
  const apps = APPS.filter((a) => a.admin === null || a.admin === (role === "admin"));
  return (
    <nav
      aria-label="Navegação principal"
      className="glass dock-in fixed bottom-3 left-1/2 z-40 flex -translate-x-1/2 items-end gap-2 rounded-[22px] px-2.5 pb-2 pt-2.5"
    >
      {apps.map(({ href, label, Icon, bg }) => {
        const active = href === "/" ? path === "/" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-label={label}
            aria-current={active ? "page" : undefined}
            onClick={() => setBouncing(href)}
            className="dock-item relative flex flex-col items-center"
          >
            <span className="dock-tip glass absolute -top-10 whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-medium">
              {label}
            </span>
            <span
              onAnimationEnd={() => setBouncing(null)}
              className={cx(
                bouncing === href && "dock-bounce",
                "grid size-12 place-content-center rounded-[14px] bg-gradient-to-b text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.35),0_6px_14px_-4px_rgb(0_0_0/0.6)]",
                bg,
              )}
            >
              <Icon className="size-6" strokeWidth={2} aria-hidden />
            </span>
            <span className={cx("mt-1 size-1 rounded-full transition-all duration-300", active ? "scale-100 bg-white/80" : "scale-0 bg-transparent")} />
          </Link>
        );
      })}
    </nav>
  );
}

/* ───────────── Spotlight: de quem é este link? ───────────── */

export function Spotlight({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const [found, setHits] = useState<LookupHit[] | null>(null);
  const hits = query.trim().length >= 2 ? found : null;
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const seq = useRef(0);

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) return;
    const id = ++seq.current;
    const t = setTimeout(() => {
      start(async () => {
        const res = await findOwner(text);
        if (id === seq.current) setHits(res);
      });
    }, 220);
    return () => clearTimeout(t);
  }, [query]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 px-4 pt-[14vh]"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <div role="dialog" aria-modal aria-label="De quem é este link?" className="glass pop w-full max-w-xl overflow-hidden rounded-2xl !bg-[rgb(26_26_36/0.94)]">
        <div className="flex items-center gap-3 px-4">
          <Search className={cx("size-5 shrink-0", pending ? "animate-pulse text-accent" : "text-ink-2")} aria-hidden />
          <input
            ref={input}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && onClose()}
            placeholder="Cole o link para saber de quem ele é…"
            aria-label="Link para consultar"
            className="h-14 flex-1 bg-transparent text-lg outline-none placeholder:text-ink-3"
            autoComplete="off"
            spellCheck={false}
          />
          <button onClick={onClose} aria-label="Fechar" className="grid size-8 cursor-pointer place-content-center rounded-lg text-ink-2 hover:bg-fill-2">
            <X className="size-4" aria-hidden />
          </button>
        </div>
        {hits && (
          <ul className="scroll-thin max-h-[52vh] overflow-y-auto border-t border-line p-2">
            {hits.length === 0 && (
              <li className="px-3 py-8 text-center text-sm text-ink-2">
                Nenhum funcionário tem esse link. Confira se o endereço está completo.
              </li>
            )}
            {hits.map((h, i) => (
              <li key={h.id} className="row-in flex items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-fill" style={{ "--i": i } as React.CSSProperties}>
                <Avatar name={h.owner_name} color={h.owner_color} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm">
                    <span className="font-semibold">{h.owner_name}</span>
                    <span className="text-ink-2"> · grupo {h.group_name}</span>
                    {h.exact && (
                      <span className="ml-2 rounded-full bg-accent/20 px-1.5 py-0.5 text-[10px] font-semibold text-[#6cb6ff]">
                        LINK EXATO
                      </span>
                    )}
                  </p>
                  <p className="truncate font-mono text-xs text-ink-2">{h.title ? `${h.title} — ${host(h.url)}` : h.url}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <StatusPill status={h.status} />
                  {h.checked_at && <span className="text-[11px] text-ink-3">visto {ago(h.checked_at)}</span>}
                </div>
              </li>
            ))}
          </ul>
        )}
        {!hits && (
          <p className="border-t border-line px-4 py-3 text-xs text-ink-2">
            Mostra o funcionário e o grupo donos do link, mesmo sem http:// ou com www.
          </p>
        )}
      </div>
    </div>
  );
}

/* ───────────── Casca: barra de menu + dock + spotlight + presença ───────────── */

export function Shell({ me, children }: { me: Me; children: React.ReactNode }) {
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

  // Presença: 1 ping por minuto, só com a aba visível e uso nos últimos 5 minutos.
  useEffect(() => {
    let last = Date.now();
    const touch = () => (last = Date.now());
    const events = ["pointerdown", "pointermove", "keydown", "scroll"] as const;
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    const ping = () => {
      if (document.visibilityState === "visible" && Date.now() - last < 5 * 60_000) {
        fetch("/api/heartbeat", { method: "POST" }).catch(() => {});
      }
    };
    ping();
    const t = setInterval(ping, 60_000);
    return () => {
      clearInterval(t);
      events.forEach((e) => window.removeEventListener(e, touch));
    };
  }, []);

  return (
    <>
      <MenuBar me={me} onSearch={isAdmin ? () => setSpot(true) : undefined} />
      <main className="mx-auto w-full max-w-6xl px-3 pb-28 pt-14 sm:px-6 sm:pt-16">{children}</main>
      <Dock role={me.role} />
      {isAdmin && <Spotlight open={spot} onClose={() => setSpot(false)} />}
    </>
  );
}
