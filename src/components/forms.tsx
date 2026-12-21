"use client";

import { play } from "@/lib/sound";
import { useRef, useState, useTransition } from "react";
import { Check, Copy, Eye, EyeOff, ImageOff, KeyRound, LoaderCircle, Pencil, RotateCcw, Send, ShieldCheck, Trash2, Upload, UserPlus, X } from "lucide-react";
import {
  changePassword,
  createApiKey,
  createUser,
  deleteLink,
  deleteLinks,
  deleteUser,
  removeAvatar,
  importLinks,
  login,
  passLinks,
  passOne,
  resetPassword,
  reviewProof,
  saveRules,
  stockImport,
  resetRound,
  revokeApiKey,
  saveGroup,
  setActive,
  type FormState,
} from "@/lib/actions";
import { copyText, cx } from "./ui";
import { ConfirmButton } from "./dialog";

/* ───────────── Peças comuns ───────────── */

/**
 * Envia o formulário para uma ação do servidor sem apagar o que foi digitado.
 * Se der certo, `onOk` recebe o formulário (para limpar os campos, por exemplo).
 */
export function useForm(action: (prev: FormState, fd: FormData) => Promise<FormState>, onOk?: (form: HTMLFormElement) => void) {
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

export function Feedback({ state }: { state: FormState }) {
  if (!state) return null;
  return (
    <div role={state.error ? "alert" : "status"} className="space-y-2">
      {state.error && <p className="shake rounded-xl bg-bad/14 px-3.5 py-2.5 text-[14px] font-medium text-bad-ink">{state.error}</p>}
      {state.ok && <p className="pop rounded-xl bg-ok/14 px-3.5 py-2.5 text-[14px] font-medium text-ok-ink">{state.ok}</p>}
      {state.secret && <Secret value={state.secret} />}
    </div>
  );
}

/** Mostra uma senha ou chave uma única vez, com botão de copiar. */
export function Secret({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="pop flex items-center gap-2 rounded-xl bg-warn/14 p-2">
      <code className="min-w-0 flex-1 select-all break-all px-1 font-mono text-[13px] font-medium text-warn-ink">{value}</code>
      <button
        type="button"
        className="btn h-9 shrink-0 px-3"
        onClick={async () => {
          await copyText(value);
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

export function Submit({ pending, children, className }: { pending: boolean; children: React.ReactNode; className?: string }) {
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
      {hint && <p className="mt-1.5 text-[13px] leading-snug text-ink-3">{hint}</p>}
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

export function CreateUserForm({ leaders, own }: { leaders?: { id: string; name: string }[]; own?: boolean } = {}) {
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
        <p className="mt-1.5 text-[13px] leading-snug text-ink-3">De 3 a 32 letras ou números, sem espaços.</p>
      </div>
      {!own && (
        <div>
          <label htmlFor="role" className="label">
            Tipo de conta
          </label>
          <select id="role" name="role" className="field" defaultValue="member">
            <option value="member">Funcionário</option>
            <option value="admin">Administrador</option>
          </select>
        </div>
      )}
      {!own && leaders && leaders.length > 0 && (
        <div>
          <label htmlFor="leader" className="label">
            Equipe de <span className="font-normal text-ink-3">(opcional)</span>
          </label>
          <select id="leader" name="leader" className="field" defaultValue="">
            <option value="">Ninguém (direto com o admin)</option>
            {leaders.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name}
              </option>
            ))}
          </select>
        </div>
      )}
      <Feedback state={state} />
      {state?.secret && <p className="text-xs text-ink-2">Esta é a senha provisória. Passe para a pessoa: ela cria a própria senha no primeiro acesso.</p>}
      <Submit pending={pending} className="w-full">
        <UserPlus className="size-4" aria-hidden /> Criar conta
      </Submit>
    </form>
  );
}

export function UserActions({ id, active, self, leader, photo }: { id: string; active: boolean; self: boolean; leader?: boolean; photo?: boolean }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<FormState>(null);
  if (self) return <p className="text-[13px] text-ink-3">Esta é a sua conta. Mude foto, nome e senha em Perfil.</p>;
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <ConfirmButton
          className="btn h-10 px-3 text-[13px]"
          disabled={pending}
          title="Gerar nova senha?"
          message="A pessoa recebe uma senha provisória e as sessões abertas dela são encerradas."
          confirmLabel="Gerar"
          onConfirm={async () => setResult(await resetPassword(id))}
        >
          <KeyRound className="size-4" aria-hidden /> Nova senha
        </ConfirmButton>
        {!leader && active && (
          <ConfirmButton
            className="btn btn-danger h-10 px-3 text-[13px]"
            disabled={pending}
            title="Desativar esta conta?"
            message="A pessoa perde o acesso na hora. Os dados dela ficam guardados."
            confirmLabel="Desativar"
            danger
            onConfirm={() => setActive(id, false)}
          >
            Desativar
          </ConfirmButton>
        )}
        {!leader && !active && (
          <button className="btn h-10 px-3 text-[13px]" disabled={pending} onClick={() => start(() => setActive(id, true))}>
            Reativar
          </button>
        )}
        {!leader && !active && (
          <ConfirmButton
            className="btn btn-danger h-10 px-3 text-[13px]"
            disabled={pending}
            title="Excluir esta conta de vez?"
            message="A conta sai do banco de dados com os grupos, o histórico de verificações, os prints e a foto. Os links dela voltam para o estoque. Isso não pode ser desfeito."
            confirmLabel="Excluir conta"
            danger
            typed="EXCLUIR"
            onConfirm={async () => setResult(await deleteUser(id))}
          >
            <Trash2 className="size-4" aria-hidden /> Excluir conta
          </ConfirmButton>
        )}
        {!leader && photo && (
          <ConfirmButton
            className="btn h-10 px-3 text-[13px]"
            disabled={pending}
            title="Remover a foto desta pessoa?"
            message="O perfil volta a mostrar as iniciais. Ela pode enviar outra foto depois."
            confirmLabel="Remover"
            danger
            onConfirm={async () => setResult(await removeAvatar(id))}
          >
            <ImageOff className="size-4" aria-hidden /> Remover foto
          </ConfirmButton>
        )}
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
        <button className="press grid size-10 cursor-pointer place-content-center rounded-full text-ink-2 hover:bg-fill-2 hover:text-ink" aria-label={`Renomear grupo ${name}`} title="Renomear" onClick={() => setEditing(true)}>
          <Pencil className="size-4" aria-hidden />
        </button>
        <ConfirmButton
          className="press grid size-10 cursor-pointer place-content-center rounded-full text-ink-2 hover:bg-bad/12 hover:text-bad-ink disabled:opacity-40"
          aria-label={`Excluir grupo ${name}`}
          disabled={pending}
          title={`Excluir o grupo “${name}”?`}
          message={`Os ${total} links dele são excluídos junto. Isso não pode ser desfeito.`}
          confirmLabel="Excluir"
          danger
          onConfirm={async () => setError((await saveGroup(id, ""))?.error ?? null)}
        >
          <Trash2 className="size-4" aria-hidden />
        </ConfirmButton>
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
        <p className="mt-1.5 text-[13px] leading-snug text-ink-3">Use um grupo que já existe ou digite um nome novo.</p>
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
        <p className="mt-1.5 text-[13px] leading-snug text-ink-3">Links repetidos são ignorados. Para dar um nome: Nome | endereço.</p>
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
    <ConfirmButton
      className="press grid size-10 shrink-0 cursor-pointer place-content-center rounded-full text-ink-3 hover:bg-bad/12 hover:text-bad-ink disabled:opacity-40"
      aria-label="Excluir link"
      disabled={pending}
      title="Excluir este link?"
      message="As verificações já feitas continuam contando no histórico."
      confirmLabel="Excluir"
      danger
      onConfirm={() => new Promise<void>((done) => start(async () => (await deleteLink(id), done())))}
    >
      <Trash2 className="size-4" aria-hidden />
    </ConfirmButton>
  );
}

export function ResetRoundButton({ owner, label }: { owner: string | null; label: string }) {
  const [pending, start] = useTransition();
  return (
    <ConfirmButton
      className="btn"
      disabled={pending}
      title={`Nova rodada para ${label}?`}
      message="Todos os links voltam para “pendente” e as observações são apagadas. O histórico de verificações é mantido."
      confirmLabel="Iniciar"
      onConfirm={() => new Promise<void>((done) => start(async () => (await resetRound(owner), done())))}
    >
      <RotateCcw className={cx("size-4", pending && "animate-spin")} aria-hidden /> Nova rodada
    </ConfirmButton>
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
    <ConfirmButton
      className="btn btn-danger h-10 px-3 text-[13px]"
      disabled={pending}
      title="Revogar esta chave?"
      message="Quem usa ela perde o acesso na hora."
      confirmLabel="Revogar"
      danger
      onConfirm={() => new Promise<void>((done) => start(async () => (await revokeApiKey(id), done())))}
    >
      Revogar
    </ConfirmButton>
  );
}

/* ───────────── Estoque e repasse de links ───────────── */

/** Admin: carrega links no estoque, sem dono. Um lote pode ser de links-isca (resposta conhecida). */
export function StockForm({ batches }: { batches: string[] }) {
  const [text, setText] = useState("");
  const [state, onSubmit, pending] = useForm(stockImport, () => setText(""));
  const file = useRef<HTMLInputElement>(null);
  const count = text.split("\n").filter((l) => l.trim()).length;

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor="batch" className="label">
          Lote
        </label>
        <input id="batch" name="batch" list="batch-list" required maxLength={60} className="field" placeholder="Ex.: Lote 01" autoComplete="off" />
        <datalist id="batch-list">
          {batches.filter(Boolean).map((b) => (
            <option key={b} value={b} />
          ))}
        </datalist>
        <p className="mt-1.5 text-[13px] leading-snug text-ink-3">O nome do lote vira o nome do grupo de quem receber os links.</p>
      </div>
      <div>
        <label htmlFor="expected" className="label">
          Tipo
        </label>
        <select id="expected" name="expected" className="field" defaultValue="">
          <option value="">Links normais</option>
          <option value="ok">Iscas: eu sei que FUNCIONAM</option>
          <option value="broken">Iscas: eu sei que estão QUEBRADOS</option>
        </select>
        <p className="mt-1.5 text-[13px] leading-snug text-ink-3">Iscas testam a equipe: quem marcar diferente da resposta certa aparece na Auditoria. O funcionário não sabe quais são.</p>
      </div>
      <div>
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <label htmlFor="stock-text" className="label !mb-0">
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
          id="stock-text"
          name="text"
          rows={7}
          required
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="field scroll-thin font-mono !text-[13px]"
          placeholder={"https://exemplo.com/pagina\nNome do link | https://exemplo.com/outra"}
          spellCheck={false}
        />
      </div>
      <Feedback state={state} />
      <Submit pending={pending} className="w-full">
        <Upload className="size-4" aria-hidden /> Carregar {count > 0 ? `${count} linha${count > 1 ? "s" : ""}` : "links"} no estoque
      </Submit>
    </form>
  );
}

