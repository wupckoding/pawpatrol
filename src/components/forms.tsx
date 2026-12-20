"use client";

import { useRef, useState, useTransition } from "react";
import { Check, Copy, Eye, EyeOff, KeyRound, LoaderCircle, Pencil, RotateCcw, Trash2, Upload, UserPlus } from "lucide-react";
import {
  changePassword,
  createApiKey,
  createUser,
  deleteLink,
  importLinks,
  login,
  resetPassword,
  resetRound,
  revokeApiKey,
  saveGroup,
  setActive,
  type FormState,
} from "@/lib/actions";
import { cx } from "./ui";

/* ───────────── Peças comuns ───────────── */

/**
 * Envia o formulário para uma ação do servidor sem apagar o que foi digitado.
 * Se der certo, `onOk` recebe o formulário (para limpar os campos, por exemplo).
 */
function useForm(action: (prev: FormState, fd: FormData) => Promise<FormState>, onOk?: (form: HTMLFormElement) => void) {
  const [state, setState] = useState<FormState>(null);
  const [pending, start] = useTransition();
  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    start(async () => {
      const result = await action(null, data);
      setState(result);
      if (result?.ok && !result.error) onOk?.(form);
    });
  };
  return [state, onSubmit, pending] as const;
}

function Feedback({ state }: { state: FormState }) {
  if (!state) return null;
  return (
    <div role={state.error ? "alert" : "status"} className="space-y-2">
      {state.error && <p className="shake rounded-xl bg-bad/12 px-3 py-2.5 text-[13px] font-medium text-bad-ink">{state.error}</p>}
      {state.ok && <p className="pop rounded-xl bg-ok/12 px-3 py-2.5 text-[13px] font-medium text-ok-ink">{state.ok}</p>}
      {state.secret && <Secret value={state.secret} />}
    </div>
  );
}

/** Mostra uma senha ou chave uma única vez, com botão de copiar. */
export function Secret({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="pop flex items-center gap-2 rounded-xl border border-warn/50 bg-warn/12 p-2">
      <code className="min-w-0 flex-1 select-all break-all px-1 font-mono text-[13px] font-medium text-warn-ink">{value}</code>
      <button
        type="button"
        className="btn h-9 shrink-0 px-3"
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        }}
      >
        {copied ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
        {copied ? "Copiado" : "Copiar"}
      </button>
    </div>
  );
}

function Submit({ pending, children, className }: { pending: boolean; children: React.ReactNode; className?: string }) {
  return (
    <button className={cx("btn btn-primary", className)} disabled={pending}>
      {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}

function PasswordField({ name, label, autoComplete, hint }: { name: string; label: string; autoComplete: string; hint?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div>
      <label htmlFor={name} className="label">
        {label}
      </label>
      <div className="relative">
        <input id={name} name={name} type={show ? "text" : "password"} autoComplete={autoComplete} required className="field !pr-12" />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? "Ocultar senha" : "Mostrar senha"}
          className="absolute inset-y-0 right-0 grid w-11 cursor-pointer place-content-center rounded-xl text-ink-2 hover:text-ink"
        >
          {show ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
        </button>
      </div>
      {hint && <p className="mt-1.5 text-xs text-ink-3">{hint}</p>}
    </div>
  );
}

/* ───────────── Login / senha ───────────── */

export function LoginForm() {
  const [state, onSubmit, pending] = useForm(login);
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor="username" className="label">
          Usuário
        </label>
        <input id="username" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required autoFocus className="field" />
      </div>
      <PasswordField name="password" label="Senha" autoComplete="current-password" />
      <Feedback state={state} />
      <Submit pending={pending} className="h-12 w-full text-[15px]">
        {pending ? "Autenticando…" : "Entrar"}
      </Submit>
      {pending && <div className="scanbar" aria-hidden />}
    </form>
  );
}

export function PasswordForm() {
  const [state, onSubmit, pending] = useForm(changePassword, (form) => form.reset());
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <PasswordField name="current" label="Senha atual" autoComplete="current-password" />
      <PasswordField name="next" label="Nova senha" autoComplete="new-password" hint="Pelo menos 10 caracteres, sem conter o seu usuário." />
      <PasswordField name="confirm" label="Repita a nova senha" autoComplete="new-password" />
      <Feedback state={state} />
      <Submit pending={pending}>Salvar nova senha</Submit>
    </form>
  );
}

/* ───────────── Admin: equipe ───────────── */

