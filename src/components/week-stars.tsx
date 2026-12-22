"use client";

import { useCallback, useState } from "react";
import { Crown, Flame, TrendingUp, Zap } from "lucide-react";
import type { Star } from "@/lib/stars";
import { MiniProfile } from "./mini-profile";
import { Avatar } from "./ui";

const LOOK = {
  best: { label: "Melhor da semana", icon: Crown },
  climb: { label: "Quem mais subiu", icon: TrendingUp },
  today: { label: "Destaque de hoje", icon: Zap },
  streak: { label: "Maior sequência", icon: Flame },
} as const;

/** Card "Destaques da semana": três pessoas com foto; clicar abre o mini perfil. */
export function WeekStars({ stars, me, i = 0 }: { stars: Star[]; me?: string; i?: number }) {
  const [open, setOpen] = useState<string | null>(null);
  const close = useCallback(() => setOpen(null), []);

  return (
    <section className="card rise rounded-[22px] p-5" style={{ "--i": i } as React.CSSProperties} aria-label="Destaques da semana">
      <h2 className="mb-4 text-[17px] font-semibold tracking-tight">Destaques da semana</h2>
      {stars.length === 0 ? (
        <p className="py-4 text-center text-[14px] text-ink-2">A semana está só começando. O primeiro a pontuar aparece aqui.</p>
      ) : (
        <ul className="grid gap-2.5 md:grid-cols-3">
          {stars.map((s) => {
            const look = LOOK[s.kind];
            const Icon = look.icon;
            return (
              <li key={s.kind} className="min-w-0">
                <button
                  type="button"
                  onClick={() => setOpen(s.id)}
                  className={"press flex h-full w-full cursor-pointer items-center gap-3.5 rounded-2xl bg-fill p-3.5 text-left hover:bg-fill-2"}
                  aria-label={`${look.label}: ${s.name}, ${s.value}. Abrir perfil`}
                >
                  <Avatar name={s.name} color={s.color} src={s.avatar} size={56} online={s.online} />
                  <span className="min-w-0 flex-1">
                    <span className={"flex items-center gap-1.5 text-[13px] text-ink-2"}>
                      <Icon className="size-3.5 shrink-0" aria-hidden />
                      {look.label}
                    </span>
                    <span className="block truncate text-[17px] font-semibold tracking-tight">
                      {s.name.split(" ").slice(0, 2).join(" ")}
                      {s.id === me && <span className="font-normal text-ink-3"> (você)</span>}
                    </span>
                    <span className="block text-[13px] text-ink-2">
                      <strong className="font-bold tabular-nums text-ink">{s.value}</strong> · {s.hint}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {open && <MiniProfile id={open} onClose={close} />}
    </section>
  );
}
