import { ELOS } from "@/lib/medals";
import { cx } from "./ui";

/** Selo do elo (Ferro… Challenger), na cor do elo. */
export function Elo({ i, big = false }: { i: number; big?: boolean }) {
  const e = ELOS[Math.max(0, Math.min(ELOS.length - 1, i))];
  const top = i >= ELOS.length - 1;
  return (
    <span
      title={`Elo ${e.name}: a partir de ${e.min.toLocaleString("pt-BR")} pontos`}
      className={cx("inline-flex shrink-0 items-center gap-1 rounded-full border font-bold uppercase tracking-wide", big ? "h-7 px-3 text-[12px]" : "h-5 px-2 text-[10px]")}
      style={{ color: e.color, borderColor: `${e.color}80`, background: `${e.color}1f`, boxShadow: top ? `0 0 14px -2px ${e.color}` : undefined }}
    >
      <span className={cx("rotate-45 rounded-[2px]", big ? "size-2" : "size-1.5")} style={{ background: e.color }} aria-hidden />
      {e.name}
    </span>
  );
}
