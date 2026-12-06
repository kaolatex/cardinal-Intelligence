import type { Metadata } from "next";
import { IBM_Plex_Sans_Thai, Inter, JetBrains_Mono, Noto_Sans_Thai } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "@/context/LanguageContext";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const ibmPlexSansThai = IBM_Plex_Sans_Thai({
  subsets: ["thai", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-ibm-thai",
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
  title: "CARDINAL INTELLIGENCE — RC-1 (Raphael Core 1)",
  description:
    "Cardinal Intelligence — Real-time Cognitive Telemetry Interface powered by RC-1 (Raphael Core 1): PRG-Engine, PIM-Core, DSL-Solver, AIC-Daemon, and BROCA-BRIDGE 7B.",
  openGraph: {
    title: "CARDINAL INTELLIGENCE — RC-1 (Raphael Core 1)",
    description:
      "Convergent 384-D Cognitive Architecture uniting PRG-Engine, PIM-Core, Proposer-Arbiter DSL-Solver, AIC-Daemon, and BROCA-BRIDGE 7B.",
    siteName: "Cardinal Intelligence",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "CARDINAL INTELLIGENCE — RC-1 (Raphael Core 1)",
    description:
      "Real-time 384-D Cognitive Architecture & Neural Telemetry Command Center.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${ibmPlexSansThai.variable} ${notoSansThai.variable} ${jetbrainsMono.variable} dark`}
    >
      <body className="bg-[#050505] text-[#F5F5F5] antialiased selection:bg-white selection:text-[#050505] overflow-x-hidden">
        <LanguageProvider>{children}</LanguageProvider>
      </body>
    </html>
  );
}
