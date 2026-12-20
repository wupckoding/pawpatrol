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

/** A mesma chave, sem os parâmetros (?utm_source=...). Usada como segunda tentativa na busca. */
export function urlKeyNoQuery(key: string): string {
  return key.split("?")[0];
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

// Domínio "pelado" (sem http): precisa terminar em letras, para "Preço 1.500" não virar link.
const BARE = /^(?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?(?:[/?#]\S*)?$/i;
const unquote = (s: string) => s.trim().replace(/^["'“”]+|["'“”]+$/g, "").trim();

/**
 * Lê a lista colada pelo admin, uma entrada por linha. Aceita:
 *   url · "título | url" · "url;título" · "título,url" (CSV, com ou sem aspas) · "url título"
 */
export function parseLinkLines(text: string): { items: ParsedLine[]; invalid: number; repeated: number } {
  const items: ParsedLine[] = [];
  const seen = new Set<string>();
  let invalid = 0;
  let repeated = 0;

  for (const line of text.replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;

    // 1) Separa em campos por | ; tab, ou vírgula de CSV.
    const fields = t
      .split(/\s*[|;\t]\s*|"\s*,\s*"?|"?\s*,\s*"|,\s+/)
      .map(unquote)
      .filter(Boolean);

    let rawUrl = fields.find((f) => /^https?:\/\/\S+$/i.test(f)) ?? fields.find((f) => BARE.test(f));
    let rest = fields.filter((f) => f !== rawUrl).join(" ");

    // 2) Sem separador: "título https://url" ou "dominio.com título".
    if (!rawUrl) {
      const words = unquote(t).split(/\s+/);
      rawUrl = words.find((w) => /^https?:\/\/\S+$/i.test(w)) ?? words.find((w) => BARE.test(w));
      rest = words.filter((w) => w !== rawUrl).join(" ");
    }

    const url = rawUrl ? cleanUrl(rawUrl.replace(/[,;|"']+$/, "")) : null;
    const key = url ? urlKey(url) : null;
    if (!url || !key || url.length > 2048) {
      invalid++;
      continue;
    }
    if (seen.has(key)) {
      repeated++;
      continue;
    }
    seen.add(key);
    const title = rest.replace(/^[\s\-–—:]+|[\s\-–—:]+$/g, "").slice(0, 200) || null;
    items.push({ url, key, title });
  }
  return { items, invalid, repeated };
}