export function CreateUserForm() {
  const [state, onSubmit, pending] = useForm(createUser, (form) => form.reset());
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor="name" className="label">
          Nome
        </label>
        <input id="name" name="name" required minLength={2} maxLength={60} className="field" placeholder="Maria Souza" />
      </div>
      <div>
        <label htmlFor="new-username" className="label">
          Usuário de login
        </label>
        <input
          id="new-username"
          name="username"
          required
          pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]{2,31}"
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          className="field"
          placeholder="maria.souza"
        />
        <p className="mt-1.5 text-xs text-ink-3">De 3 a 32 letras ou números, sem espaços.</p>
      </div>
      <div>
        <label htmlFor="role" className="label">
          Tipo de conta
        </label>
        <select id="role" name="role" className="field" defaultValue="member">
          <option value="member">Funcionário</option>
          <option value="admin">Administrador</option>
        </select>
      </div>
      <Feedback state={state} />
      {state?.secret && <p className="text-xs text-ink-2">Esta é a senha provisória. Passe para a pessoa: ela cria a própria senha no primeiro acesso.</p>}
      <Submit pending={pending} className="w-full">
        <UserPlus className="size-4" aria-hidden /> Criar conta
      </Submit>
    </form>
  );
}

export function UserActions({ id, active, self }: { id: string; active: boolean; self: boolean }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<FormState>(null);
  if (self) return <p className="text-xs text-ink-3">Esta é a sua conta. Troque a senha em Ajustes.</p>;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button
          className="btn h-10 px-3 text-[13px]"
          disabled={pending}
          onClick={() => {
            if (!confirm("Gerar nova senha provisória? As sessões abertas dessa pessoa serão encerradas.")) return;
            start(async () => setResult(await resetPassword(id)));
          }}
        >
          <KeyRound className="size-4" aria-hidden /> Nova senha
        </button>
        <button
          className={cx("btn h-10 px-3 text-[13px]", active && "btn-danger")}
          disabled={pending}
          onClick={() => {
            if (active && !confirm("Desativar esta conta? A pessoa perde o acesso na hora (os dados ficam guardados).")) return;
            start(() => setActive(id, !active));
          }}
        >
          {active ? "Desativar" : "Reativar"}
        </button>
      </div>
      {result?.error && <p className="text-xs font-medium text-bad-ink">{result.error}</p>}
      {result?.secret && (
        <>
          <Secret value={result.secret} />
          <p className="text-xs text-ink-2">Senha provisória: aparece só agora.</p>
        </>
      )}
    </div>
  );
}

/** Renomear um grupo (nome vazio não é aceito aqui; excluir fica no botão ao lado). */
export function GroupEditor({ id, name, total }: { id: string; name: string; total: number }) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!editing) {
    return (
      <div className="flex shrink-0 gap-1">
        <button className="grid size-10 cursor-pointer place-content-center rounded-xl text-ink-2 hover:bg-fill-2 hover:text-ink" aria-label={`Renomear grupo ${name}`} title="Renomear" onClick={() => setEditing(true)}>
          <Pencil className="size-4" aria-hidden />
        </button>
        <button
          className="grid size-10 cursor-pointer place-content-center rounded-xl text-ink-2 hover:bg-bad/12 hover:text-bad-ink disabled:opacity-40"
          aria-label={`Excluir grupo ${name}`}
          title="Excluir grupo"
          disabled={pending}
          onClick={() =>
            confirm(`Excluir o grupo "${name}" e os ${total} links dele? Isso não pode ser desfeito.`) &&
            start(async () => setError((await saveGroup(id, ""))?.error ?? null))
          }
        >
          <Trash2 className="size-4" aria-hidden />
        </button>
        {error && <span className="self-center text-xs text-bad-ink">{error}</span>}
      </div>
    );
  }
  return (
    <form
      className="flex w-full flex-wrap gap-2"
      onKeyDown={(e) => e.key === "Escape" && setEditing(false)}
      onSubmit={(e) => {
        e.preventDefault();
        const value = String(new FormData(e.currentTarget).get("name") || "").trim();
        if (!value) return setError("Digite um nome.");
        start(async () => {
          const res = await saveGroup(id, value);
          setError(res?.error ?? null);
          if (!res?.error) setEditing(false);
        });
      }}
    >
      <input name="name" defaultValue={name} maxLength={60} autoFocus className="field min-w-0 flex-1" aria-label="Nome do grupo" />
      <button className="btn btn-primary" disabled={pending}>
        Salvar
      </button>
      <button type="button" className="btn" onClick={() => setEditing(false)}>
        Cancelar
      </button>
      {error && <p className="w-full text-xs font-medium text-bad-ink">{error}</p>}
    </form>
  );
}

