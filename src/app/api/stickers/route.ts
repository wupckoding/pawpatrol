import { getUser } from "@/lib/auth";
import { stickerList } from "@/lib/data";

/** Figurinhas do painel, para o seletor do chat. */
export async function GET() {
  const user = await getUser();
  if (!user || user.must_change_password) return new Response(null, { status: 401 });
  return Response.json({ stickers: await stickerList(user.id, user.role === "admin") }, { headers: { "Cache-Control": "no-store" } });
}
