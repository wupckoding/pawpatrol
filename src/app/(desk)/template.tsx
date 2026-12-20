/** Remonta a cada navegação: é o que faz a janela "abrir" ao trocar de página. */
export default function DeskTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>;
}
