import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PawPrint } from "lucide-react";
import { getUser } from "@/lib/auth";
import { LoginForm } from "@/components/forms";
import { BigClock, PawTrail } from "@/components/fx";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage() {
  if (await getUser()) redirect("/");
  const demo = process.env.SEED_DEMO === "true";

  return (
    <main className="grid min-h-dvh gap-3 p-3 lg:grid-cols-[1.25fr_1fr]">
      {/* Lado da marca (só em telas grandes) */}
      <section data-theme="dark" className="rise relative hidden flex-col justify-between overflow-hidden rounded-[32px] bg-[#15191a] p-10 text-white lg:flex xl:p-14">
        <PawTrail />
        <p className="relative text-[20px] font-semibold tracking-[-0.03em]">PawPatrol</p>
        <div className="relative">
          <BigClock />
          <h2 className="mt-6 max-w-md text-[22px] leading-snug text-white/70">Os links do time, verificados um a um.</h2>
        </div>
      </section>

      {/* Formulário */}
      <section className="grid place-items-center px-3 py-10">
        <div className="w-full max-w-[360px]">
          <span className="pop mb-8 grid size-14 place-content-center rounded-full bg-accent text-on-accent">
            <PawPrint className="size-7" strokeWidth={2.2} aria-hidden />
          </span>
          <div className="rise mb-8" style={{ "--i": 1 } as React.CSSProperties}>
            <h1 className="text-[44px] font-semibold leading-none tracking-[-0.045em]">Entrar</h1>
            <p className="mt-3 text-[16px] text-ink-2">Use a conta que o administrador criou para você.</p>
          </div>
          <div className="rise" style={{ "--i": 2 } as React.CSSProperties}>
            <LoginForm />
          </div>

          {demo && (
            <div className="rise mt-6 rounded-2xl bg-surface p-4 text-[14px] text-ink-2" style={{ "--i": 3 } as React.CSSProperties}>
              <p className="font-semibold text-ink">Contas de demonstração</p>
              <p className="mt-1">
                Admin: <code className="font-mono text-[13px] text-ink">admin</code> / <code className="font-mono text-[13px] text-ink">PawPatrol-Admin-1</code>
              </p>
              <p>
                Funcionário: <code className="font-mono text-[13px] text-ink">maria</code> / <code className="font-mono text-[13px] text-ink">PawPatrol-Func-1</code>
              </p>
            </div>
          )}

          <p className="rise mt-8 text-[14px] text-ink-3" style={{ "--i": 4 } as React.CSSProperties}>
            Esqueceu a senha? Peça uma nova ao administrador.
          </p>
        </div>
      </section>
    </main>
  );
}
