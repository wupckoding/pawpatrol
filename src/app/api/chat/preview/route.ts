import { getUser } from "@/lib/auth";
import { q } from "@/lib/db";
import { previewable } from "@/lib/preview";

type Preview = { title: string | null; description: string | null; site: string | null };

const decode = (s: string) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();

const meta = (html: string, name: string) => {
  const tag = new RegExp(`<meta[^>]+(?:property|name)=["']${name}["'][^>]*>`, "i").exec(html)?.[0];
  const value = tag && /content=["']([^"']*)["']/i.exec(tag)?.[1];
  return value ? decode(value).slice(0, 300) : null;
};

/** Abre a página (só de site da lista, só https, sem seguir redirecionamento) e tira título e descrição. */
async function look(url: string): Promise<Preview> {
  const empty = { title: null, description: null, site: null };
  const host = new URL(url).hostname.replace(/^www\./, "");
  try {
    if (/(^|\.)youtube\.com$|^youtu\.be$/.test(host)) {
      const res = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`, { redirect: "manual", signal: AbortSignal.timeout(4000) });
      if (!res.ok) return empty;
      const j = (await res.json()) as { title?: string; author_name?: string };
      return { title: j.title?.slice(0, 300) ?? null, description: j.author_name?.slice(0, 300) ?? null, site: "YouTube" };
    }
    const res = await fetch(url, { redirect: "manual", signal: AbortSignal.timeout(4000), headers: { "User-Agent": "Mozilla/5.0 (compatible; LinkPreview/1.0)", Accept: "text/html" } });
    if (!res.ok || !(res.headers.get("content-type") ?? "").includes("text/html") || !res.body) return empty;
    // Lê só o começo da página: o que interessa está no <head>.
    const reader = res.body.getReader();
    const parts: Uint8Array[] = [];
    let size = 0;
    while (size < 200_000) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      size += value.length;
    }
    void reader.cancel().catch(() => {});
    const html = Buffer.concat(parts).toString("utf8");
    const title = meta(html, "og:title") ?? (/<title[^>]*>([^<]*)<\/title>/i.exec(html)?.[1] ? decode(/<title[^>]*>([^<]*)<\/title>/i.exec(html)![1]).slice(0, 300) : null);
    return { title, description: meta(html, "og:description") ?? meta(html, "description"), site: meta(html, "og:site_name") ?? host };
  } catch {
    return empty;
  }
}

/** Prévia de um link do chat: ?u=<endereço>. Guarda o resultado por 7 dias. */
export async function GET(req: Request) {
  const user = await getUser();
  if (!user || user.must_change_password) return new Response(null, { status: 401 });
  const url = previewable(new URL(req.url).searchParams.get("u") ?? "");
  if (!url) return Response.json({ title: null });
  const [hit] = await q<Preview>("select title, description, site from link_previews where url = $1 and fetched_at > now() - interval '7 days'", [url]);
  if (hit) return Response.json(hit, { headers: { "Cache-Control": "private, max-age=3600" } });
  const p = await look(url);
  await q(
    `insert into link_previews (url, title, description, site) values ($1,$2,$3,$4)
     on conflict (url) do update set title = excluded.title, description = excluded.description, site = excluded.site, fetched_at = now()`,
    [url, p.title, p.description, p.site],
  );
  return Response.json(p, { headers: { "Cache-Control": "private, max-age=3600" } });
}
