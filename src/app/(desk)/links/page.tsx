import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { linksOf } from "@/lib/data";
import { Window } from "@/components/ui";
import { LinksBoard } from "@/components/links-board";

export const metadata: Metadata = { title: "Meus links" };

export default async function MyLinks() {
  const user = await requireUser();
  const links = await linksOf(user.id);
  const pending = links.filter((l) => l.status === "pending").length;
  return (
    <Window
      title="Meus links"
      toolbar={
        <span className="text-xs text-ink-2">
          {links.length} links · <strong className="font-semibold text-ink">{pending}</strong> pendentes
        </span>
      }
    >
      <LinksBoard links={links} />
    </Window>
  );
}