type Source = { value: string; label: string; n: number };

/**
 * Passa links para alguém, em quantidade ou todos. O admin tira do estoque (origem = lote);
 * o líder tira dos próprios links pendentes (origem = grupo).
 */
export function PassForm({
  people,
  sources,
  sourceLabel,
  askGroup,
  random,
  to,
}: {
  people: { id: string; name: string }[];
  sources: Source[];
  sourceLabel: string;
  askGroup?: boolean;
  /** Os links são sorteados (estoque do admin). */
  random?: boolean;
  /** Pessoa já escolhida. */
  to?: string;
}) {
  const [qty, setQty] = useState("");
  const [source, setSource] = useState("*");
  const [all, setAll] = useState(false);
  const [state, onSubmit, pending] = useForm(passLinks, (form) => {
    form.reset();
    setQty("");
    setAll(false);
    setSource("*");
    play("send");
  });
  const total = sources.reduce((n, x) => n + x.n, 0);
  const available = source === "*" ? total : (sources.find((x) => x.value === source)?.n ?? 0);

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor="pass-to" className="label">
          Para quem
        </label>
        <select id="pass-to" name="to" className="field" defaultValue={to} required>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="pass-source" className="label">
          {sourceLabel}
        </label>
        <select id="pass-source" name="source" className="field" value={source} onChange={(e) => setSource(e.target.value)}>
          <option value="*">Qualquer um ({total})</option>
          {sources.map((x) => (
            <option key={x.value} value={x.value}>
              {x.label} ({x.n})
            </option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="pass-qty" className="label">
          Quantidade
        </label>
        <div className="flex items-center gap-3">
          <input
            id="pass-qty"
            name="qty"
            type="number"
            inputMode="numeric"
            min={1}
            max={Math.max(1, available)}
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            disabled={all}
            required={!all}
            className="field !w-28 disabled:opacity-40"
            placeholder="400"
          />
          <label className="ml-auto flex cursor-pointer items-center gap-2.5 text-[15px]">
            Todos <span className="tabular-nums text-ink-3">({available})</span>
            <input type="checkbox" name="all" checked={all} onChange={(e) => setAll(e.target.checked)} className="switch" />
          </label>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Quantidades prontas">
        {[50, 100, 200, 400, 1000]
          .filter((n) => n <= available)
          .map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={!all && qty === String(n)}
              onClick={() => {
                setAll(false);
                setQty(String(n));
              }}
              className={cx("press h-9 cursor-pointer rounded-full px-3.5 text-[14px] font-medium tabular-nums", !all && qty === String(n) ? "bg-accent text-on-accent" : "bg-fill-2 text-ink-2")}
            >
              {n}
            </button>
          ))}
      </div>
      {random && <p className="text-[13px] leading-snug text-ink-3">Os links são sorteados entre os que ainda não foram enviados para ninguém. A pessoa recebe um aviso com som.</p>}
      {askGroup && (
        <div>
          <label htmlFor="pass-group" className="label">
            Grupo de destino <span className="font-normal text-ink-3">(opcional)</span>
          </label>
          <input id="pass-group" name="group" maxLength={60} className="field" placeholder="Em branco: usa o nome do lote" autoComplete="off" />
        </div>
      )}
      <Feedback state={state} />
      <Submit pending={pending} className="w-full">
        <Send className="size-4" aria-hidden /> {all ? `Enviar todos (${available})` : qty ? `Enviar ${qty} links` : "Enviar links"}
      </Submit>
    </form>
  );
}

