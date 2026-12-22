import type { Metadata } from "next";
import Link from "next/link";
import { Award, Flame, Rocket, Trophy } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { board, celebrate, type Player } from "@/lib/board";
import { ELOS, MEDALS, POINTS } from "@/lib/medals";
import { Elo, EloEmblem, eloInk } from "@/components/elo";
import { Avatar, Empty, PageHeader, Panel, cx } from "@/components/ui";

export const metadata: Metadata = { title: "Ranking" };

const PERIODS = { hoje: { key: "today", label: "Hoje" }, semana: { key: "week", label: "Semana" }, mes: { key: "month", label: "Mês" } } as const;
const TIER = { bronze: "border-[#c98a4b]/50 bg-[#c98a4b]/12", silver: "border-[#aab4c2]/50 bg-[#aab4c2]/12", gold: "border-amber/60 bg-amber/15" } as const;
const date = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString("pt-BR", { day: "numeric", month: "short", timeZone: "UTC" });
const first = (name: string) => name.split(" ")[0];

function Medals({ codes, max = 6 }: { codes: string[]; max?: number }) {
  const mine = MEDALS.filter((m) => codes.includes(m.code));
  if (mine.length === 0) return null;
  return (
    <span className="flex shrink-0 items-center gap-0.5 text-[15px]">
      {mine.slice(-max).map((m) => (
        <span key={m.code} title={`${m.name}: ${m.hint}`} role="img" aria-label={m.name}>
          {m.icon}
        </span>
      ))}
      {mine.length > max && <span className="ml-0.5 text-[11px] font-medium text-ink-3">+{mine.length - max}</span>}
    </span>
  );
}

