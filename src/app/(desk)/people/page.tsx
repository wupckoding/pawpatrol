import type { Metadata } from "next";
import Link from "next/link";
import { MessageCircle, Trophy } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { peers } from "@/lib/data";
import { Avatar, PageHeader, cx } from "@/components/ui";

export const metadata: Metadata = { title: "Time" };

/** Todo mundo do time, com foto, frase e quem está online. */
export default async function PeoplePage() {
  const me = await requireUser();
  const people = await peers();
  const online = people.filter((p) => p.online).length;
  const best = Math.max(0, ...people.filter((p) => p.role === "member").map((p) => p.week));

  return (
    <>
      <PageHeader title="Time" subtitle={`${people.length} pessoa${people.length === 1 ? "" : "s"} · ${online} online agora. Arrume a sua foto e a sua frase em Perfil.`} />
      <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 xl:grid-cols-4">
        {people.map((p, i) => (
          <li key={p.id} className="card lift rise flex min-w-0 flex-col items-center rounded-[22px] px-4 py-6 text-center" style={{ "--i": Math.min(i, 16) } as React.CSSProperties}>
            <Avatar name={p.name} color={p.color} src={p.avatar} size={84} online={p.online} />
            <p className="mt-3 w-full truncate text-[17px] font-semibold tracking-tight">
              {p.name}
              {p.id === me.id && <span className="font-normal text-ink-3"> (você)</span>}
            </p>
            <p className="w-full truncate text-[13px] text-ink-3">@{p.username}</p>
            {p.bio && <p className="mt-2 line-clamp-2 text-[14px] leading-snug text-ink-2">{p.bio}</p>}
            <div className="mt-auto flex flex-wrap justify-center gap-1.5 pt-4">
              <span className={cx("chip", p.role === "admin" ? "bg-warn/15 text-warn-ink" : "bg-fill-2 text-ink-2")}>{p.role === "admin" ? "Admin" : "Funcionário"}</span>
              {p.role === "member" && p.week > 0 && (
                <span className={cx("chip", p.week === best ? "bg-amber/15 text-warn-ink" : "bg-accent-soft text-accent-ink")}>
                  {p.week === best && <Trophy className="size-3" aria-hidden />}
                  {p.week} na semana
                </span>
              )}
            </div>
            {p.leader_name && <p className="mt-2 w-full truncate text-xs text-ink-3">equipe de {p.leader_name}</p>}
            {p.id !== me.id && (
              <Link href={`/chat?com=${p.id}`} className="btn mt-3 !h-9 w-full text-[14px]">
                <MessageCircle className="size-4" aria-hidden /> Conversar
              </Link>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
