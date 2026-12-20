import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Fingerprint, Lock, PawPrint, ShieldCheck } from "lucide-react";
import { getUser } from "@/lib/auth";
import { LoginForm } from "@/components/forms";
import { CodeRain, Scramble, Terminal, type TermLine } from "@/components/fx";

export const metadata: Metadata = { title: "Entrar" };

/** O que o terminal "digita": só fatos verdadeiros sobre o painel. */
const BOOT: TermLine[] = [
  { text: "pawpatrol --status", tone: "cmd" },
  { text: "painel online", tone: "ok" },
  { text: "banco de dados conectado", tone: "ok" },
  { text: "senhas protegidas com Argon2id", tone: "ok" },
  { text: "limite de tentativas de login ativo", tone: "ok" },
  { text: "aguardando credenciais", tone: "cmd" },
];

/** Emblema: a pata no centro de anéis girando, com um feixe de radar. */
function Emblem() {
  return (
    <div className="relative size-24" aria-hidden>
      <svg viewBox="0 0 100 100" className="absolute inset-0 size-full">
        <circle
          cx="50"
          cy="50"
          r="47"
          fill="none"
          stroke="var(--accent)"
          strokeOpacity="0.35"
          strokeWidth="1"
          strokeDasharray="2 7"
          className="spin-slow"
        />
        <circle
          cx="50"
          cy="50"
          r="40"
          fill="none"
          stroke="var(--accent)"
          strokeWidth="1.5"
          strokeDasharray="60 190"
          strokeLinecap="round"
          className="spin-rev"
          style={{ "--spin": "6s" } as React.CSSProperties}
        />
        <circle
          cx="50"
          cy="50"
          r="40"
          fill="none"
          stroke="var(--accent-2)"
          strokeWidth="1.5"
          strokeDasharray="24 226"
          strokeLinecap="round"
          className="spin-slow"
          style={{ "--spin": "9s" } as React.CSSProperties}
        />
      </svg>
      <div className="radar-sweep absolute inset-[14px] rounded-full opacity-70" />
      <span className="absolute inset-[22px] grid place-content-center rounded-full bg-gradient-to-br from-[#ffb340] to-[#ff5a3c] text-white shadow-[0_0_34px_-4px_rgb(255_120_60/0.9)]">
        <PawPrint className="size-6" strokeWidth={2.4} />
      </span>
    </div>
  );
}

