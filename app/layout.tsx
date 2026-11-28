import "./style.css";
export const metadata = {
  title: "Tô de Plantão",
  description: "Escala, compromissos e folgas em um só calendário.",
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
