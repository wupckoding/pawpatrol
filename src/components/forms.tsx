"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { Check, Copy, Eye, EyeOff, KeyRound, LoaderCircle, RotateCcw, Trash2, Upload, UserPlus } from "lucide-react";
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
  setActive,
  type FormState,
} from "@/lib/actions";
import { cx } from "./ui";

function Feedback({ state }: { state: FormState }) {
  if (!state) return null;
  return (
    <div role={state.error ? "alert" : "status"} className="space-y-2">
      {state.error && <p className="shake rounded-lg bg-bad/15 px-3 py-2 text-[13px] text-[#ff8a84]">{state.error}</p>}
      {state.ok && <p className="pop rounded-lg bg-ok/15 px-3 py-2 text-[13px] text-[#6fe38d]">{state.ok}</p>}
      {state.secret && <Secret value={state.secret} />}
    </div>
  );
}

export function Secret({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex items-center gap-2 rounded-lg border border-warn/40 bg-warn/10 p-2">
      <code className="min-w-0 flex-1 select-all break-all px-1 font-mono text-[13px] text-warn">{value}</code>
      <button
        type="button"
        className="btn h-8 shrink-0 px-2.5"
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        }}
      >
        {copied ? <Check className="size-3.5" aria-hidden /> : <Copy className="size-3.5" aria-hidden />}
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
        <input id={name} name={name} type={show ? "text" : "password"} autoComplete={autoComplete} required className="field !pr-10" />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? "Ocultar senha" : "Mostrar senha"}
          className="absolute right-1 top-1 grid size-8 cursor-pointer place-content-center rounded-md text-ink-2 hover:text-ink"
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
  const [state, action, pending] = useActionState(login, null);
  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="username" className="label">
          Usuário
        </label>
        <input id="username" name="username" autoComplete="username" autoCapitalize="none" required autoFocus className="field" />
      </div>
      <PasswordField name="password" label="Senha" autoComplete="current-password" />
      <Feedback state={state} />
      <Submit pending={pending} className="h-11 w-full text-sm">
        Entrar
      </Submit>
    </form>
  );
}

export function PasswordForm() {
  const [state, action, pending] = useActionState(changePassword, null);
  return (
    <form action={action} className="space-y-4">
      <PasswordField name="current" label="Senha atual" autoComplete="current-password" />
      <PasswordField name="next" label="Nova senha" autoComplete="new-password" hint="Mínimo de 10 caracteres." />
      <PasswordField name="confirm" label="Repita a nova senha" autoComplete="new-password" />
      <Feedback state={state} />
      <Submit pending={pending}>Salvar nova senha</Submit>
    </form>
  );
}

/* ───────────── Admin: equipe ───────────── */

export function CreateUserForm() {
  const [state, action, pending] = useActionState(createUser, null);
  return (
    <form action={action} className="space-y-3">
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
          pattern="[a-zA-Z0-9._\-]{3,32}"
          autoCapitalize="none"
          autoComplete="off"
          className="field"
          placeholder="maria.souza"
        />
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
      {state?.secret && (
        <p className="text-xs text-ink-2">Senha provisória acima — passe para a pessoa. Ela troca no primeiro acesso.</p>
      )}
      <Submit pending={pending} className="w-full">
        <UserPlus className="size-4" aria-hidden /> Criar conta
      </Submit>
    </form>
  );
}

export function UserActions({ id, active, self }: { id: string; active: boolean; self: boolean }) {
  const [pending, start] = useTransition();
  const [secret, setSecret] = useState<string | null>(null);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <button
          className="btn h-8 px-2.5 text-xs"
          disabled={pending}
          onClick={() => {
            if (!confirm("Gerar nova senha provisória? As sessões abertas dessa pessoa serão encerradas.")) return;
            start(async () => setSecret((await resetPassword(id))?.secret ?? null));
          }}
        >
          <KeyRound className="size-3.5" aria-hidden /> Nova senha
        </button>
        {!self && (
          <button
            className={cx("btn h-8 px-2.5 text-xs", active && "btn-danger")}
            disabled={pending}
            onClick={() => {
              if (active && !confirm("Desativar esta conta? A pessoa perde o acesso na hora (os dados ficam guardados).")) return;
              start(() => setActive(id, !active));
            }}
          >
            {active ? "Desativar" : "Reativar"}
          </button>
        )}
      </div>
      {secret && <Secret value={secret} />}
    </div>
  );
}

/* ───────────── Admin: links ───────────── */

export function ImportForm({
  users,
  groups,
}: {
  users: { id: string; name: string }[];
  groups: { owner_id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState(importLinks, null);
  const [owner, setOwner] = useState(users[0]?.id ?? "");
  const [text, setText] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const count = text.split("\n").filter((l) => l.trim()).length;

  return (
    <form action={action} className="space-y-3">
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
          {groups.filter((g) => g.owner_id === owner).map((g) => <option key={g.name} value={g.name} />)}
        </datalist>
        <p className="mt-1.5 text-xs text-ink-3">Use um grupo que já existe ou digite um nome novo.</p>
      </div>
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label htmlFor="text" className="label !mb-0">
            Links <span className="text-ink-3">(um por linha)</span>
          </label>
          <button type="button" className="cursor-pointer text-xs text-[#6cb6ff] hover:underline" onClick={() => file.current?.click()}>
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
          className="field scroll-thin font-mono !text-xs"
          placeholder={"https://exemplo.com/pagina\nNome do link | https://exemplo.com/outra"}
          spellCheck={false}
        />
      </div>
      <Feedback state={state} />
      <Submit pending={pending} className="w-full">
        <Upload className="size-4" aria-hidden /> Enviar {count > 0 ? `${count} link${count > 1 ? "s" : ""}` : "links"}
      </Submit>
    </form>
  );
}

export function DeleteLinkButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      className="grid size-8 cursor-pointer place-content-center rounded-lg text-ink-3 transition-colors hover:bg-bad/15 hover:text-[#ff6961] disabled:opacity-40"
      aria-label="Excluir link"
      title="Excluir link"
      disabled={pending}
      onClick={() => confirm("Excluir este link? O histórico de verificações dele também é apagado.") && start(() => deleteLink(id))}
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
        confirm(`Iniciar nova rodada para ${label}? Todos os links voltam para "pendente". O histórico é mantido.`) &&
        start(() => resetRound(owner))
      }
    >
      <RotateCcw className={cx("size-3.5", pending && "animate-spin")} aria-hidden /> Nova rodada
    </button>
  );
}

/* ───────────── Admin: chaves de API ───────────── */

export function ApiKeyForm() {
  const [state, action, pending] = useActionState(createApiKey, null);
  return (
    <form action={action} className="space-y-3">
      <div className="flex gap-2">
        <input name="name" required maxLength={60} className="field" placeholder="Nome da chave (ex.: Painel de vendas)" aria-label="Nome da chave" />
        <Submit pending={pending} className="h-10">
          Criar chave
        </Submit>
      </div>
      <Feedback state={state} />
    </form>
  );
}

export function RevokeKeyButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      className="btn btn-danger h-8 px-2.5 text-xs"
      disabled={pending}
      onClick={() => confirm("Revogar esta chave? Quem usa ela perde o acesso na hora.") && start(() => revokeApiKey(id))}
    >
      Revogar
    </button>
  );
}