/* ───────────── Admin: links ───────────── */

export function ImportForm({ users, groups }: { users: { id: string; name: string }[]; groups: { owner_id: string; name: string }[] }) {
  const [owner, setOwner] = useState(users[0]?.id ?? "");
  const [text, setText] = useState("");
  const [state, onSubmit, pending] = useForm(importLinks, () => setText(""));
  const file = useRef<HTMLInputElement>(null);
  const count = text.split("\n").filter((l) => l.trim()).length;

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor="owner" className="label">
          Funcionário
        </label>
        <select id="owner" name="owner" className="field" value={owner} onChange={(e) => setOwner(e.target.value)} required>
          {users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="group" className="label">
          Grupo
        </label>
        <input id="group" name="group" list="group-list" required maxLength={60} className="field" placeholder="Ex.: Grupo 01" autoComplete="off" />
        <datalist id="group-list">
          {groups
            .filter((g) => g.owner_id === owner)
            .map((g) => (
              <option key={g.name} value={g.name} />
            ))}
        </datalist>
        <p className="mt-1.5 text-xs text-ink-3">Use um grupo que já existe ou digite um nome novo.</p>
      </div>
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label htmlFor="text" className="label !mb-0">
            Links <span className="font-normal text-ink-3">(um por linha)</span>
          </label>
          <button type="button" className="cursor-pointer rounded-md py-1 text-xs font-medium text-accent-ink hover:underline" onClick={() => file.current?.click()}>
            Carregar .txt / .csv
          </button>
          <input
            ref={file}
            type="file"
            accept=".txt,.csv,text/plain,text/csv"
            hidden
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) setText(await f.text());
              e.target.value = "";
            }}
          />
        </div>
        <textarea
          id="text"
          name="text"
          rows={8}
          required
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="field scroll-thin font-mono !text-[13px]"
          placeholder={"https://exemplo.com/pagina\nNome do link | https://exemplo.com/outra"}
          spellCheck={false}
        />
        <p className="mt-1.5 text-xs text-ink-3">Links repetidos são ignorados. Para dar um nome: Nome | endereço.</p>
      </div>
      <Feedback state={state} />
      <Submit pending={pending} className="w-full">
        <Upload className="size-4" aria-hidden /> Enviar {count > 0 ? `${count} linha${count > 1 ? "s" : ""}` : "links"}
      </Submit>
    </form>
  );
}

export function DeleteLinkButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      className="grid size-10 cursor-pointer place-content-center rounded-xl text-ink-3 transition-colors hover:bg-bad/12 hover:text-bad-ink disabled:opacity-40"
      aria-label="Excluir link"
      title="Excluir link"
      disabled={pending}
      onClick={() => confirm("Excluir este link? As verificações já feitas continuam contando no histórico.") && start(() => deleteLink(id))}
    >
      <Trash2 className="size-4" aria-hidden />
    </button>
  );
}

export function ResetRoundButton({ owner, label }: { owner: string | null; label: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      className="btn"
      disabled={pending}
      onClick={() =>
        confirm(`Iniciar nova rodada para ${label}?\n\nTodos os links voltam para "pendente" e as observações são apagadas. O histórico de verificações é mantido.`) &&
        start(() => resetRound(owner))
      }
    >
      <RotateCcw className={cx("size-4", pending && "animate-spin")} aria-hidden /> Nova rodada
    </button>
  );
}

/* ───────────── Admin: chaves de API ───────────── */

export function ApiKeyForm() {
  const [state, onSubmit, pending] = useForm(createApiKey, (form) => form.reset());
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <input name="name" required maxLength={60} className="field min-w-0 flex-1 basis-48" placeholder="Nome da chave (ex.: Painel de vendas)" aria-label="Nome da chave" />
        <Submit pending={pending}>Criar chave</Submit>
      </div>
      <Feedback state={state} />
      {state?.secret && <p className="text-xs text-ink-2">Copie agora: a chave não aparece de novo.</p>}
    </form>
  );
}

export function RevokeKeyButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      className="btn btn-danger h-10 px-3 text-[13px]"
      disabled={pending}
      onClick={() => confirm("Revogar esta chave? Quem usa ela perde o acesso na hora.") && start(() => revokeApiKey(id))}
    >
      Revogar
    </button>
  );
}
