import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { live } from "@/lib/data";
import { PageHeader } from "@/components/ui";
import { LiveBoard } from "@/components/live-board";

export const metadata: Metadata = { title: "Ao vivo" };

/** Quem está trabalhando agora: a tela se atualiza sozinha a cada poucos segundos. */
export default async function LivePage() {
  await requireAdmin();
  return (
    <>
      <PageHeader
        title="Ao vivo"
        subtitle="Quem está trabalhando neste momento, em qual link, e o ritmo do time na última hora. Tempo ativo é um indicador, não um relógio de ponto: compare com os links verificados."
      />
      <LiveBoard initial={await live()} />
    </>
  );
}
