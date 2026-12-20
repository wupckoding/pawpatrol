/** Normaliza uma URL para comparação: sem protocolo, sem www, sem barra final. */
export function urlKey(raw: string): string | null {
  let s = raw.trim();
  if (!s) return null;
  if (!/^https?:\/\//i.test(s)) s = "https://" + s;
  let u: URL;
  try {
    u = new URL(s);
  } catch {
    return null;
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return null;
  if (!u.hostname.includes(".")) return null;
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  const path = u.pathname.replace(/\/+$/, "");
  return host + (u.port ? ":" + u.port : "") + path + u.search;
}

export function cleanUrl(raw: string): string | null {
  let s = raw.trim();
  if (!/^https?:\/\//i.test(s)) s = "https://" + s;
  try {
    const u = new URL(s);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.toString();
  } catch {
    return null;
  }
}

export type ParsedLine = { url: string; key: string; title: string | null };

/** Aceita "url", "título | url", "título;url" ou "url título" — uma por linha. */
export function parseLinkLines(text: string): { items: ParsedLine[]; invalid: number } {
  const items: ParsedLine[] = [];
  const seen = new Set<string>();
  let invalid = 0;
  for (const line of text.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    let rawUrl: string | undefined;
    let rest = "";
    const m = t.match(/https?:\/\/\S+/i);
    if (m) {
      rawUrl = m[0].replace(/[,;|]+$/, "");
      rest = t.replace(m[0], " ");
    } else {
      const parts = t.split(/[\s|;,]+/).filter(Boolean);
      rawUrl = parts.find((p) => /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(p));
      if (rawUrl) rest = t.replace(rawUrl, " ");
    }
    const url = rawUrl ? cleanUrl(rawUrl) : null;
    const key = url ? urlKey(url) : null;
    if (!url || !key || url.length > 2048) {
      invalid++;
      continue;
    }
    if (seen.has(key)) continue;
    seen.add(key);
    const title = rest.replace(/^[\s|;,\-–—:]+|[\s|;,\-–—:]+$/g, "").slice(0, 200) || null;
    items.push({ url, key, title });
  }
  return { items, invalid };
}