/** Passa um link só, escolhendo a pessoa numa lista. */
export function PassOne({ id, people }: { id: string; people: { id: string; name: string }[] }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col items-end gap-1 max-sm:w-full">
      <select
        className="field !h-10 !w-40 !text-[13px] max-sm:!w-full"
        aria-label="Passar este link para"
        value=""
        disabled={pending}
        onChange={(e) => {
          const to = e.target.value;
          if (to) start(async () => setError((await passOne(id, to))?.error ?? null));
        }}
      >
        <option value="">{pending ? "Passando…" : "Passar para…"}</option>
        {people.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
      {error && <span className="max-w-40 text-right text-[11px] text-bad-ink">{error}</span>}
    </span>
  );
}

/* ───────────── Auditoria ───────────── */

export function RulesForm({ rules }: { rules: { proofBroken: boolean; proofPct: number; minSeconds: number; dailyGoal: number } }) {
  const [state, onSubmit, pending] = useForm(saveRules);
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div>
        <label htmlFor="proof_pct" className="label">
          Print-surpresa em links que funcionam
        </label>
        <div className="flex items-center gap-2">
          <input id="proof_pct" name="proof_pct" type="number" min={0} max={100} defaultValue={rules.proofPct} required className="field !w-24" />
          <span className="text-sm text-ink-2">% dos links (sorteio)</span>
        </div>
        <p className="mt-1.5 text-[13px] leading-snug text-ink-3">A pessoa só descobre que precisa do print na hora de marcar.</p>
      </div>
      <label className="flex cursor-pointer items-center gap-4 rounded-2xl bg-fill px-4 py-3.5">
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-medium">Print em todo link quebrado</span>
          <span className="block text-[13px] leading-snug text-ink-3">Evita marcar “quebrado” sem abrir.</span>
        </span>
        <input type="checkbox" name="proof_broken" defaultChecked={rules.proofBroken} className="switch" />
      </label>
      <div>
        <label htmlFor="min_seconds" className="label">
          Tempo mínimo entre copiar o link e marcar
        </label>
        <div className="flex items-center gap-2">
          <input id="min_seconds" name="min_seconds" type="number" min={0} max={600} defaultValue={rules.minSeconds} required className="field !w-24" />
          <span className="text-sm text-ink-2">segundos</span>
        </div>
      </div>
      <div>
        <label htmlFor="daily_goal" className="label">
          Meta diária por pessoa
        </label>
        <div className="flex items-center gap-2">
          <input id="daily_goal" name="daily_goal" type="number" min={0} max={100000} defaultValue={rules.dailyGoal} required className="field !w-24" />
          <span className="text-sm text-ink-2">links verificados por dia</span>
        </div>
        <p className="mt-1.5 text-[13px] leading-snug text-ink-3">Aparece no Início de cada funcionário e na tela Ao vivo. Use 0 para não ter meta.</p>
      </div>
      <Feedback state={state} />
      <Submit pending={pending} className="w-full">
        <ShieldCheck className="size-4" aria-hidden /> Salvar regras
      </Submit>
    </form>
  );
}

