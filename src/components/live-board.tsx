"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CircleCheck, Copy, History, Radio, TriangleAlert, Users, WifiOff } from "lucide-react";
import type { Live, LivePerson, LiveState } from "@/lib/data";
import { host, minutes, since } from "@/lib/format";
import { Avatar, Empty, Glyph, cx } from "./ui";

const EVERY = 5; // segundos entre uma atualização e outra

const STATE: Record<LiveState, { label: string; chip: string; dot: string }> = {
  working: { label: "Trabalhando", chip: "bg-ok/15 text-ok-ink", dot: "bg-ok" },
  online: { label: "Online", chip: "bg-accent-soft text-accent-ink", dot: "bg-accent" },
  away: { label: "Parado", chip: "bg-warn/15 text-warn-ink", dot: "bg-warn" },
  offline: { label: "Offline", chip: "bg-fill-2 text-ink-3", dot: "bg-bar" },
};

const name = (title: string | null, url: string | null) => (url ? title || host(url) : "link excluído");

/** O que a pessoa está fazendo agora, em uma linha. */
function Doing({ p }: { p: LivePerson }) {
  if (p.open_s !== null && (p.check_s === null || p.open_s < p.check_s)) {
    return (
      <span className="flex min-w-0 items-center gap-1.5">
        <Copy className="size-3.5 shrink-0 text-accent" aria-hidden />
        <span className="truncate">
          Verificando <span className="font-medium text-ink">{name(p.open_title, p.open_url)}</span> · copiou {since(p.open_s)}
        </span>
      </span>
    );
  }
  if (p.check_s !== null && p.check_s < 86400) {
    const ok = p.last_status === "ok";
    return (
      <span className="flex min-w-0 items-center gap-1.5">
        {ok ? <CircleCheck className="size-3.5 shrink-0 text-ok" aria-hidden /> : <TriangleAlert className="size-3.5 shrink-0 text-bad" aria-hidden />}
        <span className="truncate">
          Marcou {ok ? "funciona" : "quebrado"} em <span className="font-medium text-ink">{name(p.last_title, p.last_url)}</span> · {since(p.check_s)}
        </span>
      </span>
    );
  }
  if (p.state === "offline") return <span className="truncate">{p.seen_s === null ? "Nunca entrou no painel" : `Visto ${since(p.seen_s)}`}</span>;
  return <span className="truncate">Com o painel aberto, sem verificar links hoje</span>;
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-16 shrink-0 whitespace-nowrap px-1.5 text-center">
      <p className="text-[17px] font-semibold leading-tight tabular-nums">{children}</p>
      <p className="text-xs text-ink-3">{label}</p>
    </div>
  );
}

