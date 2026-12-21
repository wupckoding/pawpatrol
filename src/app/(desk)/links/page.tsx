import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { linksOf, reportsOf } from "@/lib/data";
import { PageHeader } from "@/components/ui";
import { LinksBoard } from "@/components/links-board";

export const metadata: Metadata = { title: "Meus links" };

export default async function MyLinks() {
  const user = await requireUser();
  if (user.role === "admin") redirect("/admin/links");
  const [links, reports] = await Promise.all([linksOf(user.id), reportsOf(user.id)]);
  const team = reports.filter((p) => p.active).map((p) => ({ id: p.id, name: p.name }));
  const pending = links.filter((l) => l.status === "pending").length;

  return (
    <>
      <PageHeader
        title="Meus links"
        subtitle={
          links.length
            ? `${pending} pendente${pending === 1 ? "" : "s"} de ${links.length}. Copie o link, confira no seu navegador e marque o resultado.`
            : "Seus links aparecem aqui quando o administrador enviar."
        }
      />
      <section className="card rise overflow-hidden rounded-[22px]" style={{ "--i": 1 } as React.CSSProperties}>
        <LinksBoard links={links} team={team} />
      </section>
    </>
  );
}
