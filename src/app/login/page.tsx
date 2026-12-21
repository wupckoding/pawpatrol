import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Camera, Lock, PawPrint, ShieldCheck, Target, Users } from "lucide-react";
import { getUser } from "@/lib/auth";
import { LoginForm } from "@/components/forms";
import { BigClock } from "@/components/fx";

export const metadata: Metadata = { title: "Entrar" };

/** O que o painel faz, em três cartões de vidro. */
const POINTS = [
  { Icon: Users, tone: "bg-accent", title: "Cada um com os seus links", text: "O admin distribui; cada pessoa verifica os dela." },
  { Icon: Camera, tone: "bg-ok", title: "Prova de trabalho", text: "Prints-surpresa e tempo mínimo em cada link." },
  { Icon: Target, tone: "bg-warn", title: "Links-isca", text: "Respostas conhecidas mostram quem confere de verdade." },
];

export default async function LoginPage() {
  if (await getUser()) redirect("/");
  const demo = process.env.SEED_DEMO === "true";

  return (
    // A tela de login é sempre escura, seja qual for o tema escolhido no painel.
    <main data-theme="dark" className="relative isolate grid min-h-dvh overflow-hidden bg-black text-ink lg:grid-cols-[1.15fr_1fr]">
      <div className="aurora -z-10" aria-hidden>
        <i />
        <i />
        <i />
      </div>

      {/* Lado da marca (só em telas grandes) */}
      <section className="relative hidden flex-col p-12 lg:flex xl:p-16">
        <div className="rise flex items-center gap-3">
          <span className="grid size-11 place-content-center rounded-[13px] bg-gradient-to-b from-[#ffb340] to-[#ff5a3c] text-white shadow-[0_8px_24px_-6px_rgb(255_90_60/0.8)]">
            <PawPrint className="size-6" strokeWidth={2.4} aria-hidden />
          </span>
          <span className="text-[19px] font-semibold tracking-tight">PawPatrol</span>
        </div>

        <div className="my-auto">
          <div className="rise" style={{ "--i": 1 } as React.CSSProperties}>
            <BigClock />
          </div>
          <h2 className="rise mt-8 max-w-lg text-[34px] font-bold leading-[1.1] tracking-[-0.03em] xl:text-[40px]" style={{ "--i": 2 } as React.CSSProperties}>
            Todos os links do time, <span className="text-white/55">verificados um a um.</span>
          </h2>

          <ul className="mt-9 grid max-w-lg gap-3">
            {POINTS.map(({ Icon, tone, title, text }, i) => (
              <li key={title} className="rise glass flex items-center gap-3.5 rounded-[20px] p-3.5 ring-1 ring-white/10" style={{ "--i": i + 3 } as React.CSSProperties}>
                <span className={`grid size-10 shrink-0 place-content-center rounded-[11px] text-white ${tone}`}>
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold">{title}</span>
                  <span className="block text-[14px] leading-snug text-white/60">{text}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="rise flex items-center gap-2 text-[13px] text-white/50" style={{ "--i": 7 } as React.CSSProperties}>
          <Lock className="size-3.5" aria-hidden /> Sessão protegida. Os acessos ficam registrados.
        </p>
      </section>

      {/* Formulário */}
      <section className="grid place-items-center px-5 py-10">
        <div className="w-full max-w-[380px]">
          <div className="pop glass rounded-[28px] p-7 shadow-[0_40px_100px_-30px_rgb(0_0_0/0.9)] ring-1 ring-white/10 sm:p-8">
            <div className="mb-7 flex flex-col items-center text-center">
              <span className="float grid size-[72px] place-content-center rounded-[20px] bg-gradient-to-b from-[#ffb340] to-[#ff5a3c] text-white shadow-[0_16px_40px_-10px_rgb(255_90_60/0.8)]">
                <PawPrint className="size-9" strokeWidth={2.3} aria-hidden />
              </span>
              <h1 className="mt-5 text-[28px] font-bold tracking-[-0.025em]">Entrar</h1>
              <p className="mt-1 text-[15px] text-ink-2">Use a conta que o administrador criou para você.</p>
            </div>

            <div className="rise" style={{ "--i": 2 } as React.CSSProperties}>
              <LoginForm />
            </div>

            {demo && (
              <div className="rise mt-6 rounded-2xl bg-warn/14 p-4 text-[13px] text-warn-ink" style={{ "--i": 4 } as React.CSSProperties}>
                <p className="font-semibold">Modo demonstração</p>
                <p className="mt-1">
                  Admin: <code className="font-mono font-semibold">admin</code> / <code className="font-mono font-semibold">PawPatrol-Admin-1</code>
                </p>
                <p>
                  Funcionário: <code className="font-mono font-semibold">maria</code> / <code className="font-mono font-semibold">PawPatrol-Func-1</code>
                </p>
              </div>
            )}
          </div>

          <p className="rise mt-7 flex items-center justify-center gap-1.5 text-[13px] text-white/55" style={{ "--i": 5 } as React.CSSProperties}>
            <ShieldCheck className="size-4 text-ok" aria-hidden /> Acesso restrito ao time PawPatrol.
          </p>
        </div>
      </section>
    </main>
  );
}
