"use client";

import { useOptimistic, useTransition } from "react";
import { setWork } from "@/lib/actions";
import type { WorkState } from "@/lib/data";
import { since } from "@/lib/format";
import { play } from "@/lib/sound";
import { cx } from "./ui";

/**
 * A luz do painel, na barra de cima ao lado do nome, em todas as telas e para todo mundo:
 * PDF ON = pode trabalhar · PDF OFF = trabalho parado. Para o admin o selo é o próprio interruptor.
 */
export function WorkPill({ work, canSwitch }: { work: WorkState; canSwitch: boolean }) {
  const [on, setOn] = useOptimistic(work.on);
  const [pending, start] = useTransition();
  const who = work.by && work.s !== null ? ` ${work.on ? "Ligado" : "Desligado"} por ${work.by} ${since(work.s)}.` : "";
  const hint = (on ? "PDF ON: pode trabalhar." : "PDF OFF: trabalho parado.") + who;

  const look = cx(
    "flex h-9 shrink-0 items-center gap-2 rounded-full border px-3 text-[13px] font-bold tracking-tight transition-colors duration-300",
    on ? "border-ok/40 bg-ok/15 text-ok-ink shadow-[0_0_18px_-6px_var(--ok)]" : "border-line bg-fill-2 text-ink-3",
  );
  const label = (
    <>
      <span className={cx("size-2 shrink-0 rounded-full", on ? "live-dot" : "bg-bar")} aria-hidden />
      <span className="whitespace-nowrap">
        <span className="max-sm:hidden">PDF </span>
        {on ? "ON" : "OFF"}
      </span>
    </>
  );

  if (!canSwitch) {
    return (
      <span role="status" aria-label={hint} title={hint} className={look}>
        {label}
      </span>
    );
  }
  return (
    <label title={`${hint} Clique para ${on ? "desligar" : "ligar"}.`} className={cx(look, "press cursor-pointer sm:pr-1", pending && "opacity-70")}>
      {label}
      <input
        type="checkbox"
        role="switch"
        className="switch -my-1 origin-right scale-[0.62] max-sm:!hidden"
        style={{ marginLeft: -14 }}
        checked={on}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.checked;
          start(async () => {
            setOn(next);
            play(next ? "send" : "bad");
            await setWork(next);
          });
        }}
        aria-label={on ? "Desligar: PDF OFF, trabalho parado" : "Ligar: PDF ON, todo mundo pode trabalhar"}
      />
    </label>
  );
}
