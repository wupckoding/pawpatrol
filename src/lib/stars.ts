import type { Board, Player } from "./board";

export type Star = { kind: "best" | "climb" | "today" | "streak"; id: string; name: string; color: string; avatar: string | null; online: boolean; value: string; hint: string };

const n = (v: number) => v.toLocaleString("pt-BR");
const byWeek = (pick: (p: Player) => number) => (x: Player, y: Player) => pick(y) - pick(x) || x.name.localeCompare(y.name);

/** Escolhe os destaques a partir do ranking: quem lidera a semana, quem mais subiu de posição e a maior sequência. */
export function starsOf(b: Board): Star[] {
  const out: Star[] = [];
  const base = (p: Player) => ({ id: p.id, name: p.name, color: p.color, avatar: p.avatar, online: p.online });
  const now = [...b.players].sort(byWeek((p) => p.week.points));
  const best = now[0];
  if (best && best.week.points > 0) out.push({ kind: "best", ...base(best), value: `${n(best.week.points)} pts`, hint: `${n(best.week.links)} link${best.week.links === 1 ? "" : "s"} na semana` });

  // Posição na semana passada contra a posição de agora; só vale para quem já pontuou nesta semana.
  const past = [...b.players].sort(byWeek((p) => p.lastWeek.points));
  const hadPast = b.players.some((p) => p.lastWeek.links > 0);
  let climb: { p: Player; from: number; to: number } | null = null;
  if (hadPast) {
    now.forEach((p, to) => {
      const from = past.findIndex((x) => x.id === p.id);
      if (p.week.points > 0 && from - to > 0 && (!climb || from - to > climb.from - climb.to)) climb = { p, from, to };
    });
  }
  const up = climb as { p: Player; from: number; to: number } | null;
  if (up) {
    const d = up.from - up.to;
    out.push({ kind: "climb", ...base(up.p), value: `+${d} posiç${d === 1 ? "ão" : "ões"}`, hint: `de ${up.from + 1}º para ${up.to + 1}º` });
  } else {
    const top = [...b.players].sort(byWeek((p) => p.today.links))[0];
    if (top && top.today.links > 0) out.push({ kind: "today", ...base(top), value: `${n(top.today.links)} link${top.today.links === 1 ? "" : "s"}`, hint: b.goal > 0 && top.today.links >= b.goal ? "meta do dia batida" : "quem mais verificou hoje" });
  }

  const fire = [...b.players].sort(byWeek((p) => p.streak))[0];
  if (fire && fire.streak > 0) out.push({ kind: "streak", ...base(fire), value: `${fire.streak} dia${fire.streak === 1 ? "" : "s"}`, hint: fire.hitToday ? "hoje já está garantido" : "ainda precisa bater hoje" });
  return out;
}
