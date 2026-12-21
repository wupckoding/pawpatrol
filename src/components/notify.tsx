"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Bell, BellRing, X } from "lucide-react";
import type { EventRow } from "@/lib/data";
import { eventText, since } from "@/lib/format";
import { play, setSound, soundOn } from "@/lib/sound";
import { EventIcon } from "./activity-list";
import { cx } from "./ui";

type Box = { unread: number; seen: number; last: number; items: EventRow[] };

/** Sino da barra superior: abre a lista de avisos e marca tudo como visto. */
export function NotifyBell({ me, isAdmin, unread, onSeen }: { me: string; isAdmin: boolean; unread: number; onSeen: () => void }) {
  const [open, setOpen] = useState(false);
  const [box, setBox] = useState<Box | null>(null);
  const [sound, setSoundState] = useState(true);
  const [perm, setPerm] = useState<string>("unsupported");
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = async () => {
    if (open) return setOpen(false);
    setOpen(true);
    setSoundState(soundOn());
    setPerm("Notification" in window ? Notification.permission : "unsupported");
    const res = await fetch("/api/notifications", { method: "POST" }).catch(() => null);
    if (res?.ok) {
      setBox((await res.json()) as Box);
      onSeen();
    }
  };

  return (
    <div ref={wrap} className="relative">
      <button
        onClick={toggle}
        aria-label={unread > 0 ? `Avisos: ${unread} novo${unread === 1 ? "" : "s"}` : "Avisos"}
        aria-expanded={open}
        title="Avisos"
        className={cx("press relative grid size-10 cursor-pointer place-content-center rounded-full hover:bg-fill-2", unread > 0 ? "text-accent" : "text-ink-2")}
      >
        {unread > 0 ? <BellRing className="size-5" aria-hidden /> : <Bell className="size-5" aria-hidden />}
        {unread > 0 && <span className="badge pop absolute -right-0.5 -top-0.5 !h-[18px] !min-w-[18px] !px-1 !text-[11px]">{unread > 99 ? "99+" : unread}</span>}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Avisos"
          className="glass-strong pop fixed inset-x-3 top-16 z-40 overflow-hidden rounded-[22px] border border-line shadow-2xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-12 sm:w-[380px]"
        >
          <header className="flex items-center border-b border-line px-5 py-3.5">
            <h2 className="text-[17px] font-semibold tracking-tight">Avisos</h2>
            <button onClick={() => setOpen(false)} aria-label="Fechar" className="press ml-auto grid size-8 cursor-pointer place-content-center rounded-full bg-fill-2 text-ink-2">
              <X className="size-4" aria-hidden />
            </button>
          </header>
          <div className="scroll-thin max-h-[min(60vh,420px)] overflow-y-auto">
            {box === null ? (
              <p className="px-5 py-8 text-center text-sm text-ink-3">Carregando…</p>
            ) : box.items.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-ink-3">Nenhum aviso por enquanto.</p>
            ) : (
              <ul className="divide-y divide-line">
                {box.items.map((e) => {
                  const { text, href } = eventText(e, me, isAdmin);
                  return (
                    <li key={e.id}>
                      <Link href={href} onClick={() => setOpen(false)} className={cx("flex items-center gap-3 px-5 py-3 hover:bg-fill", e.id > box.seen && "bg-accent-soft")}>
                        <EventIcon kind={e.kind} />
                        <span className="min-w-0 flex-1 text-[14px] leading-snug">{text}</span>
                        <span className="shrink-0 text-xs tabular-nums text-ink-3">{since(e.s)}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
          <footer className="space-y-3 border-t border-line px-5 py-3.5">
            <label className="flex cursor-pointer items-center gap-3 text-[15px]">
              Som dos avisos
              <input
                type="checkbox"
                className="switch ml-auto"
                checked={sound}
                onChange={(e) => {
                  setSound(e.target.checked);
                  setSoundState(e.target.checked);
                  if (e.target.checked) play("notify");
                }}
              />
            </label>
            {perm === "default" && (
              <button className="btn !h-10 w-full text-[14px]" onClick={async () => setPerm(await Notification.requestPermission())}>
                Avisar também com a aba em segundo plano
              </button>
            )}
            {perm === "granted" && <p className="text-[13px] text-ink-3">Avisos do sistema ligados: você é avisado mesmo com o painel em segundo plano.</p>}
            {perm === "denied" && <p className="text-[13px] text-ink-3">Os avisos do sistema estão bloqueados nas permissões do navegador para este site.</p>}
          </footer>
        </div>
      )}
    </div>
  );
}

export type Toast = { id: number; kind: string; text: string; href: string };

/** Avisos que acabaram de chegar, no canto da tela. Somem sozinhos. */
export function Toasts({ items, onClose }: { items: Toast[]; onClose: (id: number) => void }) {
  if (items.length === 0) return null;
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-3 top-[68px] z-40 flex flex-col items-end gap-2 sm:inset-x-auto sm:right-6 lg:top-20">
      {items.map((t) => (
        <div key={t.id} className="glass-strong slide-right pointer-events-auto flex w-full items-center gap-3 rounded-[18px] border border-line py-3 pl-4 pr-2 shadow-2xl sm:w-[360px]">
          <EventIcon kind={t.kind} />
          <Link href={t.href} onClick={() => onClose(t.id)} className="min-w-0 flex-1 text-[14px] font-medium leading-snug">
            {t.text}
          </Link>
          <button onClick={() => onClose(t.id)} aria-label="Fechar aviso" className="press grid size-8 shrink-0 cursor-pointer place-content-center rounded-full text-ink-3 hover:bg-fill-2">
            <X className="size-4" aria-hidden />
          </button>
        </div>
      ))}
    </div>
  );
}
