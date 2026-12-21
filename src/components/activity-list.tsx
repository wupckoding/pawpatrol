import Link from "next/link";
import { Award, Boxes, ChevronsUp, CircleCheck, Crown, Rocket, Target, FileText, Lightbulb, LightbulbOff, History, Megaphone, MessageCircle, PartyPopper, Send, TriangleAlert, UserPlus } from "lucide-react";
import type { EventRow } from "@/lib/data";
import { eventText, since } from "@/lib/format";
import { Empty, Glyph } from "./ui";

const LOOK = {
  pass: { Icon: Send, tone: "accent" },
  proof_ok: { Icon: CircleCheck, tone: "ok" },
  proof_bad: { Icon: TriangleAlert, tone: "bad" },
  done: { Icon: PartyPopper, tone: "ok" },
  stock: { Icon: Boxes, tone: "indigo" },
  join: { Icon: UserPlus, tone: "gray" },
  notice: { Icon: Megaphone, tone: "warn" },
  pdf: { Icon: FileText, tone: "bad" },
  goal: { Icon: Target, tone: "ok" },
  lead: { Icon: Crown, tone: "warn" },
  record: { Icon: Rocket, tone: "indigo" },
  medal: { Icon: Award, tone: "warn" },
  elo: { Icon: ChevronsUp, tone: "indigo" },
  work_on: { Icon: Lightbulb, tone: "ok" },
  work_off: { Icon: LightbulbOff, tone: "gray" },
  chat: { Icon: MessageCircle, tone: "accent" },
} as const;

export function EventIcon({ kind, size = 32 }: { kind: string; size?: number }) {
  const { Icon, tone } = LOOK[kind as keyof typeof LOOK] ?? LOOK.join;
  return (
    <Glyph tone={tone} size={size}>
      <Icon className="size-[17px]" />
    </Glyph>
  );
}

/** Linha do tempo: links passados, prints avaliados, contas criadas, quem zerou os links. */
export function ActivityList({ rows, me, isAdmin }: { rows: EventRow[]; me: string; isAdmin: boolean }) {
  if (rows.length === 0) {
    return <Empty icon={<History className="size-6" />} title="Nada por aqui ainda" hint="Links recebidos, prints avaliados e outras novidades aparecem aqui." />;
  }
  return (
    <ul className="divide-y divide-line">
      {rows.map((e, i) => {
        const { text, href } = eventText(e, me, isAdmin);
        return (
          <li key={e.id} className="row-in" style={{ "--i": i } as React.CSSProperties}>
            <Link href={href} className="flex items-center gap-3 px-5 py-3 hover:bg-fill">
              <EventIcon kind={e.kind} />
              <span className="min-w-0 flex-1 text-[14px] leading-snug">{text}</span>
              <span className="shrink-0 text-xs tabular-nums text-ink-3">{since(e.s)}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
