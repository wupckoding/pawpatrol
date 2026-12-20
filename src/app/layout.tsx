import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "PawPatrol", template: "%s · PawPatrol" },
  description: "Painel do time PawPatrol",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: "#0b0b18" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${GeistSans.variable} ${GeistMono.variable} antialiased`}>
      <body>
        <div className="wallpaper" aria-hidden />
        {children}
      </body>
    </html>
  );
}
