import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth";
import { badges, notices } from "@/lib/data";
import { q } from "@/lib/db";
import { Shell } from "@/components/shell";

/** Tudo dentro de (desk) exige login e ganha a barra lateral, a barra superior e a busca. */
export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const theme = (await cookies()).get("pp_theme")?.value === "light" ? "light" : "dark";
  const [n, banners, [{ chat }]] = await Promise.all([
    badges(user.id, user.role === "admin"),
    notices(),
    q<{ chat: number }>("select count(*)::int chat from messages where to_id = $1 and read_at is null", [user.id]),
  ]);
  return (
    <Shell
      me={{ id: user.id, name: user.name, username: user.username, color: user.color, avatar: user.avatar, role: user.role }}
      theme={theme}
      demo={process.env.SEED_DEMO === "true"}
      badges={{ "/links": n.pending, "/admin/audit": n.proofs, "/admin/links": n.stock, "/admin/activity": n.online, "/chat": chat }}
      notices={banners}
    >
      {children}
    </Shell>
  );
}
