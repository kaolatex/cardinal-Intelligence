import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Noto_Sans_Thai } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "@/context/LanguageContext";
import { RaphaelChatWidget } from "@/components/RaphaelChatWidget";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const notoSansThai = Noto_Sans_Thai({
  subsets: ["thai"],
  variable: "--font-thai",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "RAPHAEL INTELLIGENCE — RC-1 Cognitive Architecture",
  description:
    "Portfolio & Real-time Cognitive Telemetry Visualizer for Raphael Core 1 (RC-1): PRG-Engine, PIM-Core, DSL-Solver, and AIC-Daemon.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${notoSansThai.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="bg-[#050505] text-[#F5F5F5] antialiased selection:bg-white selection:text-[#050505] overflow-x-hidden">
        <LanguageProvider>
          {children}
          <RaphaelChatWidget />
        </LanguageProvider>
      </body>
    </html>
  );
}
