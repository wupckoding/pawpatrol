import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { pdfList } from "@/lib/data";
import { PageHeader } from "@/components/ui";
import { PdfBoard } from "@/components/pdf-board";

export const metadata: Metadata = { title: "PDFs" };

/** PDFs que a administração deixou no painel: todo mundo abre e baixa; o admin sobe, renomeia e exclui. */
export default async function PdfsPage() {
  const me = await requireUser();
  const isAdmin = me.role === "admin";
  return (
    <>
      <PageHeader title="PDFs" subtitle={isAdmin ? "Suba os PDFs que o time precisa. Todo mundo consegue abrir e baixar." : "Materiais em PDF da administração. Toque para abrir ou baixar."} />
      <PdfBoard pdfs={await pdfList()} isAdmin={isAdmin} />
    </>
  );
}
