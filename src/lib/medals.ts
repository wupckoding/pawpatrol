/** Pontos e medalhas do ranking. Arquivo puro: serve no servidor e no navegador. */

export const POINTS = {
  /** Cada link diferente verificado no dia. */
  link: 1,
  /** Print aprovado pelo administrador. */
  approved: 3,
  /** Print recusado pelo administrador. */
  rejected: -5,
  /** Bônus do dia em que a meta diária foi batida. */
  goal: 10,
  /** Dia de trabalho do time em que a pessoa não bateu a meta. */
  miss: -10,
};

export type Medal = { code: string; icon: string; name: string; hint: string; tier: "bronze" | "silver" | "gold" };

export const MEDALS: Medal[] = [
  { code: "first", icon: "🐾", name: "Primeiro passo", hint: "Verificou o primeiro link", tier: "bronze" },
  { code: "l100", icon: "🔗", name: "100 links", hint: "100 links verificados no total", tier: "bronze" },
  { code: "l500", icon: "⛓️", name: "500 links", hint: "500 links verificados no total", tier: "silver" },
  { code: "l1000", icon: "💎", name: "Mil links", hint: "1.000 links verificados no total", tier: "gold" },
  { code: "l2500", icon: "🧲", name: "Máquina", hint: "2.500 links verificados no total", tier: "gold" },
  { code: "l5000", icon: "🌟", name: "Lenda", hint: "5.000 links verificados no total", tier: "gold" },
  { code: "l10000", icon: "🪐", name: "Fora da curva", hint: "10.000 links verificados no total", tier: "gold" },
  { code: "d50", icon: "⚡", name: "Dia de 50", hint: "50 links em um único dia", tier: "bronze" },
  { code: "d100", icon: "🚀", name: "Dia de 100", hint: "100 links em um único dia", tier: "silver" },
  { code: "d200", icon: "☄️", name: "Dia de 200", hint: "200 links em um único dia", tier: "gold" },
  { code: "d300", icon: "🌪️", name: "Dia de 300", hint: "300 links em um único dia", tier: "gold" },
  { code: "w500", icon: "📈", name: "Semana forte", hint: "500 pontos em uma semana", tier: "silver" },
  { code: "w1500", icon: "🦾", name: "Semana monstra", hint: "1.500 pontos em uma semana", tier: "gold" },
  { code: "s3", icon: "🔥", name: "Pegando fogo", hint: "3 dias seguidos batendo a meta", tier: "bronze" },
  { code: "s7", icon: "🔥", name: "Semana perfeita", hint: "7 dias seguidos batendo a meta", tier: "silver" },
  { code: "s14", icon: "🔥", name: "Imparável", hint: "14 dias seguidos batendo a meta", tier: "gold" },
  { code: "s30", icon: "🌋", name: "Mês de fogo", hint: "30 dias seguidos batendo a meta", tier: "gold" },
  { code: "g1", icon: "✅", name: "Meta batida", hint: "Bateu a meta diária pela primeira vez", tier: "bronze" },
  { code: "g5", icon: "🎯", name: "Na mosca", hint: "Bateu a meta diária 5 vezes", tier: "bronze" },
  { code: "g10", icon: "🏹", name: "Mira certa", hint: "Bateu a meta diária 10 vezes", tier: "silver" },
  { code: "g25", icon: "🥷", name: "Disciplina", hint: "Bateu a meta diária 25 vezes", tier: "silver" },
  { code: "g50", icon: "🦅", name: "Atirador de elite", hint: "Bateu a meta diária 50 vezes", tier: "gold" },
  { code: "g100", icon: "🐺", name: "Centurião", hint: "Bateu a meta diária 100 vezes", tier: "gold" },
  { code: "p10", icon: "📸", name: "Bom de print", hint: "10 prints aprovados", tier: "bronze" },
  { code: "p50", icon: "🎞️", name: "Prova viva", hint: "50 prints aprovados", tier: "silver" },
  { code: "clean", icon: "🧼", name: "Mão limpa", hint: "20 prints aprovados sem nenhum recusado", tier: "gold" },
  { code: "champ", icon: "🏆", name: "Campeão da semana", hint: "Terminou uma semana em 1º lugar", tier: "silver" },
  { code: "champ3", icon: "👑", name: "Tricampeão", hint: "Terminou 3 semanas em 1º lugar", tier: "gold" },
  { code: "champ5", icon: "🦁", name: "Dinastia", hint: "Terminou 5 semanas em 1º lugar", tier: "gold" },
];

export const medal = (code: string | null | undefined) => MEDALS.find((m) => m.code === code) ?? null;

/** Elos, como nos jogos: sobem com os pontos acumulados desde o começo. */
export const ELOS = [
  { name: "Ferro", min: 0, color: "#8a8f98" },
  { name: "Bronze", min: 100, color: "#c07a45" },
  { name: "Prata", min: 500, color: "#aab4c2" },
  { name: "Ouro", min: 1500, color: "#f5b82e" },
  { name: "Platina", min: 3500, color: "#3fc1b0" },
  { name: "Esmeralda", min: 7000, color: "#2ecc71" },
  { name: "Diamante", min: 12000, color: "#6aa8ff" },
  { name: "Mestre", min: 20000, color: "#b05cff" },
  { name: "Grão-Mestre", min: 35000, color: "#ff4d5e" },
  { name: "Challenger", min: 60000, color: "#ffd76a" },
] as const;

/** Posição do elo (0 = Ferro) para um total de pontos. */
export function eloOf(points: number) {
  let i = 0;
  while (i + 1 < ELOS.length && points >= ELOS[i + 1].min) i++;
  return i;
}
