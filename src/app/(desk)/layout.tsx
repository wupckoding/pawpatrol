import { cookies } from "next/headers";
import { requireUser } from "@/lib/auth";
import { Shell } from "@/components/shell";

/** Tudo dentro de (desk) exige login e ganha a barra lateral, a barra superior e a busca. */
export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const theme = (await cookies()).get("pp_theme")?.value === "light" ? "light" : "dark";
  return (
    <Shell me={{ name: user.name, username: user.username, color: user.color, role: user.role }} theme={theme} demo={process.env.SEED_DEMO === "true"}>
      {children}
    </Shell>
  );
}
