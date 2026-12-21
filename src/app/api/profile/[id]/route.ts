import { z } from "zod";
import { getUser } from "@/lib/auth";
import { boardCached } from "@/lib/board";
import { AVATAR, q } from "@/lib/db";

export type MiniProfile = {
  id: string;
  name: string;
  username: string;
  color: string;
  avatar: string | null;
  role: "admin" | "member";
  bio: string | null;
  online: boolean;
  /** Dias desde que a conta foi criada. */
  days: number;
  leader: string | null;
  /** Números do ranking; null para quem não entra nele (administradores). */
  stats: {
    elo: number;
    points: number;
    links: number;
    /** Posição na semana e quantas pessoas disputam. */
    rank: number;
    of: number;
    weekPoints: number;
    todayLinks: number;
    goal: number;
    streak: number;
    bestStreak: number;
    best: { links: number; day: string } | null;
    approved: number;
    rejected: number;
    titles: number;
    medals: string[];
  } | null;
};

/** Mini perfil de alguém do painel, para o popup do chat: dados públicos e números do ranking. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await getUser();
  if (!me || me.must_change_password) return new Response(null, { status: 401 });
  const id = z.string().uuid().safeParse((await params).id).data;
  if (!id) return new Response(null, { status: 404 });
  const [[u], board] = await Promise.all([
    q<Omit<MiniProfile, "stats">>(
      `select u.id, u.name, u.username, u.color, ${AVATAR("u")} avatar, u.role, u.bio,
              coalesce(u.last_seen_at > now() - interval '2 minutes', false) online,
              floor(extract(epoch from now() - u.created_at) / 86400)::int days,
              (select l.name from users l where l.id = u.leader_id and l.active) leader
         from users u where u.id = $1 and u.active`,
      [id],
    ),
    boardCached().catch(() => null),
  ]);
  if (!u) return new Response(null, { status: 404 });
  const p = board?.players.find((x) => x.id === id);
  const order = board ? [...board.players].sort((a, b) => b.week.points - a.week.points) : [];
  const profile: MiniProfile = {
    ...u,
    stats:
      p && board
        ? {
            elo: p.elo,
            points: p.total.points,
            links: p.total.links,
            rank: order.findIndex((x) => x.week.points === p.week.points) + 1, // empate divide a posição
            of: order.length,
            weekPoints: p.week.points,
            todayLinks: p.today.links,
            goal: board.goal,
            streak: p.streak,
            bestStreak: p.bestStreak,
            best: p.best,
            approved: p.approved,
            rejected: p.rejected,
            titles: p.titles,
            medals: p.medals,
          }
        : null,
  };
  return Response.json(profile, { headers: { "Cache-Control": "no-store" } });
}
