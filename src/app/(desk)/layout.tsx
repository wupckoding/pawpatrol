import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth";
import { chatUnread } from "@/lib/chat";
import { badges, notices, workState } from "@/lib/data";
import { q } from "@/lib/db";
import { Shell } from "@/components/shell";

/** Tudo dentro de (desk) exige login e ganha a barra lateral, a barra superior e a busca. */
export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const theme = (await cookies()).get("pp_theme")?.value === "light" ? "light" : "dark";
  const [n, banners, work, talk, [{ news }]] = await Promise.all([
    badges(user.id, user.role === "admin"),
    notices(),
    workState(),
    chatUnread(user, 2147483647),
    q<{ news: number }>(
      `select (select count(*) from notices n, users u where u.id = $1 and n.id > u.notices_seen and n.created_by is distinct from $1)::int news`,
      [user.id],
    ),
  ]);
  return (
    <Shell
      me={{ id: user.id, name: user.name, username: user.username, color: user.color, avatar: user.avatar, role: user.role }}
      theme={theme}
      demo={process.env.SEED_DEMO === "true"}
      badges={{ "/links": n.pending, "/admin/audit": n.proofs, "/admin/links": n.stock, "/admin/activity": n.online, "/chat": talk.unread, "/avisos": news }}
      notices={banners}
      work={work}
    >
      {children}
    </Shell>
  );
}
