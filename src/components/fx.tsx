"use client";

import { useEffect, useState } from "react";

/** Relógio grande da tela de login, como o da tela de bloqueio. */
export function BigClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div suppressHydrationWarning>
      <p className="text-[19px] font-medium text-white/70 first-letter:uppercase">
        {now ? now.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" }) : "\u00a0"}
      </p>
      <p className="text-[104px] font-semibold leading-none tracking-[-0.05em] tabular-nums text-white xl:text-[128px]">
        {now ? now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "--:--"}
      </p>
    </div>
  );
}
