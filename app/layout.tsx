import "./style.css";
export const metadata = {
  title: "Tô de Plantão",
  description: "Escala, compromissos e folgas em um só calendário.",
  verification: process.env.VERCEL_ENV === "production"
    ? { google: "WhtgSpjQfaorWUhfPhilaYy4GM03UqDc8PzXfQbyPlI" }
    : undefined,
  robots: { index: false, follow: false },
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
