import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { team } from "@/lib/data";
import { ago, pct } from "@/lib/format";
import { Avatar, Progress, Window, cx } from "@/components/ui";
import { CreateUserForm, UserActions } from "@/components/forms";

export const metadata: Metadata = { title: "Equipe" };

export default async function TeamPage() {
  const me = await requireAdmin();
  const people = await team();
  return (
    <div className="grid items-start gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
      <Window title="Nova conta">
        <div className="p-4">
          <CreateUserForm />
        </div>
      </Window>

      <Window title="Equipe" toolbar={<span className="text-xs text-ink-2">{people.length} contas</span>}>
        <ul className="grid gap-3 p-3 sm:grid-cols-2">
          {people.map((p, i) => (
            <li key={p.id} style={{ "--i": i } as React.CSSProperties} className={cx("rise transition-colors hover:border-white/20 rounded-xl border border-line bg-fill p-3.5", !p.active && "opacity-60")}>
              <div className="flex items-center gap-3">
                <Avatar name={p.name} color={p.color} size={40} online={p.active ? p.online : undefined} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {p.name} {p.id === me.id && <span className="font-normal text-ink-3">(você)</span>}
                  </p>
                  <p className="truncate font-mono text-xs text-ink-2">{p.username}</p>
                </div>
                <span
                  className={cx(
                    "rounded-full px-2 py-0.5 text-[11px] font-medium",
                    !p.active ? "bg-bad/15 text-[#ff6961]" : p.role === "admin" ? "bg-amber/20 text-amber" : "bg-white/10 text-ink-2",
                  )}
                >
                  {!p.active ? "Desativada" : p.role === "admin" ? "Admin" : "Funcionário"}
                </span>
              </div>
              {p.role === "member" && (
                <div className="mt-3">
                  <div className="mb-1.5 flex justify-between text-xs text-ink-2">
                    <span>
                      {p.groups} grupo{p.groups === 1 ? "" : "s"} · {p.total} links
                    </span>
                    <span className="tabular-nums">{pct(p.ok + p.broken, p.total)}%</span>
                  </div>
                  <Progress ok={p.ok} broken={p.broken} total={p.total} />
                </div>
              )}
              <p className="mt-2.5 text-xs text-ink-3">Último acesso: {p.online ? "online agora" : ago(p.last_seen_at)}</p>
              <div className="mt-3 border-t border-line pt-3">
                <UserActions id={p.id} active={p.active} self={p.id === me.id} />
              </div>
            </li>
          ))}
        </ul>
      </Window>
    </div>
  );
}
