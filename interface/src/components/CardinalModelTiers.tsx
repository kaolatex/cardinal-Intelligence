"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Zap, Brain, Cpu, Sparkles } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

type TierId = "sage" | "great-sage" | "raphael" | "ciel";

interface ModelTier {
  id: TierId;
  rank: string;
  name: string;
  tierEn: string;
  tierTh: string;
  variants: string[];
  summaryEn: string;
  summaryTh: string;
  detailEn: string;
  detailTh: string;
  latencyEn: string;
  latencyTh: string;
  focusEn: string;
  focusTh: string;
  statusEn: string;
  statusTh: string;
  isCurrentTrack?: boolean;
}

const CARDINAL_TIERS: ModelTier[] = [
  {
    id: "sage",
    rank: "TIER 01",
    name: "Sage",
    tierEn: "Ultra-Light",
    tierTh: "Ultra-Light",
    variants: ["Sage 1.0", "Sage 3.8"],
    summaryEn:
      "Ultra-fast, natural, and responsive — built for low-latency everyday conversation and lightweight edge tasks.",
    summaryTh:
      "เน้นเร็ว เป็นธรรมชาติ และตอบสนองฉับไว เหมาะสำหรับการสนทนาทั่วไปและงานเบาที่ต้องการความหน่วงต่ำ",
    detailEn:
      "Distilled conversational backbone tuned for natural Thai/English fluency with minimal memory footprint.",
    detailTh:
      "โมเดลขนาดกะทัดรัดที่จูนให้สื่อสารไทย/อังกฤษได้อย่างลื่นไหลเป็นธรรมชาติ ใช้ทรัพยากรเครื่องน้อยและตอบสนองทันที",
    latencyEn: "ULTRA-LOW",
    latencyTh: "ต่ำมาก (เร็วที่สุด)",
    focusEn: "Speed & Natural Dialogue",
    focusTh: "ความเร็วและบทสนทนาที่เป็นธรรมชาติ",
    statusEn: "PIPELINE · SLLM",
    statusTh: "สายการพัฒนา SLLM",
  },
  {
    id: "great-sage",
    rank: "TIER 02",
    name: "Great Sage",
    tierEn: "Standard",
    tierTh: "Standard",
    variants: ["Great Sage 7B"],
    summaryEn:
      "Deeper analytical thinking with structured reasoning — balanced for technical problem-solving and knowledge synthesis.",
    summaryTh:
      "คิดวิเคราะห์ลึกขึ้น มีเหตุผล และจัดโครงสร้างคำตอบเป็นระบบ สมดุลทั้งความฉลาดและความเร็วสำหรับงานเทคนิค",
    detailEn:
      "Balances reasoning depth and inference throughput, bridging natural language fluency with multi-step logic verification.",
    detailTh:
      "สมดุลระหว่างการคิดวิเคราะห์เชิงตรรกะและความเร็วในการประมวลผล เหมาะกับงานวิเคราะห์ โค้ด และการสรุปองค์ความรู้",
    latencyEn: "LOW",
    latencyTh: "ต่ำ (สมดุล)",
    focusEn: "Structured Reasoning",
    focusTh: "การคิดวิเคราะห์และเหตุผลเชิงลึก",
    statusEn: "STANDARD TRACK",
    statusTh: "รุ่นมาตรฐาน",
  },
  {
    id: "raphael",
    rank: "TIER 03",
    name: "Raphael",
    tierEn: "Advanced",
    tierTh: "Advanced",
    variants: ["RC-1 Core", "BROCA-BRIDGE 7B"],
    summaryEn:
      "High-speed advanced analysis powered by RC-1 (Raphael Core 1) — uniting 384-D latent synthesis with rapid execution.",
    summaryTh:
      "วิเคราะห์ระดับสูงและเร็วมาก ขับเคลื่อนด้วยแกน RC-1 (Raphael Core 1) ผสานการกลั่นกรองความคิดแบบ Proposer ↔ Arbiter",
    detailEn:
      "Active flagship engineering track: PRG-Engine, PIM-Core Dynamic EMA, DSL-Solver dialectic loop, and BROCA-BRIDGE verbal cortex.",
    detailTh:
      "แกนหลักที่กำลังพัฒนาและใช้งานจริงในปัจจุบัน รวม PRG-Engine, PIM-Core, DSL-Solver และ BROCA-BRIDGE 7B เข้าด้วยกัน",
    latencyEn: "HIGH-SPEED",
    latencyTh: "เร็วมาก (ระดับสูง)",
    focusEn: "Advanced Dialectic Synthesis",
    focusTh: "การวิเคราะห์ระดับสูงและความแม่นยำ",
    statusEn: "ACTIVE CORE · RC-1",
    statusTh: "แกนหลักปัจจุบัน · RC-1",
    isCurrentTrack: true,
  },
  {
    id: "ciel",
    rank: "TIER 04",
    name: "Ciel",
    tierEn: "Flagship",
    tierTh: "Flagship",
    variants: ["AGI Horizon"],
    summaryEn:
      "Pinnacle flagship intelligence aimed toward AGI — designed for autonomous self-learning, deep agency, and long-horizon reasoning.",
    summaryTh:
      "ระดับสูงสุด มุ่งสู่ AGI — ออกแบบเพื่อการเรียนรู้ด้วยตนเองอย่างอิสระ การวางแผนระยะยาว และสติปัญญาเชิงรู้คิดเต็มรูปแบบ",
    detailEn:
      "Long-horizon target architecture uniting autonomous self-learning loops, full episodic memory consolidation, and independent execution.",
    detailTh:
      "เป้าหมายสูงสุดของระบบ Cardinal ผสานวงจรเรียนรู้ด้วยตนเอง (Self-Learning Loop) ความจำระยะยาว และความสามารถปฏิบัติการอิสระ",
    latencyEn: "ADAPTIVE",
    latencyTh: "ปรับตามความลึกการคิด",
    focusEn: "Autonomous AGI Horizon",
    focusTh: "เป้าหมายสูงสุดระดับ AGI",
    statusEn: "FLAGSHIP · ROADMAP",
    statusTh: "ระดับสูงสุด · แผนอนาคต",
  },
];

