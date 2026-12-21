/** Sites de que o painel aceita buscar título para a prévia de link. Qualquer outro endereço nunca é aberto pelo servidor. */
const HOSTS = ["youtube.com", "youtu.be", "t.me", "github.com", "wikipedia.org", "docs.google.com", "drive.google.com", "google.com", "mercadolivre.com.br", "globo.com", "uol.com.br"];

/** Devolve o endereço normalizado se ele for de um site da lista (só https, sem porta nem usuário), senão null. */
export function previewable(raw: string): string | null {
  try {
    const u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    if (u.protocol !== "https:" || u.port || u.username || u.password) return null;
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    if (!HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) return null;
    u.hash = "";
    return u.toString().slice(0, 600);
  } catch {
    return null;
  }
}
