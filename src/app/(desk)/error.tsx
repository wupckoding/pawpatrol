"use client";

import { TriangleAlert } from "lucide-react";

export default function DeskError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="card mx-auto mt-10 grid max-w-md place-items-center gap-3 rounded-[22px] p-8 text-center" role="alert">
      <span className="grid size-14 place-content-center rounded-2xl bg-bad/12 text-bad-ink">
        <TriangleAlert className="size-6" aria-hidden />
      </span>
      <h1 className="text-lg font-semibold">Algo deu errado</h1>
      <p className="text-sm text-ink-2">Não foi possível carregar esta página. Tente de novo; se continuar, avise o administrador.</p>
      <button className="btn btn-primary mt-1" onClick={reset}>
        Tentar de novo
      </button>
    </div>
  );
}
