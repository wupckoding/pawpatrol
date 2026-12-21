import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { chatPeers } from "@/lib/data";
import { PageHeader } from "@/components/ui";
import { ChatBoard } from "@/components/chat-board";

export const metadata: Metadata = { title: "Chat" };

/** Conversa com qualquer pessoa do painel: texto, foto e áudio. ?com=<id> já abre a conversa. */
export default async function ChatPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const me = await requireUser();
  const [sp, peers] = await Promise.all([searchParams, chatPeers(me.id)]);
  const wanted = typeof sp.com === "string" ? sp.com : null;
  return (
    <>
      <PageHeader title="Chat" subtitle="Converse com qualquer pessoa do painel. Dá para mandar texto, foto e áudio." />
      <ChatBoard initialPeers={peers} initialPeer={peers.some((p) => p.id === wanted) ? wanted : null} />
    </>
  );
}