export function ReviewButtons({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex gap-2">
      <button className="btn btn-ok h-10 flex-1" disabled={pending} onClick={() => start(() => reviewProof(id, "approved"))}>
        <Check className="size-4" strokeWidth={2.5} aria-hidden /> Aprovar
      </button>
      <ConfirmButton
        className="btn btn-bad h-10 flex-1"
        disabled={pending}
        title="Recusar este print?"
        message="O link volta para pendente e a pessoa precisa verificar de novo."
        confirmLabel="Recusar"
        danger
        onConfirm={() => new Promise<void>((done) => start(async () => (await reviewProof(id, "rejected"), done())))}
      >
        <X className="size-4" aria-hidden /> Recusar
      </ConfirmButton>
    </div>
  );
}

/* ───────────── Excluir muitos links de uma vez ───────────── */

type Scope = Parameters<typeof deleteLinks>[0];

/** Exclui todos os links de um recorte (estoque, lote ou o filtro da tela). Pede para digitar EXCLUIR. */
export function BulkDeleteButton({ scope, count, what }: { scope: Scope; count: number; what: string }) {
  const [result, setResult] = useState<FormState>(null);
  if (count === 0) return null;
  return (
    <>
      <ConfirmButton
        className="btn btn-danger"
        title={`Excluir ${count} link${count === 1 ? "" : "s"}?`}
        message={`Você vai excluir ${what}. Isso não pode ser desfeito; as verificações já feitas continuam no histórico.`}
        confirmLabel="Excluir tudo"
        danger
        typed="EXCLUIR"
        onConfirm={async () => setResult(await deleteLinks(scope))}
      >
        <Trash2 className="size-4" aria-hidden /> Excluir {count === 1 ? "o link" : `os ${count}`}
      </ConfirmButton>
      {result?.error && <span role="alert" className="text-[13px] font-medium text-bad-ink">{result.error}</span>}
    </>
  );
}
