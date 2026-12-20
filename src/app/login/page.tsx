import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Check, PawPrint, ShieldCheck, TriangleAlert } from "lucide-react";
import { getUser } from "@/lib/auth";
import { LoginForm } from "@/components/forms";

export const metadata: Metadata = { title: "Entrar" };

/** Cartões decorativos do lado esquerdo: uma amostra do painel. */
function Preview() {
  const rows = [
    { name: "Página de vendas", ok: true },
    { name: "Formulário de contato", ok: true },
    { name: "Link da promoção", ok: false },
  ];
  return (
    <div className="relative mx-auto mt-12 w-full max-w-sm" aria-hidden>
      <div className="float rounded-3xl bg-white p-5 text-[#12131a] shadow-[0_30px_60px_-20px_rgb(0_0_0/0.45)]">
        <p className="text-xs font-medium text-[#565b6e]">Progresso de hoje</p>
        <p className="mt-1 text-3xl font-semibold tracking-tight">
          72<span className="text-lg text-[#565b6e]">%</span>
        </p>
        <div className="mt-3 flex h-2 gap-0.5 overflow-hidden rounded-full bg-[#eceef6]">
          <span className="grow-x w-[64%] rounded-full bg-[#17a34a]" />
          <span className="grow-x w-[8%] rounded-full bg-[#ef4444]" />
        </div>
        <ul className="mt-4 space-y-2.5">
          {rows.map((r, i) => (
            <li key={r.name} className="row-in flex items-center gap-2.5 text-sm" style={{ "--i": i + 4 } as React.CSSProperties}>
              <span className={`grid size-6 place-content-center rounded-full ${r.ok ? "bg-[#17a34a]/15 text-[#12813b]" : "bg-[#ef4444]/15 text-[#cf2a2a]"}`}>
                {r.ok ? <Check className="size-3.5" strokeWidth={3} /> : <TriangleAlert className="size-3.5" strokeWidth={2.5} />}
              </span>
              <span className="font-medium">{r.name}</span>
              <span className="ml-auto text-xs text-[#6f7589]">{r.ok ? "Funciona" : "Quebrado"}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="float absolute -bottom-8 -right-6 rounded-2xl bg-white px-4 py-3 text-[#12131a] shadow-[0_20px_40px_-16px_rgb(0_0_0/0.45)] [animation-delay:-2.5s]">
        <p className="flex items-center gap-2 text-sm font-semibold">
          <span className="online-dot size-2.5 rounded-full bg-[#17a34a]" /> 4 pessoas online
        </p>
      </div>
    </div>
  );
}

export default async function LoginPage() {
  if (await getUser()) redirect("/");
  const demo = process.env.SEED_DEMO === "true";

  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      {/* Lado da marca (só em telas grandes) */}
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-[#5b5bf6] via-[#6a4ff0] to-[#3a2bb8] p-12 text-white lg:flex lg:flex-col">
        <div className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-white/10 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-32 -left-20 size-[28rem] rounded-full bg-[#ff8a00]/25 blur-3xl" aria-hidden />
        <div className="rise relative flex items-center gap-3">
          <span className="grid size-11 place-content-center rounded-2xl bg-white/15 backdrop-blur">
            <PawPrint className="size-6" strokeWidth={2.4} aria-hidden />
          </span>
          <span className="text-lg font-semibold tracking-tight">PawPatrol</span>
        </div>
        <div className="relative my-auto">
          <h2 className="rise max-w-md text-4xl font-semibold leading-[1.1] tracking-tight" style={{ "--i": 1 } as React.CSSProperties}>
            Todos os links do time, verificados um a um.
          </h2>
          <p className="rise mt-4 max-w-md text-base leading-relaxed text-white/80" style={{ "--i": 2 } as React.CSSProperties}>
            Cada pessoa vê os próprios links, marca o que funciona e o que quebrou, e o time acompanha tudo em tempo real.
          </p>
          <div className="rise" style={{ "--i": 3 } as React.CSSProperties}>
            <Preview />
          </div>
        </div>
      </section>

      {/* Formulário */}
      <section className="grid place-items-center px-5 py-10">
        <div className="w-full max-w-sm">
          <div className="rise mb-8">
            <span className="float mb-5 grid size-14 place-content-center rounded-2xl bg-gradient-to-br from-[#ffb340] to-[#ff5a3c] text-white shadow-[0_14px_30px_-10px_rgb(255_90_60/0.7)] lg:hidden">
              <PawPrint className="size-7" strokeWidth={2.4} aria-hidden />
            </span>
            <h1 className="text-[28px] font-semibold tracking-tight">Entrar</h1>
            <p className="mt-1.5 text-sm text-ink-2">Use a conta que o administrador criou para você.</p>
          </div>
          <div className="rise" style={{ "--i": 2 } as React.CSSProperties}>
            <LoginForm />
          </div>

          {demo && (
            <div className="rise mt-6 rounded-2xl border border-warn/50 bg-warn/12 p-4 text-[13px] text-warn-ink" style={{ "--i": 3 } as React.CSSProperties}>
              <p className="font-semibold">Modo demonstração</p>
              <p className="mt-1">
                Admin: <code className="font-mono font-semibold">admin</code> / <code className="font-mono font-semibold">PawPatrol-Admin-1</code>
              </p>
              <p>
                Funcionário: <code className="font-mono font-semibold">maria</code> / <code className="font-mono font-semibold">PawPatrol-Func-1</code>
              </p>
            </div>
          )}

          <p className="rise mt-6 flex items-center gap-1.5 text-xs text-ink-2" style={{ "--i": 4 } as React.CSSProperties}>
            <ShieldCheck className="size-4" aria-hidden /> Acesso restrito ao time PawPatrol.
          </p>
        </div>
      </section>
    </main>
  );
}
