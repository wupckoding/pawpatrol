import { Check, CircleDashed, TriangleAlert } from "lucide-react";
import { initials, weekday } from "@/lib/format";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

/** Janela no estilo macOS, com semáforo e barra de título. */
export function Window({
  title,
  toolbar,
  children,
  className,
}: {
  title: string;
  toolbar?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cx("glass rise overflow-hidden rounded-2xl", className)}>
      <header className="flex min-h-12 flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-white/[0.03] px-4 py-2">
        <div className="flex gap-2" aria-hidden>
          <span className="size-3 rounded-full bg-[#ff5f57]" />
          <span className="size-3 rounded-full bg-[#febc2e]" />
          <span className="size-3 rounded-full bg-[#28c840]" />
        </div>
        <h1 className="text-[13px] font-semibold tracking-tight text-ink">{title}</h1>
        {toolbar && <div className="ml-auto flex flex-wrap items-center gap-2">{toolbar}</div>}
      </header>
      {children}
    </section>
  );
}

/** Widget de mesa. `i` escalona a animação de entrada. */
export function Widget({
  title,
  icon,
  children,
  className,
  i = 0,
}: {
  title: string;
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  i?: number;
}) {
  return (
    <section
      className={cx("glass widget rise flex flex-col rounded-[22px] p-4", className)}
      style={{ "--i": i } as React.CSSProperties}
    >
      <h2 className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-2">
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}

export function Ring({
  value,
  size = 132,
  stroke = 12,
  color = "var(--color-ok)",
  label,
}: {
  value: number;
  size?: number;
  stroke?: number;
  color?: string;
  label?: string;
}) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.min(100, Math.max(0, value));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} role="img" aria-label={`${v}% ${label ?? ""}`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgb(255 255 255 / 0.1)" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - v / 100)}
          className="ring-draw"
          style={{ "--c": c } as React.CSSProperties}
        />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <div className="text-[28px] font-semibold leading-none tracking-tight tabular-nums">
          {v}
          <span className="text-base text-ink-2">%</span>
        </div>
        {label && <div className="mt-1 text-[11px] text-ink-2">{label}</div>}
      </div>
    </div>
  );
}

/** Barras por dia, com o valor em cima de cada barra e o dia de hoje em destaque. */
export function Bars({ data, unit = "verificações" }: { data: { day: string; n: number }[]; unit?: string }) {
  const max = Math.max(1, ...data.map((d) => d.n));
  return (
    <ol className="flex h-full min-h-28 items-end gap-2" aria-label={`${unit} por dia`}>
      {data.map((d, i) => {
        const today = i === data.length - 1;
        return (
          <li key={d.day} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${d.day}: ${d.n} ${unit}`}>
            <span className={cx("text-[11px] tabular-nums", today ? "font-semibold text-ink" : "text-ink-2")}>{d.n}</span>
            <span
              className={cx("grow-y w-full max-w-9 rounded-md", today ? "bg-accent" : "bg-white/25")}
              style={{ "--i": i, height: `${Math.max(4, (d.n / max) * 100)}%`, maxHeight: "calc(100% - 38px)", minHeight: 4 } as React.CSSProperties}
            />
            <span className={cx("text-[11px]", today ? "font-semibold text-ink" : "text-ink-3")}>{weekday(d.day)}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function Avatar({
  name,
  color,
  size = 32,
  online,
}: {
  name: string;
  color: string;
  size?: number;
  online?: boolean;
}) {
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      <span
        className="grid size-full place-content-center rounded-full font-semibold text-white"
        style={{
          background: `linear-gradient(135deg, ${color}, color-mix(in srgb, ${color} 55%, #000))`,
          fontSize: size * 0.38,
          boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.3)",
        }}
        aria-hidden
      >
        {initials(name)}
      </span>
      {online !== undefined && (
        <span
          className={cx(
            "absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-[#1c1c26]",
            online ? "online-dot bg-ok" : "bg-white/30",
          )}
          title={online ? "Online" : "Offline"}
        />
      )}
    </span>
  );
}

const STATUS = {
  ok: { label: "Funcionando", cls: "bg-ok/15 text-[#5be37d]", Icon: Check },
  broken: { label: "Quebrado", cls: "bg-bad/15 text-[#ff6961]", Icon: TriangleAlert },
  pending: { label: "Pendente", cls: "bg-white/10 text-ink-2", Icon: CircleDashed },
} as const;

export function StatusPill({ status }: { status: keyof typeof STATUS }) {
  const s = STATUS[status];
  return (
    <span className={cx("inline-flex h-6 items-center gap-1 rounded-full px-2 text-[11px] font-medium", s.cls)}>
      <s.Icon className="size-3" strokeWidth={2.5} aria-hidden />
      {s.label}
    </span>
  );
}

/** Barra de progresso de três partes: ok / quebrado / pendente. */
export function Progress({ ok, broken, total }: { ok: number; broken: number; total: number }) {
  if (!total) return <div className="h-1.5 rounded-full bg-white/10" />;
  return (
    <div className="flex h-1.5 gap-0.5 overflow-hidden rounded-full bg-white/10" role="img" aria-label={`${ok} ok, ${broken} quebrados, de ${total}`}>
      <span className="bg-ok transition-[width] duration-500" style={{ width: `${(ok / total) * 100}%` }} />
      <span className="bg-bad transition-[width] duration-500" style={{ width: `${(broken / total) * 100}%` }} />
    </div>
  );
}

export function Empty({ icon, title, hint }: { icon: React.ReactNode; title: string; hint?: string }) {
  return (
    <div className="grid place-items-center gap-2 px-6 py-14 text-center">
      <div className="celebrate grid size-12 place-content-center rounded-2xl bg-fill text-ink-2">{icon}</div>
      <p className="text-sm font-medium">{title}</p>
      {hint && <p className="max-w-xs text-[13px] text-ink-2">{hint}</p>}
    </div>
  );
}
