"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Trophy, X } from "lucide-react";
import type { MiniProfile as Profile } from "@/app/api/profile/[id]/route";
import { ELOS, MEDALS } from "@/lib/medals";
import { EloEmblem, eloInk } from "./elo";
import { Avatar, cx } from "./ui";

const TIER = { bronze: "border-[#c98a4b]/50 bg-[#c98a4b]/12", silver: "border-[#aab4c2]/50 bg-[#aab4c2]/12", gold: "border-amber/60 bg-amber/15" } as const;
const n = (v: number) => v.toLocaleString("pt-BR");
const date = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("pt-BR", { day: "numeric", month: "short", timeZone: "UTC" });

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl bg-fill px-3 py-2.5">
      <p className="text-[11px] font-medium uppercase tracking-wide text-ink-3">{label}</p>
      <p className="text-[19px] font-bold leading-tight tabular-nums">{value}</p>
      {hint && <p className="text-[11.5px] leading-tight text-ink-3">{hint}</p>}
    </div>
  );
}

/** Popup com o mini perfil de uma pessoa: frase, elo, pontos, posição, sequência e insígnias. */
export function MiniProfile({ id, onClose }: { id: string; onClose: () => void }) {
  const [p, setP] = useState<Profile | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let stop = false;
    fetch(`/api/profile/${id}`, { cache: "no-store" })
      .then((r) => (r.ok ? (r.json() as Promise<Profile>) : null))
      .then((j) => {
        if (stop) return;
        if (j) setP(j);
        else setFailed(true);
      })
      .catch(() => !stop && setFailed(true));
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      stop = true;
      window.removeEventListener("keydown", onKey);
    };
  }, [id, onClose]);

  const s = p?.stats ?? null;
  const elo = s ? ELOS[s.elo] : null;
  const next = s && s.elo + 1 < ELOS.length ? ELOS[s.elo + 1] : null;
  const progress = s && elo ? (next ? Math.max(0, Math.min(100, Math.round(((s.points - elo.min) / (next.min - elo.min)) * 100))) : 100) : 0;
  const reviewed = s ? s.approved + s.rejected : 0;
  const mine = s ? MEDALS.filter((m) => s.medals.includes(m.code)) : [];

  return createPortal(
    <div className="fade fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-black/55 p-0 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal aria-label={p ? `Perfil de ${p.name}` : "Perfil"} className="card-pop sheet relative max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-[28px] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:rounded-[28px]">
        <button autoFocus onClick={onClose} aria-label="Fechar" className="absolute right-3 top-3 grid size-9 cursor-pointer place-content-center rounded-full text-ink-3 hover:bg-fill-2">
          <X className="size-5" aria-hidden />
        </button>
        {!p ? (
          <p className="py-14 text-center text-sm text-ink-3">{failed ? "Não consegui abrir este perfil." : "Carregando…"}</p>
        ) : (
          <>
            <div className="flex items-center gap-4 pr-9">
              <Avatar name={p.name} color={p.color} src={p.avatar} size={76} online={p.online} />
              <div className="min-w-0">
                <p className="truncate text-[20px] font-bold leading-tight">{p.name}</p>
                <p className="truncate text-[13px] text-ink-3">
                  @{p.username} · {p.role === "admin" ? "Administrador" : p.leader ? `Equipe de ${p.leader.split(" ")[0]}` : "Funcionário"}
                </p>
                <p className={cx("text-[12.5px]", p.online ? "font-medium text-ok-ink" : "text-ink-3")}>{p.online ? "online agora" : p.days > 0 ? `no painel há ${p.days} ${p.days === 1 ? "dia" : "dias"}` : "entrou hoje"}</p>
              </div>
            </div>

            {p.bio && <p className="mt-4 whitespace-pre-wrap break-words rounded-2xl border-l-[3px] border-accent bg-fill px-3.5 py-2.5 text-[14.5px] italic leading-snug">“{p.bio}”</p>}

            {!s || !elo ? (
              <p className="mt-4 rounded-2xl bg-fill px-3.5 py-3 text-[13.5px] text-ink-2">{p.role === "admin" ? "Administradores não disputam o ranking." : "Ainda sem números no ranking."}</p>
            ) : (
              <>
                <div className="mt-4 flex items-center gap-3 rounded-2xl border p-3" style={{ borderColor: `${elo.color}66`, background: `${elo.color}14` }}>
                  <EloEmblem i={s.elo} size={64} />
                  <div className="min-w-0 flex-1">
                    <p className="text-[17px] font-bold uppercase tracking-wide" style={{ color: eloInk(s!.elo) }}>
                      {elo.name}
                    </p>
                    <p className="text-[13px] tabular-nums text-ink-2">{n(s.points)} pontos</p>
                    <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-fill-2" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Progresso para o próximo elo">
                      <div className="h-full rounded-full" style={{ width: `${progress}%`, background: elo.color }} />
                    </div>
                    <p className="mt-1 text-[11.5px] tabular-nums text-ink-3">{next ? `${progress}% · faltam ${n(Math.max(0, next.min - s.points))} para ${next.name}` : "Elo máximo"}</p>
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <Stat label="Na semana" value={`${s.rank}º`} hint={`de ${s.of} · ${n(s.weekPoints)} pts`} />
                  <Stat label="Hoje" value={s.goal ? `${Math.min(999, Math.round((s.todayLinks / s.goal) * 100))}%` : n(s.todayLinks)} hint={s.goal ? `${n(s.todayLinks)} de ${n(s.goal)} links` : "links"} />
                  <Stat label="Sequência" value={`🔥 ${s.streak}`} hint={`recorde: ${s.bestStreak} ${s.bestStreak === 1 ? "dia" : "dias"}`} />
                  <Stat label="Links no total" value={n(s.links)} hint={s.best ? `melhor dia: ${n(s.best.links)} (${date(s.best.day)})` : undefined} />
                  <Stat label="Aprovação" value={reviewed ? `${Math.round((s.approved / reviewed) * 100)}%` : "—"} hint={reviewed ? `${n(s.approved)} de ${n(reviewed)} provas` : "sem provas avaliadas"} />
                  <Stat label="Títulos" value={`🏆 ${s.titles}`} hint="semanas em 1º lugar" />
                </div>

                <p className="mt-4 text-[12px] font-semibold uppercase tracking-wide text-ink-3">
                  Insígnias · {mine.length} de {MEDALS.length}
                </p>
                {mine.length === 0 ? (
                  <p className="mt-1.5 text-[13.5px] text-ink-3">Nenhuma insígnia ainda.</p>
                ) : (
                  <ul className="mt-2 flex flex-wrap gap-1.5">
                    {mine.map((m) => (
                      <li key={m.code} title={m.hint} className={cx("flex items-center gap-1.5 rounded-full border py-1 pl-2 pr-3 text-[12.5px] font-medium", TIER[m.tier])}>
                        <span className="text-[15px]" aria-hidden>
                          {m.icon}
                        </span>
                        {m.name}
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}

            <Link href="/ranking" className="btn mt-5 w-full justify-center gap-2">
              <Trophy className="size-4" aria-hidden /> Ver o ranking completo
            </Link>
          </>
        )}
      </div>
    </div>,
    document.body,
  );
}
