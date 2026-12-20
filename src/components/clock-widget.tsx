"use client";

import { useEffect, useState } from "react";

/** Relógio analógico com a data de hoje. */
export function ClockWidget() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);

  const h = now ? now.getHours() % 12 : 0;
  const m = now ? now.getMinutes() : 0;
  const s = now ? now.getSeconds() : 0;
  const hand = (deg: number, len: number, w: number, color: string) => (
    <line
      x1="50"
      y1="50"
      x2={50 + len * Math.sin((deg * Math.PI) / 180)}
      y2={50 - len * Math.cos((deg * Math.PI) / 180)}
      stroke={color}
      strokeWidth={w}
      strokeLinecap="round"
    />
  );

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2">
      <svg viewBox="0 0 100 100" className="size-28" role="img" aria-label={now ? now.toLocaleTimeString("pt-BR") : "Relógio"}>
        <circle cx="50" cy="50" r="48" fill="var(--fill)" stroke="var(--line)" />
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i * 30 * Math.PI) / 180;
          return (
            <line
              key={i}
              x1={50 + 40 * Math.sin(a)}
              y1={50 - 40 * Math.cos(a)}
              x2={50 + 44 * Math.sin(a)}
              y2={50 - 44 * Math.cos(a)}
              stroke="var(--ink)"
              strokeWidth={i % 3 === 0 ? 2.2 : 1}
              strokeLinecap="round"
            />
          );
        })}
        {now && (
          <>
            {hand(h * 30 + m / 2, 24, 3.4, "var(--ink)")}
            {hand(m * 6 + s / 10, 35, 2.4, "var(--ink)")}
            {hand(s * 6, 38, 1, "var(--amber)")}
            <circle cx="50" cy="50" r="2.4" fill="var(--amber)" />
          </>
        )}
      </svg>
      <p className="text-xs text-ink-2 first-letter:uppercase">
        {now ? now.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }) : " "}
      </p>
    </div>
  );
}
