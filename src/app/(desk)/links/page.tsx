import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { linksOf } from "@/lib/data";
import { PageHeader } from "@/components/ui";
import { LinksBoard } from "@/components/links-board";

export const metadata: Metadata = { title: "Meus links" };

export default async function MyLinks() {
  const user = await requireUser();
  if (user.role === "admin") redirect("/admin/links");
  const links = await linksOf(user.id);
  const pending = links.filter((l) => l.status === "pending").length;

  return (
    <>
      <PageHeader
        title="Meus links"
        subtitle={
          links.length
            ? `${pending} pendente${pending === 1 ? "" : "s"} de ${links.length}. Abra o link, confira e marque o resultado.`
            : "Seus links aparecem aqui quando o administrador enviar."
        }
      />
      <section className="card rise overflow-hidden rounded-3xl" style={{ "--i": 1 } as React.CSSProperties}>
        <LinksBoard links={links} />
      </section>
    </>
  );
}
