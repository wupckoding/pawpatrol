import { ELOS } from "@/lib/medals";
import { cx } from "./ui";

/** Metal de cada elo: claro, médio, escuro e a cor da gema. */
const METAL = [
  ["#c9ccd2", "#7b7f87", "#34363b", "#9aa0aa"], // Ferro
  ["#f0b88a", "#b06a36", "#55300f", "#ff9a52"], // Bronze
  ["#ffffff", "#aab4c2", "#566170", "#dfe9f5"], // Prata
  ["#fff0a8", "#f0b429", "#7d5200", "#ffd84d"], // Ouro
  ["#c4fff5", "#3fc1b0", "#11584f", "#7ff5e3"], // Platina
  ["#b5ffd0", "#2ecc71", "#0c5a30", "#5dffa0"], // Esmeralda
  ["#e2eeff", "#6aa8ff", "#23439c", "#9cc8ff"], // Diamante
  ["#f0d6ff", "#b05cff", "#4b1788", "#d79bff"], // Mestre
  ["#ffc6ca", "#ff4d5e", "#7d0f1b", "#ff8f99"], // Grão-Mestre
  ["#fff6cf", "#ffd76a", "#1d4f8f", "#6fe0ff"], // Challenger
] as const;

const SHIELD = "M60 22 L93 35 V66 C93 87 77 101 60 110 C43 101 27 87 27 66 V35 Z";
const INNER = "M60 31 L85 41 V66 C85 82 73 93 60 100 C47 93 35 82 35 66 V41 Z";
// Penas da asa esquerda, de cima para baixo (a direita é o espelho).
const FEATHERS = ["M33 52 C20 44 9 31 5 12 C17 27 27 33 36 40 Z", "M32 64 C18 60 7 50 1 34 C13 46 24 51 34 55 Z", "M34 76 C22 76 11 69 4 57 C15 65 25 67 35 68 Z"];

/**
 * Emblema do elo, desenhado para o painel: escudo de metal com gema. Quanto mais alto o elo, mais enfeite:
 * asas a partir do Ouro, coroa a partir da Platina, joias na coroa a partir do Mestre e brilho no Challenger.
 */
export function EloEmblem({ i, size = 48 }: { i: number; size?: number }) {
  const t = Math.max(0, Math.min(ELOS.length - 1, i));
  const [light, mid, dark, gem] = METAL[t];
  const id = `elo${t}`;
  const feathers = t >= 3 ? Math.min(3, t - 2) : 0;
  const wings = FEATHERS.slice(0, feathers).map((d, k) => <path key={k} d={d} fill={`url(#${id}m)`} stroke={dark} strokeWidth="1.5" strokeLinejoin="round" />);
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      role="img"
      aria-label={`Elo ${ELOS[t].name}`}
      className="shrink-0"
      style={t >= 7 ? { filter: `drop-shadow(0 0 ${t === 9 ? 7 : 4}px ${gem}aa)` } : undefined}
    >
      <defs>
        <linearGradient id={`${id}m`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={light} />
          <stop offset="0.5" stopColor={mid} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        <linearGradient id={`${id}d`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={dark} />
          <stop offset="1" stopColor="#0b0c10" />
        </linearGradient>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.45" stopColor={gem} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
      </defs>

      {feathers > 0 && (
        <>
          <g>{wings}</g>
          <g transform="translate(120 0) scale(-1 1)">{wings}</g>
        </>
      )}

      {/* Coroa */}
      {t >= 4 && (
        <path
          d={t >= 7 ? "M38 30 L34 6 L47 19 L60 1 L73 19 L86 6 L82 30 Z" : "M42 30 L40 13 L50 22 L60 8 L70 22 L80 13 L78 30 Z"}
          fill={`url(#${id}m)`}
          stroke={dark}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
      )}
      {t >= 7 && (
        <>
          <circle cx="60" cy="5" r="3.2" fill={gem} stroke={dark} strokeWidth="1" />
          <circle cx="34.5" cy="8" r="2.6" fill={gem} stroke={dark} strokeWidth="1" />
          <circle cx="85.5" cy="8" r="2.6" fill={gem} stroke={dark} strokeWidth="1" />
        </>
      )}

      {/* Escudo */}
      <path d={SHIELD} fill={`url(#${id}m)`} stroke={dark} strokeWidth="2" strokeLinejoin="round" />
      <path d={INNER} fill={`url(#${id}d)`} stroke={light} strokeOpacity="0.55" strokeWidth="1.5" strokeLinejoin="round" />
      {/* Reflexo do metal */}
      <path d="M60 22 L27 35 V52 C38 44 50 40 60 39 Z" fill="#ffffff" opacity="0.18" />

      {/* Gema */}
      <path d="M60 45 L75 63 L60 88 L45 63 Z" fill={`url(#${id}g)`} stroke={light} strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M60 45 L75 63 L60 66 L45 63 Z" fill="#ffffff" opacity="0.35" />
      <path d="M60 45 L60 88 M45 63 L75 63" stroke={dark} strokeOpacity="0.35" strokeWidth="0.8" />

      {/* Divisas: uma a mais a cada dois elos */}
      {Array.from({ length: Math.min(3, Math.floor(t / 2)) }, (_, k) => (
        <path key={k} d={`M${50 - k * 0} ${100 + k * 5} L60 ${105 + k * 5} L70 ${100 + k * 5}`} fill="none" stroke={light} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity={0.9 - k * 0.2} />
      ))}
    </svg>
  );
}

/** Cor do elo para texto: puxada para a tinta do tema, legível no claro e no escuro. */
export const eloInk = (i: number) => `color-mix(in srgb, ${ELOS[Math.max(0, Math.min(ELOS.length - 1, i))].color} 45%, var(--ink))`;

/** Selo do elo (Ferro… Challenger): emblema pequeno e o nome, na cor do elo. */
export function Elo({ i, big = false }: { i: number; big?: boolean }) {
  const t = Math.max(0, Math.min(ELOS.length - 1, i));
  const e = ELOS[t];
  return (
    <span
      title={`Elo ${e.name}: a partir de ${e.min.toLocaleString("pt-BR")} pontos`}
      className={cx("inline-flex shrink-0 items-center gap-1 rounded-full border font-bold uppercase tracking-wide", big ? "h-8 pl-1 pr-3 text-[12px]" : "h-[22px] pl-0.5 pr-2 text-[10px]")}
      style={{ color: eloInk(t), borderColor: `${e.color}80`, background: `${e.color}1f` }}
    >
      <EloEmblem i={t} size={big ? 26 : 18} />
      {e.name}
    </span>
  );
}
