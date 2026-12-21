import type { Metadata } from "next";
import { headers } from "next/headers";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { ago } from "@/lib/format";
import { PageHeader, Panel } from "@/components/ui";
import { AvatarEditor, ProfileForm } from "@/components/profile";
import { ApiKeyForm, PasswordForm, RevokeKeyButton } from "@/components/forms";

export const metadata: Metadata = { title: "Perfil" };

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
      <PageHeader title="Perfil" subtitle="Sua foto, seu nome e sua senha. O time vê a foto e a frase que você escolher." />
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 sm:gap-5 lg:grid-cols-2">
        <div className="space-y-4 sm:space-y-5">
          <Panel title="Meu perfil" hint={`@${user.username} · ${isAdmin ? "Administrador" : "Funcionário"}`} i={1}>
            <div className="grid gap-6 p-5 sm:max-lg:grid-cols-[200px_minmax(0,1fr)] sm:max-lg:gap-8 2xl:grid-cols-[200px_minmax(0,1fr)] 2xl:gap-8">
              <AvatarEditor name={user.name} color={user.color} src={user.avatar} />
              <ProfileForm name={user.name} bio={user.bio} color={user.color} />
            </div>
          </Panel>
          <Panel title="Senha" hint="Trocar a senha encerra as suas outras sessões abertas." i={2}>
            <div className="p-5">
              <PasswordForm />
            </div>
          </Panel>
        </div>

        {isAdmin && (
          <Panel title="Integração com outro painel" hint="Para o seu outro sistema descobrir de quem é um link." i={3}>
            <div className="space-y-5 p-5">
              <p className="text-sm leading-relaxed text-ink-2">
                Seu outro painel pode perguntar ao PawPatrol <strong className="font-semibold text-ink">de qual funcionário veio um link</strong>. Crie uma chave e use na chamada abaixo.
              </p>
              <ApiKeyForm />
              {keys.length > 0 && (
                <ul className="divide-y divide-line overflow-hidden rounded-2xl bg-fill">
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
                <pre className="scroll-thin overflow-x-auto rounded-2xl bg-fill p-4 font-mono text-xs leading-relaxed text-ink-2">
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
