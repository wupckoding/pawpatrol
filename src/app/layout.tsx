import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { PointerGlow } from "@/components/fx";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "PawPatrol", template: "%s · PawPatrol" },
  description: "Painel do time PawPatrol",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f5fb" },
    { media: "(prefers-color-scheme: dark)", color: "#0c0d13" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // O tema escolhido fica num cookie, então a página já chega na cor certa (sem piscar).
  const theme = (await cookies()).get("pp_theme")?.value === "light" ? "light" : "dark";
  return (
    <html lang="pt-BR" data-theme={theme} className={`${GeistSans.variable} ${GeistMono.variable} antialiased`}>
      <body>
        <div className="backdrop" aria-hidden>
          <div className="grid-fx" />
          <div className="scan-fx" />
        </div>
        <PointerGlow />
        {children}
      </body>
    </html>
  );
}
