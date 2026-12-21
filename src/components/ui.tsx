import { Check, CircleDashed, TriangleAlert } from "lucide-react";
import { initials, weekday } from "@/lib/format";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

/** Título grande da página (como os do iOS), com subtítulo e ações à direita. */
export function PageHeader({ title, subtitle, actions, kicker }: { title: string; subtitle?: string; actions?: React.ReactNode; kicker?: string }) {
  return (
    <div className="rise mb-6 flex flex-wrap items-end justify-between gap-3 sm:mb-7">
      <div className="min-w-0">
        {kicker && <p className="mb-1 text-[13px] font-semibold uppercase tracking-wide text-ink-3">{kicker}</p>}
        <h1 className="text-[30px] font-bold leading-[1.1] tracking-[-0.025em] sm:text-[34px]">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-2xl text-[15px] leading-snug text-ink-2">{subtitle}</p>}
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
    <section className={cx("card rise overflow-hidden rounded-[22px]", className)} style={{ "--i": i } as React.CSSProperties}>
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line px-5 py-4">
        <div className="min-w-0">
          <h2 className="text-[17px] font-semibold tracking-tight">{title}</h2>
          {hint && <p className="text-[13px] text-ink-2">{hint}</p>}
        </div>
        {toolbar && <div className="ml-auto flex flex-wrap items-center gap-2">{toolbar}</div>}
      </header>
      {children}
    </section>
  );
}

/** Quadradinho colorido com um símbolo branco, como os ícones dos Ajustes do iPhone. */
const GLYPH = {
  accent: "bg-accent",
  ok: "bg-ok",
  bad: "bg-bad",
  warn: "bg-warn",
  indigo: "bg-accent-2",
  gray: "bg-bar",
} as const;
export type Tone = keyof typeof GLYPH;

export function Glyph({ tone = "accent", size = 30, children }: { tone?: Tone; size?: number; children: React.ReactNode }) {
  return (
    <span className={cx("grid shrink-0 place-content-center text-white", GLYPH[tone])} style={{ width: size, height: size, borderRadius: size * 0.28 }} aria-hidden>
      {children}
    </span>
  );
}

/** Widget: cartão do Início. `i` escalona a animação de entrada. */
export function Widget({
  title,
  icon,
  tone = "accent",
  action,
  children,
  className,
  i = 0,
}: {
  title: string;
  icon?: React.ReactNode;
  tone?: Tone;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  i?: number;
}) {
  return (
    <section className={cx("card rise flex flex-col rounded-[22px] p-5", className)} style={{ "--i": i } as React.CSSProperties}>
      <header className="mb-4 flex items-center gap-2.5">
        {icon && <Glyph tone={tone}>{icon}</Glyph>}
        <h2 className="text-[17px] font-semibold tracking-tight">{title}</h2>
        {action && <div className="ml-auto">{action}</div>}
      </header>
      {children}
    </section>
  );
}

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
  tone?: Tone;
  i?: number;
}) {
  return (
    <div className="card lift rise flex flex-col gap-3 rounded-[22px] p-4 sm:p-5" style={{ "--i": i } as React.CSSProperties}>
      <div className="flex items-center gap-2.5">
        <Glyph tone={tone} size={32}>
          {icon}
        </Glyph>
        <p className="min-w-0 truncate text-[14px] font-medium text-ink-2">{label}</p>
      </div>
      <div className="min-w-0">
        <p className="text-[30px] font-bold leading-none tracking-[-0.03em] tabular-nums sm:text-[34px]">{value}</p>
        {sub && <p className="mt-1.5 truncate text-[13px] text-ink-3">{sub}</p>}
      </div>
    </div>
  );
}

