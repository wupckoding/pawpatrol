import type { Metadata } from "next";
import { headers } from "next/headers";
import { requireUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { ago } from "@/lib/format";
import { Avatar, Window } from "@/components/ui";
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
    <div className="grid items-start gap-4 lg:grid-cols-2">
      <Window title="Minha conta">
        <div className="space-y-5 p-4">
          <div className="flex items-center gap-3">
            <Avatar name={user.name} color={user.color} size={48} />
            <div>
              <p className="text-sm font-semibold">{user.name}</p>
              <p className="font-mono text-xs text-ink-2">
                {user.username} · {isAdmin ? "Administrador" : "Funcionário"}
              </p>
            </div>
          </div>
          <div className="border-t border-line pt-4">
            <h2 className="mb-3 text-sm font-semibold">Trocar senha</h2>
            <PasswordForm />
          </div>
        </div>
      </Window>

      {isAdmin && (
        <Window title="Integração com outro painel">
          <div className="space-y-4 p-4">
            <p className="text-[13px] leading-relaxed text-ink-2">
              Seu outro painel pode perguntar ao PawPatrol <strong className="font-medium text-ink">de qual funcionário veio um link</strong>. Crie uma chave e use na chamada abaixo.
            </p>
            <ApiKeyForm />
            {keys.length > 0 && (
              <ul className="divide-y divide-line rounded-xl border border-line">
                {keys.map((k) => (
                  <li key={k.id} className="flex items-center gap-3 px-3 py-2.5 text-[13px]">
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
              <pre className="scroll-thin overflow-x-auto rounded-xl border border-line bg-black/35 p-3 font-mono text-xs leading-relaxed text-ink-2">
{`curl -G "${origin}/api/v1/lookup" \\
  --data-urlencode "url=https://exemplo.com/pagina" \\
  -H "Authorization: Bearer pp_SUA_CHAVE"`}
              </pre>
              <p className="mt-2 text-xs text-ink-3">
                A resposta traz <code className="font-mono">employee.name</code>, <code className="font-mono">group</code> e <code className="font-mono">status</code> do link.
              </p>
            </div>
          </div>
        </Window>
      )}
    </div>
  );
}
