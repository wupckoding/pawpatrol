import { createHash } from "node:crypto";
import { q } from "@/lib/db";
import { lookup } from "@/lib/data";
import { urlKey, urlKeyNoQuery } from "@/lib/url";

/**
 * Integração com outros painéis: de qual funcionário veio este link?
 *   GET /api/v1/lookup?url=https://exemplo.com/x
 *   Authorization: Bearer pp_...
 *
 * `match` em cada resultado: "exact" (mesmo endereço) ou "similar" (mesmo endereço, parâmetros diferentes).
 */
export async function GET(req: Request) {
  const auth = req.headers.get("authorization") || "";
  const key = /^bearer /i.test(auth) ? auth.slice(7).trim() : "";
  if (!key.startsWith("pp_")) return Response.json({ error: "unauthorized" }, { status: 401 });
  const hash = createHash("sha256").update(key).digest("hex");
  const found = await q("update api_keys set last_used_at = now() where key_hash = $1 returning id", [hash]);
  if (!found.length) return Response.json({ error: "unauthorized" }, { status: 401 });

  const url = (new URL(req.url).searchParams.get("url") || "").trim();
  if (url.length > 2048) return Response.json({ error: "url_too_long" }, { status: 400 });
  const k = urlKey(url);
  if (!k) return Response.json({ error: "invalid_url" }, { status: 400 });

  const hits = (await lookup(k, urlKeyNoQuery(k), "", 20)).filter((h) => h.match !== "partial");
  return Response.json({
    url,
    found: hits.length > 0,
    matches: hits.map((h) => ({
      match: h.match,
      url: h.url,
      title: h.title,
      status: h.status,
      checked_at: h.checked_at,
      group: h.group_name,
      employee: { name: h.owner_name, username: h.owner_username, active: h.owner_active },
    })),
  });
}