/** Ranking por pontos, sequência de dias, medalhas e recordes. Todo mundo vê. */
export default async function RankingPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [me, sp] = await Promise.all([requireUser(), searchParams]);
  await celebrate();
  const b = await board();
  const slug = (typeof sp.p === "string" && sp.p in PERIODS ? sp.p : "semana") as keyof typeof PERIODS;
  const key = PERIODS[slug].key;
  const score = (p: Player) => p[key];
  const rank = [...b.players].sort((x, y) => score(y).points - score(x).points || score(y).links - score(x).links || x.name.localeCompare(y.name));
  const anyone = rank.some((p) => score(p).points !== 0 || score(p).links > 0);
  const place = rank.findIndex((p) => p.id === me.id);
  const mine = place >= 0 ? rank[place] : null;
  const ahead = place > 0 ? rank[place - 1] : null;
  const top = Math.max(1, ...rank.map((p) => score(p).points));
  const streaks = [...b.players].filter((p) => p.bestStreak > 0).sort((x, y) => y.bestStreak - x.bestStreak).slice(0, 5);
  const bests = [...b.players].filter((p) => p.best).sort((x, y) => y.best!.links - x.best!.links).slice(0, 5);
  const podium = anyone ? [rank[1], rank[0], rank[2]] : [];

  return (
    <>
      <PageHeader title="Ranking" subtitle="Quem mais pontuou, quem está em sequência e quem bateu recorde." />
      <div className="space-y-4 sm:space-y-5">
        <div className="rise flex flex-wrap items-center gap-3">
          <nav aria-label="Período" className="flex gap-1 rounded-full bg-surface p-1">
            {(Object.keys(PERIODS) as (keyof typeof PERIODS)[]).map((s) => (
              <Link
                key={s}
                href={`/ranking?p=${s}`}
                aria-current={s === slug ? "page" : undefined}
                className={cx("press rounded-full px-4 py-1.5 text-[14px] font-semibold", s === slug ? "bg-accent text-on-accent" : "text-ink-2 hover:text-ink")}
              >
                {PERIODS[s].label}
              </Link>
            ))}
          </nav>
          <p className="text-[13px] text-ink-3">
            +{POINTS.link} por link · +{POINTS.approved} print aprovado · {POINTS.rejected} print recusado{b.goal > 0 && ` · +${POINTS.goal} ao bater a meta de ${b.goal} · ${POINTS.miss} se não bater`}
          </p>
        </div>

        {mine && anyone && (
          <p className="card rise rounded-[18px] px-5 py-3.5 text-[15px]">
            Você está em <strong className="font-bold">{place + 1}º lugar</strong> com <strong className="font-bold tabular-nums">{score(mine).points} pontos</strong>.{" "}
            {ahead ? (
              <span className="text-ink-2">
                Faltam <strong className="font-semibold text-ink tabular-nums">{score(ahead).points - score(mine).points + 1}</strong> para passar {first(ahead.name)}.
              </span>
            ) : (
              <span className="text-ink-2">Você está na frente. Segure a ponta! 👑</span>
            )}
          </p>
        )}

        {!anyone ? (
          <div className="card rise rounded-[22px]">
            <Empty icon={<Trophy className="size-6" />} title="Ninguém pontuou ainda" hint="O primeiro link verificado já coloca alguém no topo." />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-3 items-end gap-2 sm:gap-4">
              {podium.map((p, i) => {
                const pos = [1, 0, 2][i];
                if (!p) return <div key={i} />;
                return (
                  <div
                    key={p.id}
                    className={cx("rise relative flex min-w-0 flex-col overflow-hidden rounded-[22px] p-3.5 sm:p-5", pos === 0 ? "min-h-56 justify-between bg-accent text-on-accent sm:min-h-64" : "card gap-4")}
                    style={{ "--i": pos + 1 } as React.CSSProperties}
                  >
                    <span className={cx("pointer-events-none absolute -bottom-[0.16em] right-2 font-semibold leading-none tracking-[-0.08em] opacity-10", pos === 0 ? "text-[150px] sm:text-[230px]" : "text-[96px] sm:text-[140px]")} aria-hidden>
                      {pos + 1}
                    </span>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <Avatar name={p.name} color={p.color} src={p.avatar} size={pos === 0 ? 60 : 44} />
                      <div className="min-w-0">
                        <p className="truncate text-[15px] font-semibold sm:text-[17px]">
                          {first(p.name)}
                          {p.id === me.id && <span className="font-normal opacity-65"> (você)</span>}
                        </p>
                        <p className="flex items-center gap-1 text-[13px]" style={{ color: pos === 0 ? undefined : eloInk(p.elo) }}>
                          <EloEmblem i={p.elo} size={20} />
                          {ELOS[p.elo].name}
                        </p>
                      </div>
                    </div>
                    <div className="relative">
                      <p className={cx("font-semibold leading-none tracking-[-0.045em] tabular-nums", pos === 0 ? "text-[44px] sm:text-[68px]" : "text-[30px] sm:text-[40px]")}>
                        {score(p).points}
                        <span className="text-[14px] font-medium tracking-normal opacity-65"> pts</span>
                      </p>
                      <p className="mt-1.5 text-[13px] opacity-75">
                        <span className="sr-only">{pos + 1}º lugar, </span>
                        {score(p).links} link{score(p).links === 1 ? "" : "s"}
                        {p.streak > 0 && ` · ${p.streak} dia${p.streak === 1 ? "" : "s"} seguido${p.streak === 1 ? "" : "s"}`}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>

            <Panel title="Classificação" hint={`Pontos ${slug === "hoje" ? "de hoje" : slug === "semana" ? "desta semana (segunda a domingo)" : "deste mês"}.`} i={4}>
              <ol className="divide-y divide-line">
                {rank.map((p, i) => (
                  <li key={p.id} className={cx("row-in flex items-center gap-3 px-4 py-3 sm:px-5", p.id === me.id && "bg-accent-soft")} style={{ "--i": i } as React.CSSProperties}>
                    <span className={cx("w-6 shrink-0 text-center text-[15px] font-bold tabular-nums", i < 3 ? "text-ink" : "text-ink-3")}>{i + 1}</span>
                    <Avatar name={p.name} color={p.color} src={p.avatar} size={40} online={p.online} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[15px] font-semibold">{p.name}</span>
                        <Elo i={p.elo} />
                        {p.streak > 0 && (
                          <span className={cx("chip shrink-0 !h-6 !px-2 !text-[12px] font-semibold", p.hitToday ? "bg-warn/15 text-warn-ink" : "bg-fill-2 text-ink-2")} title={p.hitToday ? "Sequência garantida hoje" : "Ainda precisa bater a meta hoje para manter"}>
                            🔥 {p.streak}
                          </span>
                        )}
                        {p.titles > 0 && (
                          <span className="shrink-0 text-[12px] font-semibold text-amber" title={`${p.titles} semana${p.titles === 1 ? "" : "s"} em 1º lugar`}>
                            🏆×{p.titles}
                          </span>
                        )}
                        <span className="max-sm:hidden">
                          <Medals codes={p.medals} />
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-track">
                        <div className={cx("grow-x h-full rounded-full", p.id === me.id ? "bg-accent" : "bg-bar")} style={{ width: `${(Math.max(0, score(p).points) / top) * 100}%` }} />
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-[17px] font-bold tabular-nums leading-tight">{score(p).points}</p>
                      <p className="text-[12px] text-ink-3">{score(p).links} link{score(p).links === 1 ? "" : "s"}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </Panel>
          </>
        )}

        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:gap-5 lg:grid-cols-2">
          <Panel title="Recordes" hint="Mais links verificados em um único dia." i={5}>
            {bests.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-ink-3">Nenhum recorde ainda.</p>
            ) : (
              <ol className="divide-y divide-line">
                {bests.map((p, i) => (
                  <li key={p.id} className="flex items-center gap-3 px-5 py-3">
                    {i === 0 ? <Rocket className="size-5 shrink-0 text-amber" aria-label="Recorde do painel" /> : <span className="w-5 shrink-0 text-center text-[13px] font-semibold text-ink-3">{i + 1}</span>}
                    <Avatar name={p.name} color={p.color} src={p.avatar} size={34} />
                    <span className="min-w-0 flex-1 truncate text-[15px] font-medium">
                      {p.name}
                      {i === 0 && <span className="ml-2 text-[12px] font-semibold text-amber">recorde do painel</span>}
                    </span>
                    <span className="shrink-0 text-right">
                      <strong className="block text-[16px] font-bold tabular-nums leading-tight">{p.best!.links}</strong>
                      <span className="text-[12px] text-ink-3">{date(p.best!.day)}</span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Panel>

          <Panel title="Maiores sequências" hint={b.goal > 0 ? `Dias seguidos batendo a meta de ${b.goal} links.` : "Dias seguidos verificando links (defina a meta diária em Auditoria para valer por meta)."} i={6}>
            {streaks.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-ink-3">Nenhuma sequência ainda.</p>
            ) : (
              <ol className="divide-y divide-line">
                {streaks.map((p, i) => (
                  <li key={p.id} className="flex items-center gap-3 px-5 py-3">
                    {i === 0 ? <Flame className="size-5 shrink-0 text-warn" aria-hidden /> : <span className="w-5 shrink-0 text-center text-[13px] font-semibold text-ink-3">{i + 1}</span>}
                    <Avatar name={p.name} color={p.color} src={p.avatar} size={34} />
                    <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{p.name}</span>
                    <span className="shrink-0 text-right">
                      <strong className="block text-[16px] font-bold tabular-nums leading-tight">{p.bestStreak} dia{p.bestStreak === 1 ? "" : "s"}</strong>
                      <span className="text-[12px] text-ink-3">{p.streak > 0 ? `agora: ${p.streak}` : "sem sequência agora"}</span>
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Panel>
        </div>

        <Panel title="Elos" hint="O elo sobe com os pontos acumulados desde o começo. Todo mundo é avisado quando alguém sobe." i={7}>
          {mine && (
            <div className="border-b border-line px-5 py-4">
              <div className="mb-2 flex flex-wrap items-center gap-2 text-[14px]">
                <EloEmblem i={mine.elo} size={64} />
                <span className="text-[18px] font-bold tracking-tight" style={{ color: eloInk(mine.elo) }}>
                  {ELOS[mine.elo].name}
                </span>
                <span className="text-ink-2">
                  {mine.total.points} pontos
                  {mine.elo + 1 < ELOS.length && ` · faltam ${ELOS[mine.elo + 1].min - mine.total.points} para ${ELOS[mine.elo + 1].name}`}
                </span>
              </div>
              {mine.elo + 1 < ELOS.length && (
                <div className="h-2 overflow-hidden rounded-full bg-track">
                  <div
                    className="grow-x h-full rounded-full"
                    style={{
                      background: ELOS[mine.elo + 1].color,
                      width: `${Math.min(100, Math.max(2, ((mine.total.points - ELOS[mine.elo].min) / (ELOS[mine.elo + 1].min - ELOS[mine.elo].min)) * 100))}%`,
                    }}
                  />
                </div>
              )}
            </div>
          )}
          <ol className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-5 sm:p-5">
            {ELOS.map((e, i) => {
              const here = b.players.filter((p) => p.elo === i);
              return (
                <li key={e.name} className={cx("rounded-2xl border p-3 text-center", mine?.elo === i ? "bg-fill" : "", here.length === 0 && mine?.elo !== i && "opacity-75")} style={{ borderColor: `${e.color}66` }}>
                  <span className="flex justify-center">
                    <EloEmblem i={i} size={72} />
                  </span>
                  <p className="mt-1 text-[13px] font-bold uppercase tracking-wide" style={{ color: eloInk(i) }}>
                    {e.name}
                  </p>
                  <p className="text-[12px] tabular-nums text-ink-3">{e.min.toLocaleString("pt-BR")}+ pts</p>
                  <p className="truncate text-[12px] text-ink-2">{here.length === 0 ? "ninguém ainda" : here.length <= 2 ? here.map((p) => first(p.name)).join(", ") : `${here.length} pessoas`}</p>
                </li>
              );
            })}
          </ol>
        </Panel>

        <Panel
          title="Medalhas"
          hint={mine ? `Você tem ${mine.medals.length} de ${MEDALS.length}. As apagadas ainda estão por conquistar.` : "Todas as medalhas do painel e quem já conquistou cada uma."}
          i={8}
        >
          <ul className="grid gap-2.5 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
            {MEDALS.map((m) => {
              const owners = b.players.filter((p) => p.medals.includes(m.code));
              const got = mine ? mine.medals.includes(m.code) : owners.length > 0;
              return (
                <li key={m.code} className={cx("flex items-center gap-3 rounded-2xl border p-3", got ? TIER[m.tier] : "border-line-2 opacity-70 grayscale")}>
                  <span className="grid size-11 shrink-0 place-content-center rounded-full bg-fill text-[24px]" aria-hidden>
                    {m.icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5 text-[15px] font-semibold leading-tight">
                      {m.name}
                      {got && mine && <Award className="size-3.5 text-amber" aria-label="Conquistada" />}
                    </span>
                    <span className="block text-[12.5px] leading-snug text-ink-2">{m.hint}</span>
                    <span className="block truncate text-[12px] text-ink-3">{owners.length === 0 ? "Ninguém ainda: seja o primeiro" : owners.length <= 3 ? owners.map((p) => first(p.name)).join(", ") : `${owners.length} pessoas`}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </Panel>
      </div>
    </>
  );
}
