"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import type { DayPlan } from "@/lib/data";
import { Avatar, cx } from "./ui";

const clock = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/**
 * O dia em linha do tempo: uma faixa por pessoa e um bloco para cada período de trabalho, com os links verificados.
 * O traço laranja é agora. Com `solo` mostra uma pessoa só, sem a coluna de nomes.
 */
export function DayLine({ plan, linked, solo }: { plan: DayPlan; linked?: boolean; solo?: boolean }) {
  const [extra, setExtra] = useState(0); // minutos que passaram com a tela aberta
  const box = useRef<HTMLDivElement>(null);
  const nowMark = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const start = Date.now();
    const t = setInterval(() => setExtra(Math.floor((Date.now() - start) / 60_000)), 20_000);
    return () => clearInterval(t);
  }, [plan]);
  // Em tela estreita a linha rola de lado: começa mostrando o "agora".
  useEffect(() => {
    const el = box.current;
    if (el && nowMark.current) el.scrollLeft = nowMark.current.offsetLeft - el.clientWidth * 0.6;
  }, []);

  const now = Math.min(1440, plan.now + extra);
  const all = plan.lanes.flatMap((l) => l.stints);
  const open = Math.max(0, Math.floor(Math.min(8 * 60, now, ...all.map((s) => s.from)) / 60));
  const close = Math.min(24, Math.max(open + 10, 19, Math.ceil((now + 30) / 60), ...all.map((s) => Math.ceil(s.to / 60))));
  const span = (close - open) * 60;
  const at = (m: number) => ((m - open * 60) / span) * 100;
  const hours = Array.from({ length: close - open + 1 }, (_, i) => open + i);

  return (
    <div ref={box} className="scroll-thin overflow-x-auto pb-1 pt-1">
      <div className={cx("relative grid", solo ? "min-w-[560px] grid-cols-1" : "min-w-[760px] grid-cols-[168px_minmax(0,1fr)]")}>
        {!solo && <span className="sticky left-0 z-20 bg-surface" />}
        <div className="relative mx-4 h-7 text-[12px] tabular-nums text-ink-3" aria-hidden>
          {hours.map((h) => (
            <span key={h} className={cx("absolute -translate-x-1/2", Math.abs(h * 60 - now) < 34 && "opacity-0")} style={{ left: `${at(h * 60)}%` }}>
              {h}h
            </span>
          ))}
          <span ref={nowMark} className="absolute -top-0.5 z-10 -translate-x-1/2 rounded-full bg-signal px-2 py-0.5 text-[11.5px] font-semibold text-white" style={{ left: `${at(now)}%` }}>
            {clock(now)}
          </span>
        </div>

        {plan.lanes.map((p, row) => {
          const hit = plan.goal > 0 && p.links >= plan.goal;
          const who = (
            <>
              <Avatar name={p.name} color={p.color} src={p.avatar} size={34} online={p.online} />
              <span className="min-w-0">
                <span className="block truncate text-[14px] font-semibold leading-tight">{p.name.split(" ").slice(0, 2).join(" ")}</span>
                <span className="flex items-center gap-1 text-[12.5px] tabular-nums text-ink-3">
                  {p.links}
                  {plan.goal > 0 ? ` de ${plan.goal}` : p.links === 1 ? " link" : " links"}
                  {hit && <Check className="size-3.5 text-ok-ink" strokeWidth={3} aria-label="meta batida" />}
                </span>
              </span>
            </>
          );
          return (
            <div key={p.id} className="contents">
              {!solo &&
                (linked ? (
                  <Link href={`/admin/team/${p.id}`} className="sticky left-0 z-20 flex h-[54px] items-center gap-2.5 bg-surface pr-2 hover:underline">
                    {who}
                  </Link>
                ) : (
                  <span className="sticky left-0 z-20 flex h-[54px] items-center gap-2.5 bg-surface pr-2">{who}</span>
                ))}
              <div className={cx("relative px-4", solo ? "h-20" : "h-[54px]")}>
                <div className="relative h-full">
                  {hours.map((h) => (
                    <span key={h} className="absolute inset-y-0 w-px bg-line" style={{ left: `${at(h * 60)}%` }} aria-hidden />
                  ))}
                  <span className="absolute inset-x-0 top-1/2 h-px bg-line" aria-hidden />
                  {p.stints.map((s, i) => {
                    const live = now - s.to < 15;
                    const wide = s.to - s.from >= 75;
                    const label = `${p.name}: ${s.n} ${s.n === 1 ? "link" : "links"}, das ${clock(s.from)} às ${clock(s.to)}`;
                    return (
                      <span
                        key={s.from}
                        role="img"
                        aria-label={label}
                        title={label}
                        className={cx(
                          "pop absolute top-1/2 z-[5] flex min-w-9 -translate-y-1/2 items-center justify-center gap-1.5 overflow-hidden whitespace-nowrap rounded-full px-2.5 text-[13px] font-semibold tabular-nums",
                          solo ? "h-12" : "h-9",
                          live ? "bg-accent text-on-accent" : "hatch bg-fill text-ink ring-1 ring-inset ring-line-2",
                        )}
                        // O período em andamento termina no "agora"; os outros começam na hora em que começaram.
                        style={{ ...(live ? { right: `${100 - at(now)}%`, width: `${at(now) - at(s.from)}%` } : { left: `${at(s.from)}%`, width: `${at(s.to) - at(s.from)}%` }), animationDelay: `${row * 45 + i * 60}ms` }}
                      >
                        {wide && live && <span className="size-1.5 shrink-0 rounded-full bg-signal" />}
                        <span className={cx(!live && "rounded-full bg-fill px-1.5")}>{wide ? `${s.n} links` : s.n}</span>
                      </span>
                    );
                  })}
                  {p.stints.length === 0 && (
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 bg-surface px-2 text-[13px] text-ink-3">{solo ? "Seu dia aparece aqui assim que você verificar o primeiro link." : "nada hoje ainda"}</span>
                  )}
                  <span className="absolute inset-y-0 z-[6] w-0.5 -translate-x-1/2 bg-signal" style={{ left: `${at(now)}%` }} aria-hidden />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
