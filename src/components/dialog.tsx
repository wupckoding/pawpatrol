"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { LoaderCircle } from "lucide-react";
import { cx } from "./ui";

const noop = () => () => {};
/** true só no navegador: o diálogo vai para o <body>, que não existe ao montar a página no servidor. */
const useMounted = () =>
  useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );

/**
 * Alerta no estilo do iOS, no lugar do confirm() do navegador.
 * `typed`: palavra que a pessoa precisa digitar para liberar o botão (para ações que apagam muita coisa).
 */
export function Alert({
  title,
  message,
  confirmLabel = "Confirmar",
  danger,
  typed,
  busy,
  onConfirm,
  onClose,
}: {
  title: string;
  message?: React.ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  typed?: string;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const mounted = useMounted();
  const locked = Boolean(typed) && text.trim().toUpperCase() !== typed;

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    box.current?.querySelector<HTMLElement>(typed ? "input" : "[data-cancel]")?.focus();
    return () => opener?.focus();
  }, [typed]);

  if (!mounted) return null;
  return createPortal(
    <div className="fade fixed inset-0 z-[60] grid place-items-center bg-black/50 p-6" onMouseDown={(e) => e.target === e.currentTarget && !busy && onClose()}>
      <div
        ref={box}
        role="alertdialog"
        aria-modal
        aria-label={title}
        className="alert-in glass-strong w-full max-w-[320px] overflow-hidden rounded-[22px] text-center shadow-[0_30px_80px_-20px_rgb(0_0_0/0.7)] ring-1 ring-white/10"
        onKeyDown={(e) => {
          if (e.key === "Escape" && !busy) onClose();
          if (e.key !== "Tab") return;
          // Mantém o foco dentro do alerta.
          const items = box.current?.querySelectorAll<HTMLElement>("input, button:not(:disabled)");
          if (!items?.length) return;
          const first = items[0];
          const last = items[items.length - 1];
          const from = e.shiftKey ? first : last;
          if (document.activeElement !== from) return;
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        }}
      >
        <div className="px-5 pb-5 pt-6">
          <h2 className="text-[17px] font-semibold leading-snug tracking-tight">{title}</h2>
          {message && <div className="mt-1.5 whitespace-pre-line text-[13px] leading-snug text-ink-2">{message}</div>}
          {typed && (
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="field mt-4 text-center !font-semibold uppercase tracking-widest"
              placeholder={typed}
              aria-label={`Digite ${typed} para confirmar`}
              autoComplete="off"
              spellCheck={false}
            />
          )}
        </div>
        <div className="grid grid-cols-2 border-t border-line">
          <button data-cancel disabled={busy} onClick={onClose} className="press h-12 cursor-pointer border-r border-line text-[17px] text-accent-ink hover:bg-fill-2/60 disabled:opacity-50">
            Cancelar
          </button>
          <button
            disabled={busy || locked}
            onClick={onConfirm}
            className={cx("press inline-flex h-12 cursor-pointer items-center justify-center gap-2 text-[17px] font-semibold hover:bg-fill-2/60 disabled:cursor-not-allowed disabled:opacity-40", danger ? "text-bad-ink" : "text-accent-ink")}
          >
            {busy && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Botão que abre um alerta de confirmação antes de agir. */
export function ConfirmButton({
  title,
  message,
  confirmLabel,
  danger,
  typed,
  onConfirm,
  children,
  ...button
}: {
  title: string;
  message?: React.ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  typed?: string;
  onConfirm: () => void | Promise<unknown>;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick" | "title">) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <button type="button" {...button} onClick={() => setOpen(true)}>
        {children}
      </button>
      {open && (
        <Alert
          title={title}
          message={message}
          confirmLabel={confirmLabel}
          danger={danger}
          typed={typed}
          busy={busy}
          onClose={() => setOpen(false)}
          onConfirm={async () => {
            setBusy(true);
            try {
              await onConfirm();
            } finally {
              setBusy(false);
              setOpen(false);
            }
          }}
        />
      )}
    </>
  );
}
