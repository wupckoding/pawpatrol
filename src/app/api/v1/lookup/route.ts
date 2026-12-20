import { createHash } from "node:crypto";
import { q } from "@/lib/db";
import { lookup } from "@/lib/data";
import { urlKey } from "@/lib/url";

/**
 * Integração com outros painéis: de qual funcionário veio este link?
 *   GET /api/v1/lookup?url=https://exemplo.com/x
 *   Authorization: Bearer pp_...
 */
export async function GET(req: Request) {
  const auth = req.headers.get("authorization") || "";
  const key = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!key.startsWith("pp_")) return Response.json({ error: "unauthorized" }, { status: 401 });
  const hash = createHash("sha256").update(key).digest("hex");
  const found = await q("update api_keys set last_used_at = now() where key_hash = $1 returning id", [hash]);
  if (!found.length) return Response.json({ error: "unauthorized" }, { status: 401 });

  const url = (new URL(req.url).searchParams.get("url") || "").trim().slice(0, 2048);
  const k = urlKey(url);
  if (!k) return Response.json({ error: "invalid_url" }, { status: 400 });

  const hits = (await lookup(k, k)).filter((h) => h.exact);
  return Response.json({
    url,
    found: hits.length > 0,
    matches: hits.map((h) => ({
      url: h.url,
      title: h.title,
      status: h.status,
      checked_at: h.checked_at,
      group: h.group_name,
      employee: { name: h.owner_name, username: h.owner_username },
    })),
  });
}
