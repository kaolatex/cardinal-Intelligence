"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowDownRight, ArrowUpRight, Terminal, Layers, Cpu } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { NodeTargetProvider } from "@/context/NodeTargetContext";
import { SiteHeader } from "./SiteHeader";
import { NeuralFunnelCanvas } from "./NeuralFunnelCanvas";
import { ParticleConvergenceTunnel } from "./ParticleConvergenceTunnel";
import { NeuralArchitectureGraph } from "./NeuralArchitectureGraph";
import { CardinalModelTiers } from "./CardinalModelTiers";
import { PhaseProgressChangelog } from "./PhaseProgressChangelog";

const TELEMETRY_PILLARS = [
  { labelEn: "LATENT SPACE", labelTh: "มิติแฝง", value: "384-DIM" },
  { labelEn: "ENCODER", labelTh: "โมเดลเข้ารหัส", value: "MiniLM-L12-v2" },
  { labelEn: "CONVERGENCE GATE", labelTh: "เกณฑ์ลู่เข้า", value: "E < 0.150" },
  { labelEn: "DIALECTIC CAP", labelTh: "รอบวิภาษวิธี", value: "8 ITERATIONS" },
];

export function RaphaelDashboard() {
  const { locale } = useLanguage();
  const [isSimulating, setIsSimulating] = useState(false);
  const isTh = locale === "th";

  return (
    <NodeTargetProvider>
      <div className="relative min-h-screen bg-[#050505] text-[#F5F5F5]">
        {/* Persistent 60fps Dual-Layer Ambient Neural Mesh + DOM-Targeted Particle Funnel */}
        <NeuralFunnelCanvas />

        <SiteHeader />

        {/* Hero Section with 60fps 3D Particle Convergence Tunnel */}
        <section
          id="top"
          className="relative flex min-h-[94vh] w-full flex-col justify-between overflow-hidden border-b border-[#1F1F1F] pt-14"
        >
          <div className="absolute inset-0 z-0">
            <ParticleConvergenceTunnel intensity={isSimulating ? 1.55 : 1} />
          </div>

          <div className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-b from-[#050505]/70 via-transparent to-[#050505]" />

          <div className="relative z-20 mx-auto flex w-full max-w-7xl flex-1 flex-col justify-center px-5 py-24 sm:px-8">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-3xl"
            >
              <div className="inline-flex items-center gap-2.5 border border-[#1F1F1F] bg-[#050505]/85 px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.22em] text-[#A1A1AA] backdrop-blur-sm">
                <span>CARDINAL INTELLIGENCE</span>
                <span className="text-[#3F3F46]">·</span>
                <span className="text-white">
                  {isTh ? "แกนสถาปัตยกรรม RC-1 (RAPHAEL CORE 1)" : "RC-1 (RAPHAEL CORE 1)"}
                </span>
              </div>

              <h1 className="mt-7 text-4xl font-light tracking-[-0.03em] text-white sm:text-6xl lg:text-[4.25rem] lg:leading-[1.06]">
                {isTh ? (
                  <>
                    สถาปัตยกรรมสมอง
                    <span className="block font-normal text-[#A1A1AA]">
                      เชิงรู้คิดแบบรวมศูนย์
                    </span>
                  </>
                ) : (
                  <>
                    Convergent Latent
                    <span className="block font-normal text-[#A1A1AA]">
                      Cognitive Architecture.
                    </span>
                  </>
                )}
              </h1>

              <p className="mt-6 max-w-xl text-sm leading-relaxed text-[#A1A1AA] sm:text-base">
                {isTh ? (
                  <>
                    <strong className="font-medium text-white">
                      Cardinal Intelligence
                    </strong>{" "}
                    ขับเคลื่อนด้วยสถาปัตยกรรมแกนกลาง{" "}
                    <strong className="font-medium text-white">
                      RC-1 (Raphael Core 1)
                    </strong>{" "}
                    บน Latent Space ขนาด 384 มิติ ผสานการทำงานของ PRG-Engine, PIM-Core,
                    DSL-Solver (Proposer ↔ Arbiter), AIC-Daemon และ BROCA-BRIDGE
                  </>
                ) : (
                  <>
                    <strong className="font-medium text-white">
                      Cardinal Intelligence
                    </strong>{" "}
                    is powered by{" "}
                    <strong className="font-medium text-white">
                      RC-1 (Raphael Core 1)
                    </strong>{" "}
                    — an autonomous cognitive architecture on a 384-dimensional unit
                    hypersphere uniting Predictive Resonance Gating, Dynamic EMA Intent
                    Manifolds, Proposer–Arbiter Dialectic Synthesis, and BROCA-BRIDGE.
                  </>
                )}
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3.5">
                <a
                  href="#architecture"
                  className="inline-flex items-center gap-2.5 border border-white bg-white px-6 py-3 font-mono text-xs uppercase tracking-[0.16em] text-[#050505] transition-colors hover:bg-[#E4E4E7]"
                >
                  <span>{isTh ? "สำรวจแผนผัง RC-1" : "Inspect RC-1 Graph"}</span>
                  <ArrowDownRight className="h-4 w-4" />
                </a>

                <Link
                  href="/cortex"
                  className="inline-flex items-center gap-2.5 border border-[#27272A] bg-[#050505]/85 px-6 py-3 font-mono text-xs uppercase tracking-[0.16em] text-[#D4D4D8] backdrop-blur-sm transition-colors hover:border-white/70 hover:text-white"
                >
                  <span>{isTh ? "เปิดกระดาน /cortex" : "Open /cortex Board"}</span>
                  <ArrowUpRight className="h-4 w-4" />
                </Link>
              </div>
            </motion.div>
          </div>

          <div className="relative z-20 border-t border-[#1F1F1F] bg-[#050505]/85 backdrop-blur-md">
            <div className="mx-auto grid max-w-7xl grid-cols-2 divide-x divide-y divide-[#1F1F1F] sm:grid-cols-4 sm:divide-y-0">
              {TELEMETRY_PILLARS.map((item) => (
                <div key={item.labelEn} className="px-5 py-4 sm:px-8">
                  <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#66666D]">
                    {isTh ? item.labelTh : item.labelEn}
                  </div>
                  <div className="mt-1 font-mono text-xs text-white sm:text-sm">
                    {item.value}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Main Content Sections */}
        <main className="relative z-20 mx-auto max-w-7xl px-5 sm:px-8">
          <section id="architecture" className="scroll-mt-20 py-20 sm:py-28">
            <div className="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#71717A]">
                  01 / {isTh ? "โครงข่ายสมองแบบเรียลไทม์" : "LIVE TOPOLOGY"}
                </div>
                <h2 className="mt-2.5 text-2xl font-light tracking-tight text-white sm:text-4xl">
                  {isTh ? "แผนผังสถาปัตยกรรมสมอง RC-1" : "Neural Architecture Pipeline"}
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-[#8A8A8A]">
                {isTh
                  ? "ชี้เมาส์หรือคลิกที่โหนดใดก็ได้เพื่อเบนกรวยอนุภาคแสงเข้าหาโหนดนั้น หรือกด Simulate Cognitive Cycle เพื่อดูคลื่นพลังงานวิ่งไล่ทีละโหนด"
                  : "Hover or click any module to shift the Particle Funnel gravity onto it, or launch a Cognitive Cycle to watch the energy beam traverse every node."}
              </p>
            </div>

            <NeuralArchitectureGraph onSimulatingChange={setIsSimulating} />
          </section>

          <section
            id="models"
            className="scroll-mt-20 border-t border-[#1F1F1F] py-20 sm:py-28"
          >
            <div className="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#71717A]">
                  02 / {isTh ? "ลำดับรุ่นโมเดลภายใต้ CARDINAL" : "CARDINAL MODEL LINEAGE"}
                </div>
                <h2 className="mt-2.5 text-2xl font-light tracking-tight text-white sm:text-4xl">
                  {isTh ? "รุ่นโมเดล 4 ระดับของ Cardinal" : "Cardinal Model Tiers"}
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-[#8A8A8A]">
                {isTh
                  ? "แบ่งระดับความสามารถเป็น 4 ขั้นภายใต้ระบบ Cardinal — ตั้งแต่รุ่นเบาเน้นความเร็วอย่าง Sage ไปจนถึงระดับสูงสุดอย่าง Ciel ที่มุ่งสู่ AGI"
                  : "Four progressive intelligence tiers under Cardinal — scaling from ultra-light conversational speed in Sage to the AGI-oriented Ciel flagship."}
              </p>
            </div>

            <CardinalModelTiers />
          </section>

          <section
            id="roadmap"
            className="scroll-mt-20 border-t border-[#1F1F1F] py-20 sm:py-28"
          >
            <div className="mb-10 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#71717A]">
                  03 / {isTh ? "เส้นทางการพัฒนา" : "DEVELOPMENT TRAJECTORY"}
                </div>
                <h2 className="mt-2.5 text-2xl font-light tracking-tight text-white sm:text-4xl">
                  {isTh ? "ความคืบหน้าแต่ละเฟสและ Changelog" : "Phase Progress & Changelog"}
                </h2>
              </div>
              <p className="max-w-md text-sm leading-relaxed text-[#8A8A8A]">
                {isTh
                  ? "การ์ดแต่ละ Phase เชื่อมพิกัด DOM จริงกับระบบ Particle Funnel — ชี้หรือคลิกเพื่อดึงกระแสอนุภาคและวงแหวน Pulse Ring"
                  : "Each Phase card is DOM-linked to the Particle Funnel — hover or click any phase to attract the stream and emit a monochrome Pulse Ring."}
              </p>
            </div>

            <PhaseProgressChangelog />
          </section>

          <section
            id="specs"
            className="scroll-mt-20 border-t border-[#1F1F1F] py-20 sm:py-28"
          >
            <div className="mb-10">
              <div className="font-mono text-[11px] uppercase tracking-[0.22em] text-[#71717A]">
                04 / {isTh ? "สมการแกนกลาง" : "MATHEMATICAL KERNEL"}
              </div>
              <h2 className="mt-2.5 text-2xl font-light tracking-tight text-white sm:text-4xl">
                {isTh ? "สมการหลักและเงื่อนไขการลู่เข้า" : "Core Equations & Runtime Invariants"}
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-px border border-[#1F1F1F] bg-[#1F1F1F] md:grid-cols-2">
              <div className="bg-[#070707]/85 p-6 backdrop-blur-sm sm:p-8">
                <div className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.18em] text-[#8A8A8A]">
                  <Layers className="h-4 w-4 text-white" />
                  <span>PIM-CORE · DYNAMIC EMA MANIFOLD LOCK</span>
                </div>
                <div className="mt-5 overflow-x-auto border border-[#1F1F1F] bg-[#050505] p-4 font-mono text-xs leading-relaxed text-[#E4E4E7]">
                  <div>M_t = Normalize((1 - α_t) · M_(t-1) + α_t · x_t)</div>
                  <div className="mt-2 text-[#A1A1AA]">
                    α_t = α_min + (α_base - α_min) · (1 - s_t)^γ
                  </div>
                </div>
                <p className="mt-4 text-xs leading-relaxed text-[#8A8A8A]">
                  {isTh
                    ? "เมื่อค่า surprise_entropy (s_t) สูงจากข้อความนอกเรื่อง ค่า α_t จะลดลงเข้าใกล้ 0.01 เพื่อล็อกเจตนาหลักบน 384-d Unit Hypersphere ไม่ให้ถูกทำลาย"
                    : "When surprise_entropy (s_t) spikes due to off-topic drift, α_t collapses toward 0.01, preserving the primary intent vector on the 384-d unit hypersphere."}
                </p>
              </div>

              <div className="bg-[#070707]/85 p-6 backdrop-blur-sm sm:p-8">
                <div className="flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.18em] text-[#8A8A8A]">
                  <Cpu className="h-4 w-4 text-white" />
                  <span>DSL-SOLVER · PROPOSER ↔ ARBITER CONVERGENCE</span>
                </div>
                <div className="mt-5 overflow-x-auto border border-[#1F1F1F] bg-[#050505] p-4 font-mono text-xs leading-relaxed text-[#E4E4E7]">
                  <div>candidate_k = Proposer(x_t, M_t, thought_(k-1), critique_(k-1))</div>
                  <div className="mt-2 text-[#A1A1AA]">
                    (E_k, critique_k) = Arbiter(candidate_k, x_t, M_t) · Halt if E_k &lt; 0.15
                  </div>
                </div>
                <p className="mt-4 text-xs leading-relaxed text-[#8A8A8A]">
                  {isTh
                    ? "กลั่นกรองความคิดสูงสุด 8 รอบใน Latent Space ก่อนส่งต่อ final_thought_vec ให้ AIC-Daemon สร้าง expectation_vector รอรับรอบถัดไป"
                    : "Up to 8 iterative synthesis passes refine latent thought representations before handing final_thought_vec to AIC-Daemon for autonomous next-turn prediction."}
                </p>
              </div>
            </div>
          </section>
        </main>

        <footer className="relative z-20 border-t border-[#1F1F1F] bg-[#050505]/90">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-5 py-8 font-mono text-[11px] text-[#66666D] sm:flex-row sm:items-center sm:px-8">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <Terminal className="h-3.5 w-3.5 text-[#A1A1AA]" />
              <span className="text-[#D4D4D8]">
                CARDINAL INTELLIGENCE · RC-1 (RAPHAEL CORE 1)
              </span>
              <span className="text-[#27272A]">·</span>
              <span className="text-[#8A8A8A]">kaolatex with raphael 2026</span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[#71717A]">
              <a
                href="https://github.com/kaolatex/cardinal-intelligence"
                target="_blank"
                rel="noopener noreferrer"
                className="transition-colors hover:text-white"
              >
                GitHub
              </a>
              <span className="text-[#27272A]">·</span>
              <a href="#top" className="transition-colors hover:text-[#D4D4D8]">
                {isTh ? "ข้อกำหนดการใช้งาน" : "Terms of Service"}
              </a>
              <span className="text-[#27272A]">·</span>
              <a href="#top" className="transition-colors hover:text-[#D4D4D8]">
                {isTh ? "ความเป็นส่วนตัว" : "Privacy"}
              </a>
              <span className="text-[#27272A]">·</span>
              <Link
                href="/workspace"
                className="text-[#8A8A8A] transition-colors hover:text-white"
              >
                {isTh ? "ห้องทำงานของ kaolatex" : "kaolatex's Workspace"}
              </Link>
            </div>
          </div>
        </footer>
      </div>
    </NodeTargetProvider>
  );
}