/** Anel de progresso, no estilo dos anéis de atividade. */
export function Ring({
  value,
  size = 148,
  stroke = 16,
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
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeOpacity="0.2" strokeWidth={stroke} />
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
        <div className="text-[34px] font-bold leading-none tracking-[-0.03em] tabular-nums">
          {v}
          <span className="text-lg font-semibold text-ink-2">%</span>
        </div>
        {label && <div className="mt-1 text-[13px] text-ink-2">{label}</div>}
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
            <span className={cx("text-[13px] tabular-nums", today ? "font-semibold text-ink" : "text-ink-2")}>{d.n}</span>
            <span
              className={cx("grow-y w-full max-w-11 rounded-[10px] transition-colors duration-200", today ? "bg-accent" : "bg-bar/60 group-hover:bg-bar")}
              style={{ "--i": i, height: `${Math.max(4, (d.n / max) * 100)}%`, maxHeight: "calc(100% - 46px)", minHeight: 6 } as React.CSSProperties}
            />
            <span className={cx("text-[13px]", today ? "font-semibold text-accent-ink" : "text-ink-3")}>{weekday(d.day)}</span>
          </li>
        );
      })}
    </ol>
  );
}

/** Foto de perfil; sem foto, as iniciais sobre a cor da pessoa. */
export function Avatar({ name, color, src, size = 32, online }: { name: string; color: string; src?: string | null; size?: number; online?: boolean }) {
  const dot = Math.min(18, Math.max(10, Math.round(size * 0.26)));
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      <span
        className="grid size-full place-content-center overflow-hidden rounded-full font-semibold text-white"
        style={{ background: `linear-gradient(160deg, color-mix(in srgb, ${color} 78%, #fff), ${color})`, fontSize: size * 0.38 }}
        aria-hidden
      >
        {src ? (
          // eslint-disable-next-line @next/next/no-img-element -- a foto vem do banco, por rota protegida
          <img src={src} alt="" width={size} height={size} loading="lazy" decoding="async" className="size-full object-cover" />
        ) : (
          initials(name)
        )}
      </span>
      {online !== undefined && (
        <span
          className={cx("absolute -bottom-0.5 -right-0.5 rounded-full border-2 border-surface", online ? "online-dot bg-ok" : "bg-bar")}
          style={{ width: dot, height: dot }}
          title={online ? "Online" : "Offline"}
        />
      )}
    </span>
  );
}

const STATUS = {
  ok: { label: "Funcionando", cls: "bg-ok/15 text-ok-ink", Icon: Check },
  broken: { label: "Quebrado", cls: "bg-bad/15 text-bad-ink", Icon: TriangleAlert },
  pending: { label: "Pendente", cls: "bg-fill-2 text-ink-2", Icon: CircleDashed },
} as const;

export function StatusPill({ status }: { status: keyof typeof STATUS }) {
  const s = STATUS[status];
  return (
    <span className={cx("chip", s.cls)}>
      <s.Icon className="size-3" strokeWidth={3} aria-hidden />
      {s.label}
    </span>
  );
}

/** Barra de progresso de três partes: ok / quebrado / pendente. */
export function Progress({ ok, broken, total }: { ok: number; broken: number; total: number }) {
  if (!total) return <div className="h-2 rounded-full bg-track" />;
  return (
    <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-track" role="img" aria-label={`${ok} ok, ${broken} quebrados, de ${total}`}>
      <span className="grow-x rounded-full bg-ok" style={{ width: `${(ok / total) * 100}%` }} />
      <span className="grow-x rounded-full bg-bad" style={{ width: `${(broken / total) * 100}%` }} />
    </div>
  );
}

export function Empty({ icon, title, hint }: { icon: React.ReactNode; title: string; hint?: string }) {
  return (
    <div className="grid place-items-center gap-2 px-6 py-14 text-center">
      <div className="celebrate grid size-16 place-content-center rounded-[20px] bg-fill-2 text-ink-2">{icon}</div>
      <p className="mt-1 text-[17px] font-semibold tracking-tight">{title}</p>
      {hint && <p className="max-w-xs text-[14px] leading-snug text-ink-2">{hint}</p>}
    </div>
  );
}

/** Copia um texto. Em http (sem cadeado) o navegador não libera a API moderna: usa o método antigo. */
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const el = document.createElement("textarea");
    el.value = text;
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    document.execCommand("copy");
    el.remove();
  }
}
