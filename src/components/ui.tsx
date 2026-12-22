import Link from "next/link";
import { Check, CircleDashed, TriangleAlert } from "lucide-react";
import { initials, weekday } from "@/lib/format";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

/** Título da página, com subtítulo e ações à direita. */
export function PageHeader({ title, subtitle, actions, kicker }: { title: string; subtitle?: string; actions?: React.ReactNode; kicker?: string }) {
  return (
    <div className="rise mb-6 flex flex-wrap items-end justify-between gap-3 sm:mb-7">
      <div className="min-w-0">
        {kicker && <p className="mb-1 text-[14px] text-ink-2 first-letter:uppercase">{kicker}</p>}
        <h1 className="text-[32px] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-[42px]">{title}</h1>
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
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 pb-3 pt-5">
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

/** Bolinha com um símbolo dentro. Cor só quando ela diz algo: certo, errado ou atenção. */
const GLYPH = {
  accent: "bg-accent text-on-accent",
  ok: "bg-ok/15 text-ok-ink",
  bad: "bg-bad/15 text-bad-ink",
  warn: "bg-warn/18 text-warn-ink",
  indigo: "bg-accent text-on-accent",
  gray: "bg-fill-2 text-ink-2",
} as const;
export type Tone = keyof typeof GLYPH;

export function Glyph({ tone = "accent", size = 30, children }: { tone?: Tone; size?: number; children: React.ReactNode }) {
  return (
    <span className={cx("grid shrink-0 place-content-center rounded-full", GLYPH[tone])} style={{ width: size, height: size }} aria-hidden>
      {children}
    </span>
  );
}

/** Widget: cartão do Início. `i` escalona a animação de entrada. */
export function Widget({ title, action, children, className, i = 0 }: { title: string; action?: React.ReactNode; children: React.ReactNode; className?: string; i?: number }) {
  return (
    <section className={cx("card rise flex flex-col rounded-[22px] p-5", className)} style={{ "--i": i } as React.CSSProperties}>
      <header className="mb-4 flex items-center gap-2.5">
        <h2 className="text-[17px] font-semibold tracking-tight">{title}</h2>
        {action && <div className="ml-auto">{action}</div>}
      </header>
      {children}
    </section>
  );
}

/** Número com rótulo, em um ladrilho claro dentro de um cartão. */
export function Tile({ label, value, sub, href }: { label: string; value: React.ReactNode; sub?: React.ReactNode; href?: string }) {
  const body = (
    <>
      <span className="block truncate text-[13px] text-ink-2">{label}</span>
      <span className="mt-1 block text-[26px] font-semibold leading-none tracking-[-0.03em] tabular-nums">{value}</span>
      {sub && <span className="mt-1.5 block text-[12.5px] leading-tight text-ink-3">{sub}</span>}
    </>
  );
  const cls = "block min-w-0 rounded-2xl bg-fill p-3.5";
  return href ? (
    <Link href={href} className={cx(cls, "press hover:bg-fill-2")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** Régua de progresso: um traço para cada pedaço da meta; os cheios já foram feitos. */
export function Ticks({ value, max, count = 48, className }: { value: number; max: number; count?: number; className?: string }) {
  const full = max > 0 ? Math.min(count, Math.floor((value / max) * count + 0.0001)) : 0;
  return (
    <div className={cx("flex h-12 items-stretch gap-[3px]", className)} role="img" aria-label={`${value} de ${max}`}>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className={cx("grow-y min-w-0 flex-1 rounded-full", i < full ? "bg-accent" : "bg-track")} style={{ "--i": i / 4 } as React.CSSProperties} />
      ))}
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
              className={cx("grow-y w-full max-w-16 rounded-[14px] transition-colors duration-200", today ? "bg-accent" : "hatch bg-fill group-hover:bg-fill-2")}
              style={{ "--i": i, height: `${Math.max(8, (d.n / max) * 100)}%`, maxHeight: "calc(100% - 46px)", minHeight: 14 } as React.CSSProperties}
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
        style={{ background: `color-mix(in srgb, ${color} 72%, #14181a)`, fontSize: size * 0.36 }}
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
      <div className="celebrate grid size-16 place-content-center rounded-full bg-fill text-ink-2">{icon}</div>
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
