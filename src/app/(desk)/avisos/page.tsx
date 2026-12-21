import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { noticeFeed } from "@/lib/data";
import { PageHeader } from "@/components/ui";
import { NoticeBoard } from "@/components/notices";

export const metadata: Metadata = { title: "Avisos" };

/** Avisos importantes da administração para todo mundo: texto, foto e áudio. Abrir a aba marca tudo como lido. */
export default async function NoticesPage() {
  const me = await requireUser();
  const list = await noticeFeed();
  await q("update users set notices_seen = $2 where id = $1 and notices_seen < $2", [me.id, list[0]?.id ?? 0]);
  const isAdmin = me.role === "admin";
  return (
    <>
      <PageHeader
        title="Avisos"
        subtitle={isAdmin ? "Envie um aviso importante para todos os usuários: escreva, coloque foto ou áudio, e edite quando precisar." : "Avisos importantes da administração. Fique de olho: os novos chegam com notificação e som."}
      />
      <NoticeBoard notices={list} isAdmin={isAdmin} />
    </>
  );
}
