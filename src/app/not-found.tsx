import Link from "next/link";
import { PawPrint } from "lucide-react";

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-4">
      <div className="card rise grid max-w-md place-items-center gap-3 rounded-[22px] p-8 text-center">
        <span className="float grid size-14 place-content-center rounded-2xl bg-accent-soft text-accent-ink">
          <PawPrint className="size-6" aria-hidden />
        </span>
        <h1 className="text-lg font-semibold">Página não encontrada</h1>
        <p className="text-sm text-ink-2">Esse endereço não existe no PawPatrol.</p>
        <Link href="/" className="btn btn-primary mt-1">
          Voltar ao início
        </Link>
      </div>
    </main>
  );
}