/** Quem está trabalhando agora. Começa com os dados do servidor e se atualiza sozinha. */
export function LiveBoard({ initial }: { initial: Live }) {
  const [data, setData] = useState(initial);
  const [age, setAge] = useState(0);
  const [lost, setLost] = useState(false);

  useEffect(() => {
    let last = Date.now();
    let busy = false;
    const load = async () => {
      if (busy || document.hidden) return;
      busy = true;
      try {
        const res = await fetch("/api/live", { cache: "no-store" });
        if (res.status === 403) return window.location.reload(); // sessão encerrada
        if (!res.ok) throw new Error(String(res.status));
        setData((await res.json()) as Live);
        last = Date.now();
        setLost(false);
      } catch {
        setLost(true);
      } finally {
        busy = false;
      }
    };
    const tick = setInterval(() => {
      const s = Math.round((Date.now() - last) / 1000);
      setAge(s);
      if (s >= EVERY) void load();
    }, 1000);
    const onShow = () => !document.hidden && void load();
    document.addEventListener("visibilitychange", onShow);
    return () => {
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, []);

  const { people, buckets, feed, goal } = data;
  const count = (s: LiveState) => people.filter((p) => p.state === s).length;
  const hour = buckets.reduce((n, b) => n + b, 0);
  const peak = Math.max(1, ...buckets);
  // Soma à idade dos dados o tempo que passou desde a última atualização: os "há 12 s" andam sozinhos.
  const at = (s: number | null) => (s === null ? null : s + age);

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="rise flex flex-wrap items-center gap-2">
        <span className={cx("chip !h-8 !px-3 !text-[13px]", lost ? "bg-bad/15 text-bad-ink" : "bg-ok/15 text-ok-ink")} role="status">
          {lost ? <WifiOff className="size-3.5" aria-hidden /> : <span className="live-dot" aria-hidden />}
          {lost ? "Sem conexão, tentando de novo" : "Ao vivo"}
        </span>
        <span className="text-[13px] tabular-nums text-ink-3">Atualiza a cada {EVERY} segundos</span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-5 xl:grid-cols-4 [&>*]:min-w-0">
        {(
          [
            ["working", "Trabalhando", "copiaram ou marcaram um link há pouco", "ok"],
            ["online", "Online", "mexendo no painel", "accent"],
            ["away", "Parados", "painel aberto, sem mexer", "warn"],
            ["offline", "Offline", "com o painel fechado", "gray"],
          ] as const
        ).map(([key, label, sub, tone], i) => (
          <div key={key} className="card rise flex flex-col gap-3 rounded-[22px] p-4 sm:p-5" style={{ "--i": i + 1 } as React.CSSProperties}>
            <div className="flex items-center gap-2.5">
              <Glyph tone={tone} size={32}>
                <Radio className="size-[18px]" />
              </Glyph>
              <p className="min-w-0 truncate text-[14px] font-medium text-ink-2">{label}</p>
            </div>
            <div>
              <p key={count(key)} className="pop text-[34px] font-bold leading-none tracking-[-0.03em] tabular-nums">
                {count(key)}
                <span className="text-lg font-semibold text-ink-3"> / {people.length}</span>
              </p>
              <p className="mt-1.5 truncate text-[13px] text-ink-3">{sub}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 sm:gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="card rise overflow-hidden rounded-[22px]" style={{ "--i": 5 } as React.CSSProperties}>
          <header className="border-b border-line px-5 py-4">
            <h2 className="text-[17px] font-semibold tracking-tight">Agora, por pessoa</h2>
            <p className="text-[13px] text-ink-2">Quem está trabalhando aparece primeiro.</p>
          </header>
          {people.length === 0 ? (
            <Empty icon={<Users className="size-6" />} title="Sem funcionários ainda" hint="Crie as contas em Equipe." />
          ) : (
            <ul className="divide-y divide-line">
              {people.map((p) => {
                const s = STATE[p.state];
                const live = { ...p, open_s: at(p.open_s), check_s: at(p.check_s), seen_s: at(p.seen_s) };
                return (
                  <li key={p.id} className={cx("flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4 transition-opacity duration-500", p.state === "offline" && "opacity-60")}>
                    <Link href={`/admin/team/${p.id}`} className="flex min-w-0 flex-1 basis-64 items-center gap-3 rounded-xl">
                      <span className="relative shrink-0">
                        <Avatar name={p.name} color={p.color} src={p.avatar} size={46} />
                        <span className={cx("absolute -bottom-0.5 -right-0.5 size-3.5 rounded-full border-2 border-surface", s.dot, p.state === "working" && "online-dot")} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-2">
                          <span className="truncate text-[15px] font-semibold">{p.name}</span>
                          <span key={p.state} className={cx("chip pop shrink-0", s.chip)}>
                            {s.label}
                          </span>
                        </span>
                        <span className="mt-0.5 block text-[13px] text-ink-2">
                          <Doing p={live} />
                        </span>
                      </span>
                    </Link>
                    <div className="flex items-center gap-1">
                      <Stat label="última hora">{p.hour}</Stat>
                      <Stat label={goal ? `de ${goal} hoje` : "hoje"}>{p.today}</Stat>
                      <Stat label="tempo ativo">{minutes(p.minutes_today)}</Stat>
                      <Stat label="pendentes">{p.pending}</Stat>
                    </div>
                    {goal > 0 && (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-track" role="img" aria-label={`${p.today} de ${goal} na meta de hoje`}>
                        <div
                          className={cx("h-full origin-left rounded-full transition-transform duration-700 ease-spring", p.today >= goal ? "bg-ok" : "bg-accent")}
                          style={{ transform: `scaleX(${Math.min(1, p.today / goal)})` }}
                        />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <div className="space-y-4 sm:space-y-5">
          <section className="card rise rounded-[22px] p-5" style={{ "--i": 6 } as React.CSSProperties}>
            <h2 className="text-[17px] font-semibold tracking-tight">Última hora</h2>
            <p className="text-[13px] text-ink-2">
              <strong className="font-semibold text-ink tabular-nums">{hour}</strong> verificações do time, a cada 5 minutos.
            </p>
            <ol className="mt-4 flex h-24 items-end gap-1.5" aria-label="Verificações a cada 5 minutos na última hora">
              {buckets.map((n, i) => (
                <li key={i} className="flex h-full flex-1 items-end" title={`${n} verificações, de ${(12 - i) * 5} a ${(11 - i) * 5} min atrás`}>
                  <span
                    className={cx("h-full w-full origin-bottom rounded-md transition-transform duration-700 ease-spring", i === 11 ? "bg-accent" : "bg-bar/70")}
                    style={{ transform: `scaleY(${Math.max(0.04, n / peak)})` }}
                  />
                </li>
              ))}
            </ol>
            <div className="mt-2 flex justify-between text-xs text-ink-3">
              <span>60 min atrás</span>
              <span>agora</span>
            </div>
          </section>

          <section className="card rise overflow-hidden rounded-[22px]" style={{ "--i": 7 } as React.CSSProperties}>
            <header className="border-b border-line px-5 py-4">
              <h2 className="text-[17px] font-semibold tracking-tight">Últimas verificações</h2>
            </header>
            {feed.length === 0 ? (
              <Empty icon={<History className="size-6" />} title="Nada por aqui ainda" hint="As verificações aparecem aqui assim que alguém marcar um link." />
            ) : (
              <ul className="divide-y divide-line">
                {feed.map((f) => (
                  <li key={f.id} className="row-in flex items-center gap-3 px-5 py-2.5 text-[13px]">
                    <Avatar name={f.name} color={f.color} src={f.avatar} size={28} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{f.name}</p>
                      <p className="truncate text-xs text-ink-2">{name(f.title, f.url)}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      {f.status === "ok" ? <CircleCheck className="ml-auto size-[18px] text-ok" aria-label="Funcionando" /> : <TriangleAlert className="ml-auto size-[18px] text-bad" aria-label="Quebrado" />}
                      <p className="text-xs tabular-nums text-ink-3">{since(f.s + age)}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
