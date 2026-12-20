import type { Metadata } from "next";
import { headers } from "next/headers";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { ago } from "@/lib/format";
import { Avatar, PageHeader, Panel } from "@/components/ui";
import { ApiKeyForm, PasswordForm, RevokeKeyButton } from "@/components/forms";

export const metadata: Metadata = { title: "Ajustes" };

export default async function Settings() {
  const user = await requireUser();
  const isAdmin = user.role === "admin";
  const keys = isAdmin
    ? await q<{ id: string; name: string; last_used_at: Date | null; created_at: Date }>(
        "select id, name, last_used_at, created_at from api_keys order by created_at desc",
      )
    : [];
  const h = await headers();
  const origin = `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host") ?? "seu-dominio"}`;

  return (
    <>
      <PageHeader title="Ajustes" subtitle="Sua conta e, para administradores, a integração com outros painéis." />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 sm:gap-5 lg:grid-cols-2">
        <Panel title="Minha conta" i={1}>
          <div className="space-y-6 p-5">
            <div className="flex items-center gap-4">
              <Avatar name={user.name} color={user.color} size={56} />
              <div className="min-w-0">
                <p className="truncate text-base font-semibold">{user.name}</p>
                <p className="text-sm text-ink-2">
                  @{user.username} · {isAdmin ? "Administrador" : "Funcionário"}
                </p>
              </div>
            </div>
            <div className="border-t border-line pt-5">
              <h3 className="mb-4 text-[15px] font-semibold">Trocar senha</h3>
              <PasswordForm />
            </div>
          </div>
        </Panel>

        {isAdmin && (
          <Panel title="Integração com outro painel" hint="Para o seu outro sistema descobrir de quem é um link." i={2}>
            <div className="space-y-5 p-5">
              <p className="text-sm leading-relaxed text-ink-2">
                Seu outro painel pode perguntar ao PawPatrol <strong className="font-semibold text-ink">de qual funcionário veio um link</strong>. Crie uma chave e use na chamada abaixo.
              </p>
              <ApiKeyForm />
              {keys.length > 0 && (
                <ul className="divide-y divide-line rounded-2xl border border-line">
                  {keys.map((k) => (
                    <li key={k.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{k.name}</p>
                        <p className="text-xs text-ink-3">
                          criada {ago(k.created_at)} · {k.last_used_at ? `usada ${ago(k.last_used_at)}` : "nunca usada"}
                        </p>
                      </div>
                      <RevokeKeyButton id={k.id} />
                    </li>
                  ))}
                </ul>
              )}
              <div>
                <p className="label">Exemplo de chamada</p>
                <pre className="scroll-thin overflow-x-auto rounded-2xl border border-line bg-sunken p-4 font-mono text-xs leading-relaxed text-ink-2">
                  {`curl -G "${origin}/api/v1/lookup" \\
  --data-urlencode "url=https://exemplo.com/pagina" \\
  -H "Authorization: Bearer pp_SUA_CHAVE"`}
                </pre>
                <p className="mt-2 text-xs leading-relaxed text-ink-3">
                  A resposta traz, para cada link encontrado, <code className="font-mono">employee.name</code>, <code className="font-mono">group</code>, <code className="font-mono">status</code> e{" "}
                  <code className="font-mono">match</code> (<code className="font-mono">exact</code> quando é o mesmo endereço).
                </p>
              </div>
            </div>
          </Panel>
        )}
      </div>
    </>
  );
}
