import { Check, CircleDashed, TriangleAlert } from "lucide-react";
import { initials, weekday } from "@/lib/format";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

/** Título da página, com subtítulo e ações à direita. */
export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="rise mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px]">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

/** Painel: cartão grande com título, usado para tabelas, listas e formulários. */
export function Panel({
  title,
  hint,
  toolbar,
  children,
  className,
  i = 0,
}: {
  title: string;
  hint?: string;
  toolbar?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  i?: number;
}) {
  return (
    <section className={cx("card rise overflow-hidden rounded-3xl", className)} style={{ "--i": i } as React.CSSProperties}>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-5 py-4">
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
          {hint && <p className="text-xs text-ink-2">{hint}</p>}
        </div>
        {toolbar && <div className="ml-auto flex flex-wrap items-center gap-2">{toolbar}</div>}
      </header>
      {children}
    </section>
  );
}

/** Widget: cartão do Início. `i` escalona a animação de entrada. */
export function Widget({
  title,
  icon,
  action,
  children,
  className,
  i = 0,
}: {
  title: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  i?: number;
}) {
  return (
    <section className={cx("card lift rise flex flex-col rounded-3xl p-5", className)} style={{ "--i": i } as React.CSSProperties}>
      <header className="mb-4 flex items-center gap-2.5">
        {icon && <span className="grid size-8 place-content-center rounded-xl bg-accent-soft text-accent-ink">{icon}</span>}
        <h2 className="text-[15px] font-semibold tracking-tight">{title}</h2>
        {action && <div className="ml-auto">{action}</div>}
      </header>
      {children}
    </section>
  );
}

const TONES = {
  accent: "bg-accent-soft text-accent-ink",
  ok: "bg-ok/12 text-ok-ink",
  bad: "bg-bad/12 text-bad-ink",
  warn: "bg-warn/15 text-warn-ink",
} as const;

/** Indicador: número grande com ícone colorido. */
export function Kpi({
  label,
  value,
  sub,
  icon,
  tone = "accent",
  i = 0,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  icon: React.ReactNode;
  tone?: keyof typeof TONES;
  i?: number;
}) {
  return (
    <div className="card lift rise flex flex-col gap-3 rounded-3xl p-4 sm:flex-row sm:items-center sm:gap-4 sm:p-5" style={{ "--i": i } as React.CSSProperties}>
      <span className={cx("grid size-10 shrink-0 place-content-center rounded-2xl sm:size-12", TONES[tone])}>{icon}</span>
      <div className="min-w-0">
        <p className="truncate text-[13px] font-medium text-ink-2">{label}</p>
        <p className="text-2xl font-semibold leading-tight tracking-tight tabular-nums sm:text-[28px]">{value}</p>
        {sub && <p className="truncate text-xs text-ink-3">{sub}</p>}
      </div>
    </div>
  );
}

export function Ring({
  value,
  size = 148,
  stroke = 14,
  color = "var(--accent)",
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
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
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
        <div className="text-[32px] font-semibold leading-none tracking-tight tabular-nums">
          {v}
          <span className="text-base text-ink-2">%</span>
        </div>
        {label && <div className="mt-1 text-xs text-ink-2">{label}</div>}
      </div>
    </div>
  );
}

/** Barras por dia, com o valor em cima de cada barra e o dia de hoje em destaque. */
export function Bars({ data, unit = "verificações" }: { data: { day: string; n: number }[]; unit?: string }) {
  const max = Math.max(1, ...data.map((d) => d.n));
  return (
    <ol className="flex h-full min-h-36 items-end gap-2 sm:gap-3" aria-label={`${unit} por dia`}>
      {data.map((d, i) => {
        const today = i === data.length - 1;
        return (
          <li key={d.day} className="group flex h-full flex-1 flex-col items-center justify-end gap-1.5" title={`${d.day}: ${d.n} ${unit}`}>
            <span className={cx("text-xs tabular-nums", today ? "font-semibold text-ink" : "text-ink-2")}>{d.n}</span>
            <span
              className={cx(
                "grow-y w-full max-w-10 rounded-lg transition-colors",
                today ? "bg-accent" : "bg-bar group-hover:bg-accent/60",
              )}
              style={{ "--i": i, height: `${Math.max(4, (d.n / max) * 100)}%`, maxHeight: "calc(100% - 44px)", minHeight: 6 } as React.CSSProperties}
            />
            <span className={cx("text-xs", today ? "font-semibold text-ink" : "text-ink-3")}>{weekday(d.day)}</span>
          </li>
        );
      })}
    </ol>
  );
}

export function Avatar({ name, color, size = 32, online }: { name: string; color: string; size?: number; online?: boolean }) {
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      <span
        className="grid size-full place-content-center rounded-full font-semibold text-white"
        style={{ background: `linear-gradient(135deg, ${color}, color-mix(in srgb, ${color} 62%, #000))`, fontSize: size * 0.38 }}
        aria-hidden
      >
        {initials(name)}
      </span>
      {online !== undefined && (
        <span
          className={cx("absolute -bottom-0.5 -right-0.5 size-3 rounded-full border-2 border-surface", online ? "online-dot bg-ok" : "bg-bar")}
          title={online ? "Online" : "Offline"}
        />
      )}
    </span>
  );
}

const STATUS = {
  ok: { label: "Funcionando", cls: "bg-ok/12 text-ok-ink", Icon: Check },
  broken: { label: "Quebrado", cls: "bg-bad/12 text-bad-ink", Icon: TriangleAlert },
  pending: { label: "Pendente", cls: "bg-fill-2 text-ink-2", Icon: CircleDashed },
} as const;

export function StatusPill({ status }: { status: keyof typeof STATUS }) {
  const s = STATUS[status];
  return (
    <span className={cx("inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-xs font-medium", s.cls)}>
      <s.Icon className="size-3" strokeWidth={2.5} aria-hidden />
      {s.label}
    </span>
  );
}

/** Barra de progresso de três partes: ok / quebrado / pendente. */
export function Progress({ ok, broken, total }: { ok: number; broken: number; total: number }) {
  if (!total) return <div className="h-2 rounded-full bg-track" />;
  return (
    <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-track" role="img" aria-label={`${ok} ok, ${broken} quebrados, de ${total}`}>
      <span className="rounded-full bg-ok transition-[width] duration-500" style={{ width: `${(ok / total) * 100}%` }} />
      <span className="rounded-full bg-bad transition-[width] duration-500" style={{ width: `${(broken / total) * 100}%` }} />
    </div>
  );
}

export function Empty({ icon, title, hint }: { icon: React.ReactNode; title: string; hint?: string }) {
  return (
    <div className="grid place-items-center gap-2 px-6 py-14 text-center">
      <div className="celebrate grid size-14 place-content-center rounded-2xl bg-accent-soft text-accent-ink">{icon}</div>
      <p className="text-[15px] font-semibold">{title}</p>
      {hint && <p className="max-w-xs text-[13px] text-ink-2">{hint}</p>}
    </div>
  );
}
