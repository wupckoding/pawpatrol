"use client";

import { useEffect, useRef, useState } from "react";

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ───────────── Chuva de código (fundo do login) ───────────── */

const GLYPHS = "01".repeat(6) + "23456789ABCDEF<>/{}[]#$%&*+=";

export function CodeRain({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const SIZE = 16;
    let w = 0;
    let h = 0;
    let drops: number[] = [];
    let speeds: number[] = [];
    const mouse = { x: -9999, y: -9999 };

    const resize = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cols = Math.ceil(w / SIZE);
      drops = Array.from({ length: cols }, () => Math.random() * -60);
      speeds = Array.from({ length: cols }, () => 0.35 + Math.random() * 0.75);
      ctx.fillStyle = "#04070c";
      ctx.fillRect(0, 0, w, h);
    };

    const draw = () => {
      ctx.fillStyle = "rgba(4, 7, 12, 0.14)";
      ctx.fillRect(0, 0, w, h);
      ctx.font = `${SIZE - 2}px ui-monospace, monospace`;
      for (let i = 0; i < drops.length; i++) {
        const x = i * SIZE;
        const y = drops[i] * SIZE;
        const near = Math.hypot(x - mouse.x, y - mouse.y) < 130;
        const g = GLYPHS[(Math.random() * GLYPHS.length) | 0];
        // A ponta da coluna é clara; perto do mouse o código "acende" em violeta.
        ctx.fillStyle = near ? "rgba(190, 160, 255, 0.95)" : Math.random() > 0.94 ? "rgba(230, 250, 255, 0.9)" : "rgba(25, 211, 255, 0.5)";
        ctx.fillText(g, x, y);
        drops[i] += speeds[i];
        if (y > h && Math.random() > 0.975) drops[i] = Math.random() * -20;
      }
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const onMove = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    if (still()) {
      // Quadro parado, sem animação: espalha as colunas pela tela e desenha um rastro.
      const paint = () => {
        drops = drops.map(() => Math.random() * (h / SIZE));
        for (let i = 0; i < 14; i++) draw();
      };
      paint();
      const ro2 = new ResizeObserver(paint);
      ro2.observe(canvas);
      return () => {
        ro.disconnect();
        ro2.disconnect();
        window.removeEventListener("pointermove", onMove);
      };
    }

    let frame = 0;
    let last = 0;
    const loop = (now: number) => {
      frame = requestAnimationFrame(loop);
      if (document.hidden || now - last < 45) return; // ~22 quadros por segundo
      last = now;
      draw();
    };
    frame = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return <canvas ref={ref} className={className} aria-hidden />;
}

/* ───────────── Texto que se "decifra" ───────────── */

const NOISE = "!<>-_\\/[]{}=+*^?#01";

export function Scramble({ text, delay = 0, duration = 900 }: { text: string; delay?: number; duration?: number }) {
  const [shown, setShown] = useState(text);

  useEffect(() => {
    if (still()) return;
    let frame = 0;
    let start: number | null = null;
    const step = (now: number) => {
      start ??= now + delay;
      const t = Math.min(1, Math.max(0, (now - start) / duration));
      const solved = Math.floor(t * text.length);
      let out = text.slice(0, solved);
      for (let i = solved; i < text.length; i++) out += text[i] === " " ? " " : NOISE[(Math.random() * NOISE.length) | 0];
      setShown(out);
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [text, delay, duration]);

  // Leitores de tela recebem o texto final; a animação é só visual.
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden>{shown}</span>
    </>
  );
}

/* ───────────── Terminal que digita sozinho ───────────── */

export type TermLine = { text: string; tone?: "ok" | "cmd" | "dim" };

export function Terminal({ lines, speed = 18 }: { lines: TermLine[]; speed?: number }) {
  const total = lines.reduce((n, l) => n + l.text.length + 14, 0); // 14 "tiques" de pausa entre as linhas
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (still()) {
      const t = setTimeout(() => setTick(total), 0);
      return () => clearTimeout(t);
    }
    const t = setInterval(() => setTick((v) => (v >= total ? v : v + 1)), speed);
    return () => clearInterval(t);
  }, [total, speed]);

  // Em que "tique" cada linha começa a ser digitada.
  const starts = lines.map((_, i) => lines.slice(0, i).reduce((n, l) => n + l.text.length + 14, 0));
  return (
    <div aria-hidden className="font-mono text-[13px] leading-7">
      {lines.map((l, i) => {
        const left = tick - starts[i];
        const n = Math.max(0, Math.min(l.text.length, left));
        const typing = left > 0 && left <= l.text.length + 14;
        const last = i === lines.length - 1;
        const body = l.text.slice(0, n);
        return (
          <p key={i} className={l.tone === "cmd" ? "text-ink" : l.tone === "dim" ? "text-ink-3" : "text-ink-2"}>
            {l.tone === "ok" && n > 0 && <span className="text-ok">[ ok ] </span>}
            {l.tone === "cmd" && n > 0 && <span className="text-accent">$ </span>}
            {body}
            {(typing || (last && tick >= total)) && n > 0 && <span className="caret ml-1" />}
            {n === 0 && " "}
          </p>
        );
      })}
    </div>
  );
}

/* ───────────── Brilho que segue o mouse nos cartões ───────────── */

export function PointerGlow() {
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const card = (e.target as Element | null)?.closest?.<HTMLElement>(".lift");
      if (!card) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty("--mx", `${e.clientX - r.left}px`);
      card.style.setProperty("--my", `${e.clientY - r.top}px`);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);
  return null;
}

/* ───────────── Relógio digital "ao vivo" ───────────── */

export function LiveClock() {
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date().toLocaleTimeString("pt-BR"));
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="hidden items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 font-mono text-xs text-ink-2 md:inline-flex">
      <span className="live-dot" aria-hidden />
      <span className="font-semibold tracking-wider text-ok-ink">AO VIVO</span>
      <span className="tabular-nums" suppressHydrationWarning>
        {now ?? "--:--:--"}
      </span>
    </span>
  );
}
