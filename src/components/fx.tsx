"use client";

import { useEffect, useState } from "react";

/** Pegadas que sobem o painel do login em curva, alternando pata esquerda e direita. */
const STEPS = Array.from({ length: 13 }, (_, i) => {
  const bend = (i / 12) * Math.PI * 1.2;
  const turn = Math.atan2(Math.cos(bend) * 1.2 * Math.PI * 16, 100); // direção da caminhada, a partir de "para cima"
  const side = i % 2 ? 5 : -5; // afasta cada pata para o seu lado, sempre de través à caminhada
  const x = 68 + Math.sin(bend) * 16 + Math.cos(turn) * side;
  const y = 101 - (i / 12) * 96 + Math.sin(turn) * side;
  return { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, turn: Math.round((turn * 180) / Math.PI) };
});

export function PawTrail() {
  return (
    <div className="absolute inset-0" aria-hidden>
      {STEPS.map((p, i) => (
        <span key={i} className="absolute" style={{ left: `${p.x}%`, top: `${p.y}%`, transform: `translate(-50%, -50%) rotate(${p.turn}deg)` }}>
          <svg viewBox="0 0 40 40" className={`paw-step size-11 xl:size-14 ${i === STEPS.length - 1 ? "fill-signal" : "fill-white/25"}`} style={{ "--i": i } as React.CSSProperties}>
            <ellipse cx="7" cy="18" rx="3.6" ry="5" transform="rotate(-24 7 18)" />
            <ellipse cx="15" cy="9" rx="3.8" ry="5.6" transform="rotate(-8 15 9)" />
            <ellipse cx="25" cy="9" rx="3.8" ry="5.6" transform="rotate(8 25 9)" />
            <ellipse cx="33" cy="18" rx="3.6" ry="5" transform="rotate(24 33 18)" />
            <path d="M20 18c5 0 11 7 11 12.500 0 3.500-2.600 5-5.500 5-2.200 0-3.500-1-5.500-1s-3.300 1-5.500 1C11.600 35.500 9 34 9 30.500 9 25 15 18 20 18Z" />
          </svg>
        </span>
      ))}
    </div>
  );
}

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
