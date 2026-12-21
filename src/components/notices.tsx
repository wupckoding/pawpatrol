"use client";

import { useState, useTransition } from "react";
import { CircleCheck, Info, Megaphone, Trash2, TriangleAlert } from "lucide-react";
import { postNotice, removeNotice } from "@/lib/actions";
import type { Notice } from "@/lib/data";
import { since } from "@/lib/format";
import { play } from "@/lib/sound";
import { ConfirmButton } from "./dialog";
import { Feedback, Submit, useForm } from "./forms";
import { cx } from "./ui";

const TONE = {
  info: { label: "Informação", box: "bg-accent-soft text-accent-ink", Icon: Info },
  warn: { label: "Atenção", box: "bg-warn/15 text-warn-ink", Icon: TriangleAlert },
  bad: { label: "Urgente", box: "bg-bad/15 text-bad-ink", Icon: Megaphone },
  ok: { label: "Boa notícia", box: "bg-ok/15 text-ok-ink", Icon: CircleCheck },
} as const;

/** Banners de aviso no topo do painel, para todo mundo. O admin pode remover. */
export function NoticeBanners({ notices, canRemove }: { notices: Notice[]; canRemove: boolean }) {
  const [, start] = useTransition();
  if (notices.length === 0) return null;
  return (
    <ul className="mb-5 space-y-2" aria-label="Avisos">
      {notices.map((n) => {
        const { box, Icon } = TONE[n.tone];
        return (
          <li key={n.id} className={cx("rise flex items-start gap-3 rounded-2xl px-4 py-3", box)}>
            <Icon className="mt-0.5 size-5 shrink-0" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="whitespace-pre-wrap break-words text-[15px] font-medium leading-snug">{n.body}</p>
              <p className="mt-0.5 text-xs opacity-75">
                {n.author ?? "Administração"} · {since(n.s)}
              </p>
            </div>
            {canRemove && (
              <ConfirmButton
                className="press -my-1 -mr-1.5 grid size-9 shrink-0 cursor-pointer place-content-center rounded-full hover:bg-black/10"
                aria-label="Remover aviso"
                title="Remover aviso"
                message="O banner some do painel de todo mundo."
                confirmLabel="Remover"
                danger
                onConfirm={() => start(() => removeNotice(n.id))}
              >
                <Trash2 className="size-4" aria-hidden />
              </ConfirmButton>
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Formulário do admin para publicar um banner. */
export function NoticeForm() {
  const [tone, setTone] = useState<keyof typeof TONE>("info");
  const [state, onSubmit, pending] = useForm(postNotice, (form) => {
    form.reset();
    setTone("info");
    play("send");
  });
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor="notice-body" className="label">
          Aviso
        </label>
        <textarea id="notice-body" name="body" required minLength={3} maxLength={280} rows={3} className="field !h-auto resize-none !py-2.5" placeholder="Ex.: Hoje o fechamento é às 18h. Terminem os links antes." />
      </div>
      <div>
        <span className="label">Tipo</span>
        <input type="hidden" name="tone" value={tone} />
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tipo do aviso">
          {(Object.keys(TONE) as (keyof typeof TONE)[]).map((k) => (
            <button key={k} type="button" aria-pressed={tone === k} onClick={() => setTone(k)} className={cx("press h-9 cursor-pointer rounded-full px-3.5 text-[14px] font-medium", TONE[k].box, tone === k ? "ring-2 ring-current" : "opacity-60")}>
              {TONE[k].label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label htmlFor="notice-hours" className="label">
          Fica no painel
        </label>
        <select id="notice-hours" name="hours" className="field" defaultValue="0">
          <option value="0">Até eu remover</option>
          <option value="1">Por 1 hora</option>
          <option value="8">Por 8 horas</option>
          <option value="24">Por 1 dia</option>
          <option value="168">Por 1 semana</option>
        </select>
      </div>
      <p className="text-[13px] leading-snug text-ink-3">Aparece no topo do painel de todo mundo, e cada pessoa recebe um aviso com som.</p>
      <Feedback state={state} />
      <Submit pending={pending} className="w-full">
        <Megaphone className="size-4" aria-hidden /> Publicar aviso
      </Submit>
    </form>
  );
}
