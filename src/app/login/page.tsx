import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PawPrint, ShieldCheck } from "lucide-react";
import { getUser } from "@/lib/auth";
import { LoginForm } from "@/components/forms";

export const metadata: Metadata = { title: "Entrar" };

export default async function LoginPage() {
  if (await getUser()) redirect("/");
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="rise mb-6 flex flex-col items-center text-center">
          <div className="float mb-4 grid size-20 place-content-center rounded-[22px] bg-gradient-to-br from-[#ffb340] to-[#ff375f] shadow-[inset_0_1px_0_rgb(255_255_255/0.45),0_18px_40px_-10px_rgb(255_55_95/0.6)]">
            <PawPrint className="size-10 text-white" strokeWidth={2.2} aria-hidden />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight">PawPatrol</h1>
          <p className="mt-1 text-sm text-ink-2">Entre com a conta que o administrador criou para você.</p>
        </div>
        <div className="glass rise rounded-2xl p-6" style={{ "--i": 2 } as React.CSSProperties}>
          <LoginForm />
        </div>
        <p className="rise mt-5 flex items-center justify-center gap-1.5 text-xs text-ink-2" style={{ "--i": 4 } as React.CSSProperties}>
          <ShieldCheck className="size-3.5" aria-hidden /> Acesso restrito ao time PawPatrol.
        </p>
      </div>
    </main>
  );
}
