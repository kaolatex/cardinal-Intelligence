"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";

export function SiteHeader() {
  const pathname = usePathname();
  const { locale, setLocale } = useLanguage();
  const isTh = locale === "th";
  const isCortex = pathname === "/cortex";

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-[#1F1F1F] bg-[#050505]/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-3">
          <span className="flex h-5 w-5 items-center justify-center border border-white/80">
            <span className="h-1.5 w-1.5 bg-white" />
          </span>
          <span className="font-mono text-xs font-medium tracking-[0.22em] text-white">
            CARDINAL INTELLIGENCE
          </span>
          <span className="hidden border-l border-[#27272A] pl-3 font-mono text-[10px] tracking-[0.18em] text-[#71717A] sm:inline">
            RC-1
          </span>
        </Link>

        <nav className="hidden items-center gap-6 font-mono text-[11px] uppercase tracking-[0.18em] text-[#8A8A8A] md:flex">
          <Link
            href={isCortex ? "/#architecture" : "#architecture"}
            className="transition-colors hover:text-white"
          >
            {isTh ? "สถาปัตยกรรม" : "Architecture"}
          </Link>
          <Link
            href={isCortex ? "/#models" : "#models"}
            className="transition-colors hover:text-white"
          >
            {isTh ? "รุ่นโมเดล" : "Models"}
          </Link>
          <Link
            href={isCortex ? "/#roadmap" : "#roadmap"}
            className="transition-colors hover:text-white"
          >
            {isTh ? "แผนพัฒนา" : "Roadmap"}
          </Link>
          <Link
            href="/cortex"
            className={`border px-2.5 py-1 transition-colors ${
              isCortex
                ? "border-white bg-white text-[#050505] font-medium"
                : "border-[#27272A] text-[#D4D4D8] hover:border-white/70 hover:text-white"
            }`}
          >
            /cortex
          </Link>
        </nav>

        <div className="flex items-center gap-2.5">
          {/* EN / TH Monochrome Language Switcher */}
          <div
            className="flex items-center border border-[#1F1F1F] bg-[#0A0A0A] p-0.5 font-mono text-[10px]"
            role="group"
            aria-label="Language Switcher"
          >
            <button
              type="button"
              onClick={() => setLocale("en")}
              className={`px-2 py-0.5 transition-colors cursor-pointer ${
                locale === "en"
                  ? "bg-white text-[#050505] font-medium"
                  : "text-[#71717A] hover:text-white"
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLocale("th")}
              className={`px-2 py-0.5 transition-colors cursor-pointer ${
                locale === "th"
                  ? "bg-white text-[#050505] font-medium"
                  : "text-[#71717A] hover:text-white"
              }`}
            >
              TH
            </button>
          </div>

          <a
            href="https://github.com/kaolatex/cardinal-intelligence"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden border border-[#1F1F1F] bg-[#0A0A0A] px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#A1A1AA] transition-colors hover:border-white/60 hover:text-white lg:inline-flex"
          >
            GITHUB
          </a>

          <div className="hidden items-center gap-2 border border-[#1F1F1F] bg-[#0A0A0A] px-3 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-[#D4D4D8] sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
            <span>PHASE 03 · 85%</span>
          </div>
        </div>
      </div>
    </header>
  );
}
