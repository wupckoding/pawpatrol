import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth";
import { badges } from "@/lib/data";
import { Shell } from "@/components/shell";

/** Tudo dentro de (desk) exige login e ganha a barra lateral, a barra superior e a busca. */
export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const theme = (await cookies()).get("pp_theme")?.value === "light" ? "light" : "dark";
  const n = await badges(user.id, user.role === "admin");
  return (
    <Shell
      me={{ name: user.name, username: user.username, color: user.color, avatar: user.avatar, role: user.role }}
      theme={theme}
      demo={process.env.SEED_DEMO === "true"}
      badges={{ "/links": n.pending, "/admin/audit": n.proofs, "/admin/links": n.stock, "/admin/activity": n.online }}
    >
      {children}
    </Shell>
  );
}
