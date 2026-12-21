"use client";

import { useOptimistic, useTransition } from "react";
import { Lightbulb, LightbulbOff } from "lucide-react";
import { setWork } from "@/lib/actions";
import type { WorkState } from "@/lib/data";
import { since } from "@/lib/format";
import { play } from "@/lib/sound";
import { cx } from "./ui";

/**
 * A luz do painel: PDF ON = todo mundo pode trabalhar · PDF OFF = trabalho parado.
 * Fica no topo de todas as telas, para todo mundo. Só o admin tem o interruptor.
 */
export function WorkLight({ work, canSwitch }: { work: WorkState; canSwitch: boolean }) {
  const [on, setOn] = useOptimistic(work.on);
  const [pending, start] = useTransition();

  const flip = (next: boolean) =>
    start(async () => {
      setOn(next);
      play(next ? "send" : "bad");
      await setWork(next);
    });

  return (
    <section
      aria-label="Situação do trabalho"
      className={cx(
        "rise mb-4 flex items-center gap-4 rounded-[22px] border px-4 py-3.5 transition-colors duration-500 sm:px-5 sm:py-4",
        on ? "border-ok/40 bg-ok/12 shadow-[0_0_48px_-14px_var(--ok)]" : "border-line bg-fill-2",
      )}
    >
      <span
        className={cx(
          "grid size-12 shrink-0 place-content-center rounded-full transition-all duration-500 sm:size-14",
          on ? "bg-ok text-white shadow-[0_0_28px_2px_var(--ok)]" : "bg-fill text-ink-3",
        )}
        aria-hidden
      >
        {on ? <Lightbulb className="size-6 sm:size-7" /> : <LightbulbOff className="size-6 sm:size-7" />}
      </span>
      <div className="min-w-0 flex-1" role="status">
        <p className={cx("text-[22px] font-bold leading-tight tracking-tight sm:text-[26px]", on ? "text-ok-ink" : "text-ink-2")}>{on ? "PDF ON" : "PDF OFF"}</p>
        <p className="text-[13px] leading-snug text-ink-2 sm:text-[14px]">
          {on ? "Pode trabalhar." : "Trabalho parado. Aguarde a luz acender."}
          {work.by && work.s !== null && (
            <span className="text-ink-3">
              {" "}
              {work.on ? "Ligado" : "Desligado"} por {work.by} {since(work.s)}.
            </span>
          )}
        </p>
      </div>
      {canSwitch && (
        <label className="flex shrink-0 cursor-pointer flex-col items-center gap-1.5 pl-2 pr-1">
          <input
            type="checkbox"
            role="switch"
            className="switch scale-[1.3]"
            checked={on}
            disabled={pending}
            onChange={(e) => flip(e.target.checked)}
            aria-label={on ? "Desligar: PDF OFF, trabalho parado" : "Ligar: PDF ON, todo mundo pode trabalhar"}
          />
          <span className="text-[11px] font-medium text-ink-3">{on ? "Desligar" : "Ligar"}</span>
        </label>
      )}
    </section>
  );
}

/** Versão pequena para a barra de cima: aparece mesmo com a página rolada. */
export function WorkPill({ on }: { on: boolean }) {
  return (
    <span
      role="status"
      aria-label={on ? "PDF ON: pode trabalhar" : "PDF OFF: trabalho parado"}
      className={cx("chip !h-8 shrink-0 !px-2.5 !text-[12px] font-semibold", on ? "bg-ok/15 text-ok-ink" : "bg-fill-2 text-ink-3")}
    >
      <span className={cx("size-2 rounded-full", on ? "live-dot" : "bg-bar")} aria-hidden />
      <span className="max-sm:hidden">PDF</span> {on ? "ON" : "OFF"}
    </span>
  );
}
