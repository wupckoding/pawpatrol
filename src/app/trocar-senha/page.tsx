import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { KeyRound } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { PasswordForm } from "@/components/forms";

export const metadata: Metadata = { title: "Crie sua senha" };

export default async function FirstPasswordPage() {
  const user = await requireUser({ allowPasswordChange: true });
  if (!user.must_change_password) redirect("/settings");
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="glass rise w-full max-w-sm rounded-2xl p-6">
        <div className="mb-5 flex items-center gap-3">
          <div className="grid size-11 place-content-center rounded-xl bg-accent/20 text-[#6cb6ff]">
            <KeyRound className="size-5" aria-hidden />
          </div>
          <div>
            <h1 className="text-base font-semibold">Olá, {user.name.split(" ")[0]}! Crie sua senha</h1>
            <p className="text-[13px] text-ink-2">A senha provisória só vale para este primeiro acesso.</p>
          </div>
        </div>
        <PasswordForm />
      </div>
    </main>
  );
}
