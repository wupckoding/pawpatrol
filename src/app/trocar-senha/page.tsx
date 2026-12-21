import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { KeyRound } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { logout } from "@/lib/actions";
import { PasswordForm } from "@/components/forms";

export const metadata: Metadata = { title: "Crie sua senha" };

/** Primeiro acesso: a senha provisória precisa ser trocada antes de usar o painel. */
export default async function FirstPasswordPage() {
  const user = await requireUser({ allowPasswordChange: true });
  if (!user.must_change_password) redirect("/settings");
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="card rise w-full max-w-md rounded-[22px] p-6 sm:p-8">
        <span className="float mb-5 grid size-12 place-content-center rounded-2xl bg-accent-soft text-accent-ink">
          <KeyRound className="size-6" aria-hidden />
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">Olá, {user.name.split(" ")[0]}! Crie sua senha</h1>
        <p className="mb-6 mt-1.5 text-sm text-ink-2">A senha provisória só vale para este primeiro acesso. Escolha uma que só você saiba.</p>
        <PasswordForm />
        <form action={logout} className="mt-4 border-t border-line pt-4">
          <button className="cursor-pointer rounded-md text-[13px] font-medium text-ink-2 hover:text-ink hover:underline">Sair e entrar com outra conta</button>
        </form>
      </div>
    </main>
  );
}
