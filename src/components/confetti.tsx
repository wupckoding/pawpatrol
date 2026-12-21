const COLORS = ["#ff9f0a", "#30d158", "#0a84ff", "#ff375f", "#bf5af2", "#ffd60a"];

/** Chuva de confete por cima da tela, uma vez. Não bloqueia cliques. */
export function Confetti() {
  return (
    <div className="pointer-events-none fixed inset-0 z-[60] overflow-hidden" aria-hidden>
      {Array.from({ length: 48 }, (_, i) => (
        <span
          key={i}
          className="confetti"
          style={
            {
              left: `${(i * 37) % 100}%`,
              background: COLORS[i % COLORS.length],
              "--delay": `${((i * 53) % 90) / 100}s`,
              "--dur": `${2.2 + ((i * 29) % 14) / 10}s`,
              "--dx": `${((i * 41) % 160) - 80}px`,
              "--rot": `${360 + ((i * 97) % 720)}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
