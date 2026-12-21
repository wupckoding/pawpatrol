import { medal } from "./medals";
export function ago(d: Date | string | null | undefined): string {
  if (!d) return "nunca";
  const s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "agora";
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  const days = Math.floor(s / 86400);
  return days === 1 ? "ontem" : `há ${days} dias`;
}

export function minutes(m: number): string {
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}min`;
}

export function pct(part: number, total: number): number {
  return total ? Math.round((part / total) * 100) : 0;
}

export function host(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function initials(name: string): string {
  const p = name.trim().split(/\s+/);
  return ((p[0]?.[0] ?? "") + (p.length > 1 ? p[p.length - 1][0] : "")).toUpperCase();
}

const WEEK = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
/** "2026-12-20" → "dom" (sem depender de fuso). */
export function weekday(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  return WEEK[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

/** Segundos → "agora", "há 40 s", "há 3 min", "há 2 h", "há 4 dias". */
export function since(s: number | null | undefined): string {
  if (s == null) return "nunca";
  if (s < 5) return "agora";
  if (s < 60) return `há ${s} s`;
  if (s < 3600) return `há ${Math.floor(s / 60)} min`;
  if (s < 86400) return `há ${Math.floor(s / 3600)} h`;
  const d = Math.floor(s / 86400);
  return d === 1 ? "ontem" : `há ${d} dias`;
}

/** Resume o navegador e o sistema a partir do user-agent: "Chrome · Windows". */
export function device(ua: string | null | undefined): string {
  if (!ua) return "Aparelho desconhecido";
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Navegador";
  const os = /iPhone|iPad/.test(ua) ? "iPhone/iPad" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "";
  return os ? `${browser} · ${os}` : browser;
}

type Ev = { kind: string; n: number | null; detail: string | null; actor_id: string | null; actor_name: string | null; target_id: string | null; target_name: string | null };

/** Texto de uma atividade para quem está lendo (`me`) e para onde o clique leva. */
export function eventText(e: Ev, me: string, isAdmin: boolean): { text: string; href: string } {
  const mine = e.target_id === me;
  const a = e.actor_id === me ? "Você" : (e.actor_name ?? "Alguém");
  const t = mine ? "você" : (e.target_name ?? "alguém");
  const n = e.n ?? 0;
  const links = `${n} link${n === 1 ? "" : "s"}`;
  const person = (id: string | null) => (isAdmin && id ? `/admin/team/${id}` : "/team");
  switch (e.kind) {
    case "pass":
      return { text: `${a} passou ${links} para ${t}`, href: mine ? "/links" : person(e.target_id) };
    case "proof_ok":
      return mine ? { text: "Seu print foi aprovado", href: "/links" } : { text: `${a} aprovou um print de ${t}`, href: "/admin/audit" };
    case "proof_bad":
      return mine
        ? { text: "Seu print foi recusado: verifique o link de novo", href: "/links" }
        : { text: `${a} recusou um print de ${t}`, href: "/admin/audit" };
    case "done":
      return e.actor_id === me ? { text: "Você zerou os seus links 🎉", href: "/links" } : { text: `${a} terminou todos os links`, href: person(e.actor_id) };
    case "stock":
      return { text: `${a} carregou ${links} no estoque${e.detail ? ` · ${e.detail}` : ""}`, href: "/admin/links" };
    case "join":
      return mine ? { text: `${a} criou a sua conta`, href: "/settings" } : { text: `${a} criou a conta de ${t}`, href: person(e.target_id) };
    case "goal":
      return { text: e.actor_id === me ? `Você bateu a meta do dia! 🎯 (${links})` : `🎯 ${a} bateu a meta do dia (${links})`, href: "/ranking" };
    case "lead":
      return { text: e.actor_id === me ? "Você assumiu o 1º lugar da semana! 👑" : `👑 ${a} assumiu o 1º lugar da semana`, href: "/ranking" };
    case "record":
      return {
        text:
          e.detail === "panel"
            ? `🚀 ${e.actor_id === me ? "Você bateu" : `${a} bateu`} o recorde do painel: ${links} em um dia`
            : `📈 ${e.actor_id === me ? "Você bateu o seu recorde" : `${a} bateu o próprio recorde`}: ${links} em um dia`,
        href: "/ranking",
      };
    case "elo":
      return { text: `⬆️ ${e.actor_id === me ? "Você subiu" : `${a} subiu`} para o elo ${e.detail ?? "seguinte"}`, href: "/ranking" };
    case "medal": {
      const m = medal(e.detail);
      return { text: `${m?.icon ?? "🏅"} ${e.actor_id === me ? "Você ganhou" : `${a} ganhou`} a medalha “${m?.name ?? "nova"}”`, href: "/ranking" };
    }
    case "work_on":
      return { text: `PDF ON: pode trabalhar (${a === "Você" ? "você ligou" : `ligado por ${a}`})`, href: "/" };
    case "work_off":
      return { text: `PDF OFF: trabalho parado (${a === "Você" ? "você desligou" : `desligado por ${a}`})`, href: "/" };
    case "pdf":
      return { text: `${a === "Você" ? "Você adicionou" : `${a} adicionou`} o PDF “${e.detail ?? ""}”`, href: "/pdfs" };
    case "notice":
      return { text: `${e.actor_id === me ? "Você publicou um aviso" : `Aviso de ${a}`}: ${e.detail ?? ""}`, href: "/avisos" };
    default:
      return { text: "Atividade", href: "/" };
  }
}

/** Bytes → "820 KB", "3,4 MB". */
export function fileSize(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`;
}