export function CardinalModelTiers() {
  const { locale } = useLanguage();
  const isTh = locale === "th";
  const [selectedTier, setSelectedTier] = useState<TierId>("raphael");

  const activeTier =
    CARDINAL_TIERS.find((t) => t.id === selectedTier) ?? CARDINAL_TIERS[2];

  const renderIcon = (id: TierId) => {
    switch (id) {
      case "sage":
        return <Zap className="h-4 w-4" />;
      case "great-sage":
        return <Brain className="h-4 w-4" />;
      case "raphael":
        return <Cpu className="h-4 w-4" />;
      case "ciel":
        return <Sparkles className="h-4 w-4" />;
    }
  };

  return (
    <div className="space-y-6">
      {/* Interactive Model Selector Strip */}
      <div
        className="flex flex-wrap items-center gap-2 border border-[#1F1F1F] bg-[#070709]/90 p-2 backdrop-blur-sm"
        role="tablist"
        aria-label="Cardinal Model Tiers"
      >
        <span className="px-3 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-[#71717A]">
          {isTh ? "เลือกรุ่นโมเดล" : "MODEL SELECTOR"}
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {CARDINAL_TIERS.map((tier) => {
            const isSelected = tier.id === selectedTier;
            return (
              <button
                key={tier.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedTier(tier.id)}
                className={`inline-flex items-center gap-2 px-3 py-1.5 font-mono text-[11px] tracking-[0.12em] transition-colors cursor-pointer ${
                  isSelected
                    ? "border border-white bg-white text-[#050505] font-semibold"
                    : "border border-[#27272A] bg-[#050505] text-[#A1A1AA] hover:border-white/50 hover:text-white"
                }`}
              >
                <span>{tier.name}</span>
                <span
                  className={`text-[9px] uppercase ${
                    isSelected ? "text-[#3F3F46]" : "text-[#52525B]"
                  }`}
                >
                  {tier.tierEn}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 4-Tier Model Cards Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {CARDINAL_TIERS.map((tier, idx) => {
          const isSelected = tier.id === selectedTier;
          return (
            <motion.button
              key={tier.id}
              type="button"
              onClick={() => setSelectedTier(tier.id)}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.38, delay: idx * 0.05 }}
              className={`group relative flex flex-col justify-between p-6 text-left transition-all duration-300 cursor-pointer ${
                isSelected
                  ? "border border-white/85 bg-[#0C0C0F]/95 shadow-[0_0_28px_rgba(255,255,255,0.06)]"
                  : tier.isCurrentTrack
                  ? "border border-[#52525B] bg-[#08080A]/90 hover:border-white/60"
                  : "border border-[#1F1F1F] bg-[#060608]/85 hover:border-white/40"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#71717A]">
                    {tier.rank}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 border px-2 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] ${
                      isSelected
                        ? "border-white bg-white text-[#050505] font-semibold"
                        : tier.isCurrentTrack
                        ? "border-[#52525B] bg-[#141417] text-white"
                        : "border-[#27272A] text-[#8A8A8A]"
                    }`}
                  >
                    {tier.tierEn}
                  </span>
                </div>

                <div className="mt-4 flex items-center gap-2.5 text-white">
                  <span
                    className={`flex h-7 w-7 items-center justify-center border ${
                      isSelected
                        ? "border-white bg-white text-[#050505]"
                        : "border-[#27272A] bg-[#0A0A0C] text-[#D4D4D8]"
                    }`}
                  >
                    {renderIcon(tier.id)}
                  </span>
                  <h3 className="text-xl font-medium tracking-tight text-white">
                    {tier.name}
                  </h3>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-[#A1A1AA]">
                  {isTh ? tier.summaryTh : tier.summaryEn}
                </p>
              </div>

              <div className="mt-5 border-t border-[#18181B] pt-4">
                <div className="flex flex-wrap gap-1.5">
                  {tier.variants.map((variant) => (
                    <span
                      key={variant}
                      className="border border-[#27272A] bg-[#050505] px-2 py-0.5 font-mono text-[10px] text-[#D4D4D8]"
                    >
                      {variant}
                    </span>
                  ))}
                </div>
                <div className="mt-3 font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#71717A]">
                  {isTh ? tier.statusTh : tier.statusEn}
                </div>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Selected Tier Telemetry Detail Bar */}
      <div className="grid grid-cols-1 gap-4 border border-[#1F1F1F] bg-[#070709]/90 p-5 backdrop-blur-sm md:grid-cols-12 md:items-center">
        <div className="md:col-span-6">
          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#71717A]">
            CARDINAL LINEAGE · {activeTier.name.toUpperCase()} ({activeTier.tierEn.toUpperCase()})
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#D4D4D8]">
            {isTh ? activeTier.detailTh : activeTier.detailEn}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 border-t border-[#18181B] pt-4 md:col-span-6 md:border-l md:border-t-0 md:pl-6 md:pt-0">
          <div>
            <div className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#66666D]">
              {isTh ? "โปรไฟล์ความเร็ว" : "RESPONSE PROFILE"}
            </div>
            <div className="mt-1 font-mono text-xs text-white">
              {isTh ? activeTier.latencyTh : activeTier.latencyEn}
            </div>
          </div>
          <div>
            <div className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#66666D]">
              {isTh ? "จุดเด่นหลัก" : "PRIMARY CAPABILITY"}
            </div>
            <div className="mt-1 font-mono text-xs text-white">
              {isTh ? activeTier.focusTh : activeTier.focusEn}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
