import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { boardCached } from "@/lib/board";
import { chatRooms } from "@/lib/chat";
import { chatPeers } from "@/lib/data";
import { PageHeader } from "@/components/ui";
import { ChatBoard } from "@/components/chat-board";

export const metadata: Metadata = { title: "Chat" };

/** Conversa com qualquer pessoa ou grupo do painel. ?com=<id da pessoa> ou ?sala=<grupo> já abre a conversa. */
export default async function ChatPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireUser();
  const [sp, peers, rooms, board] = await Promise.all([searchParams, chatPeers(me.id), chatRooms(me), boardCached().catch(() => null)]);
  const com = typeof sp.com === "string" ? sp.com : null;
  const sala = typeof sp.sala === "string" ? sp.sala : null;
  const initial = rooms.some((r) => r.id === sala) ? sala : peers.some((p) => p.id === com) ? com : null;
  return (
    <>
      <PageHeader title="Chat" />
      <ChatBoard
        initialPeers={peers.map((p) => {
          const s = board?.players.find((x) => x.id === p.id);
          return s ? { ...p, elo: s.elo, streak: s.streak } : p;
        })}
        initialRooms={rooms}
        initial={initial}
        me={{ id: me.id, role: me.role }}
      />
    </>
  );
}
