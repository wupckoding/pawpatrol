"use client";

import { useEffect, useState } from "react";

/** Número que conta de 0 até o valor quando o cartão aparece. */
export function CountUp({ value, duration = 900 }: { value: number; duration?: number }) {
  const [shown, setShown] = useState(0);

  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    let start: number | null = null;
    const step = (now: number) => {
      start ??= now;
      const t = still ? 1 : Math.min(1, Math.max(0, (now - start) / duration));
      setShown(Math.round(value * (1 - Math.pow(1 - t, 3)))); // desacelera no fim
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, duration]);

  // O valor final fica disponível para leitores de tela desde o início.
  return (
    <span className="tabular-nums" aria-label={String(value)}>
      {shown}
    </span>
  );
}
