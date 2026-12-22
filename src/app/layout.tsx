import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Figtree } from "next/font/google";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

const figtree = Figtree({ subsets: ["latin", "latin-ext"], variable: "--font-figtree", display: "swap" });

export const metadata: Metadata = {
  title: { default: "PawPatrol", template: "%s · PawPatrol" },
  description: "Painel do time PawPatrol",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#dfe5e4" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1011" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // O tema escolhido fica num cookie, então a página já chega na cor certa (sem piscar).
  const theme = (await cookies()).get("pp_theme")?.value === "dark" ? "dark" : "light";
  return (
    <html lang="pt-BR" data-theme={theme} className={`${figtree.variable} ${GeistMono.variable} antialiased`}>
      <body>
        {children}
      </body>
    </html>
  );
}
