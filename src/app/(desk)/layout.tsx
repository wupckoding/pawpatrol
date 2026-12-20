import { requireUser } from "@/lib/auth";
import { Shell } from "@/components/shell";

export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return <Shell me={{ name: user.name, color: user.color, role: user.role }}>{children}</Shell>;
}
