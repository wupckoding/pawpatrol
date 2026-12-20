/** Remonta a cada navegação: é o que faz a página entrar com animação. */
export default function DeskTemplate({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>;
}