export default async function LoginPage() {
  if (await getUser()) redirect("/");
  const demo = process.env.SEED_DEMO === "true";

  return (
    // A tela de login é sempre escura, seja qual for o tema escolhido no painel.
    <main
      data-theme="dark"
      className="relative isolate grid min-h-dvh overflow-hidden bg-bg text-ink lg:grid-cols-[1.1fr_1fr]"
    >
      <CodeRain className="absolute inset-0 -z-20 size-full opacity-90" />
      {/* Escurece o centro para o texto ficar legível por cima da chuva de código. */}
      <div
        className="absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_center,rgb(4_7_12/0.7)_0%,rgb(4_7_12/0.35)_60%,rgb(4_7_12/0)_100%)]"
        aria-hidden
      />
      <div className="scan-fx -z-10" aria-hidden />

      {/* Lado da marca (só em telas grandes) */}
      <section className="relative hidden flex-col p-12 lg:flex">
        <div className="rise flex items-center gap-3">
          <span className="grid size-11 place-content-center rounded-2xl bg-gradient-to-br from-[#ffb340] to-[#ff5a3c] text-white shadow-[0_0_30px_-6px_rgb(255_120_60/0.9)]">
            <PawPrint className="size-6" strokeWidth={2.4} aria-hidden />
          </span>
          <span className="text-lg font-semibold tracking-tight">
            PawPatrol
          </span>
          <span className="ml-2 inline-flex items-center gap-2 rounded-full border border-line-2 bg-surface/70 px-3 py-1 font-mono text-[11px] font-semibold tracking-widest text-ok-ink backdrop-blur">
            <span className="live-dot" aria-hidden /> ONLINE
          </span>
        </div>

        <div className="my-auto max-w-xl">
          <p
            className="rise font-mono text-xs font-semibold tracking-[0.3em] text-accent"
            style={{ "--i": 1 } as React.CSSProperties}
          >
            {"// CENTRAL DE VERIFICAÇÃO"}
          </p>
          <h2
            className="rise neon mt-4 text-4xl font-semibold xl:text-5xl leading-[1.05] tracking-tight"
            style={{ "--i": 2 } as React.CSSProperties}
          >
            <Scramble text="Todos os links do time," delay={250} />
            <br />
            <span
              className="glitch bg-gradient-to-r from-accent to-accent-2 bg-clip-text text-transparent"
              data-text="verificados um a um."
            >
              verificados um a um.
            </span>
          </h2>
          <p
            className="rise mt-5 max-w-md text-base leading-relaxed text-ink-2"
            style={{ "--i": 3 } as React.CSSProperties}
          >
            Cada pessoa vê os próprios links, marca o que funciona e o que
            quebrou, e o time acompanha tudo em tempo real.
          </p>

          <div
            className="rise card beam mt-10 max-w-md rounded-2xl bg-surface/80 backdrop-blur"
            style={{ "--i": 4 } as React.CSSProperties}
            aria-hidden
          >
            <div className="flex items-center gap-1.5 border-b border-line px-4 py-2.5">
              <span className="size-2.5 rounded-full bg-bad" />
              <span className="size-2.5 rounded-full bg-warn" />
              <span className="size-2.5 rounded-full bg-ok" />
              <span className="ml-3 font-mono text-[11px] text-ink-3">
                pawpatrol@painel: ~
              </span>
            </div>
            <div className="min-h-[196px] px-4 py-3">
              <Terminal lines={BOOT} />
            </div>
          </div>
        </div>

        <p
          className="rise flex items-center gap-2 font-mono text-[11px] tracking-wider text-ink-3"
          style={{ "--i": 6 } as React.CSSProperties}
        >
          <Lock className="size-3.5" aria-hidden /> SESSÃO MONITORADA · ACESSOS
          FICAM REGISTRADOS
        </p>
      </section>

      {/* Formulário */}
      <section className="grid place-items-center px-5 py-10">
        <div className="w-full max-w-sm">
          <div className="relative">
            <div className="hud" aria-hidden />
            <div className="rise card-pop beam rounded-3xl bg-surface/85 p-7 backdrop-blur-md sm:p-8">
              <div className="mb-7 flex flex-col items-center text-center">
                <Emblem />
                <p className="mt-5 inline-flex items-center gap-2 font-mono text-[11px] font-semibold tracking-[0.25em] text-accent">
                  <Fingerprint className="size-3.5 glow-pulse" aria-hidden />{" "}
                  ACESSO RESTRITO
                </p>
                <h1 className="neon mt-2 text-[28px] font-semibold tracking-tight">
                  <Scramble text="Entrar" delay={500} duration={600} />
                </h1>
                <p className="mt-1.5 text-sm text-ink-2">
                  Use a conta que o administrador criou para você.
                </p>
              </div>

              <div className="rise" style={{ "--i": 3 } as React.CSSProperties}>
                <LoginForm />
              </div>

              {demo && (
                <div
                  className="rise mt-6 rounded-2xl border border-warn/50 bg-warn/12 p-4 text-[13px] text-warn-ink"
                  style={{ "--i": 4 } as React.CSSProperties}
                >
                  <p className="font-semibold">Modo demonstração</p>
                  <p className="mt-1">
                    Admin:{" "}
                    <code className="font-mono font-semibold">admin</code> /{" "}
                    <code className="font-mono font-semibold">
                      PawPatrol-Admin-1
                    </code>
                  </p>
                  <p>
                    Funcionário:{" "}
                    <code className="font-mono font-semibold">maria</code> /{" "}
                    <code className="font-mono font-semibold">
                      PawPatrol-Func-1
                    </code>
                  </p>
                </div>
              )}
            </div>
          </div>

          <p
            className="rise mt-8 flex items-center justify-center gap-1.5 text-xs text-ink-2"
            style={{ "--i": 5 } as React.CSSProperties}
          >
            <ShieldCheck className="size-4 text-ok" aria-hidden /> Acesso
            restrito ao time PawPatrol.
          </p>
        </div>
      </section>
    </main>
  );
}
