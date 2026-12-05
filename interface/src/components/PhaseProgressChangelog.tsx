"use client";

import React from "react";
import { motion } from "framer-motion";
import { Check, CircleDot, Clock, ArrowUpRight } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { TargetNodeId, useNodeTargets } from "@/context/NodeTargetContext";

type PhaseBadgeStatus = "COMPLETED" | "IN PROGRESS" | "PLANNED";

interface PhaseItem {
  targetId: TargetNodeId;
  phase: string;
  titleEn: string;
  titleTh: string;
  status: PhaseBadgeStatus;
  progress: number;
  summaryEn: string;
  summaryTh: string;
  milestones: Array<{ labelEn: string; labelTh: string; done: boolean }>;
}

const PHASES: PhaseItem[] = [
  {
    targetId: "phase-1",
    phase: "PHASE 01",
    titleEn: "RC-1 Core: PRG, PIM, AIC",
    titleTh: "RC-1 Core: PRG, PIM, AIC",
    status: "COMPLETED",
    progress: 100,
    summaryEn:
      "Established the 384-D multilingual latent pipeline uniting PRG-Engine resonance gating, PIM-Core Dynamic EMA goal locking, and AIC-Daemon expectation synthesis.",
    summaryTh:
      "วางรากฐานสถาปัตยกรรม RC-1 (Raphael Core 1) ครบวงจร: PRG-Engine ตรวจจับความสอดคล้อง, PIM-Core ล็อกเป้าหมายหลักด้วย Dynamic EMA และ AIC-Daemon คาดการณ์ล่วงหน้า",
    milestones: [
      {
        labelEn: "PRG-Engine: 384-D Cosine Resonance & Surprise Entropy",
        labelTh: "PRG-Engine: วัดค่าความสอดคล้องและ Surprise Entropy 384-D",
        done: true,
      },
      {
        labelEn: "PIM-Core: Dynamic EMA Intent Lock on Unit Hypersphere",
        labelTh: "PIM-Core: ล็อกเจตนาหลักบนทรงกลมหนึ่งหน่วยด้วย Dynamic EMA",
        done: true,
      },
      {
        labelEn: "AIC-Daemon: Autonomous Post-Cycle Expectation Vector",
        labelTh: "AIC-Daemon: สังเคราะห์เวกเตอร์คาดการณ์ล่วงหน้าอัตโนมัติ",
        done: true,
      },
    ],
  },
  {
    targetId: "phase-2",
    phase: "PHASE 02",
    titleEn: "DSL-Solver: Proposer ↔ Arbiter",
    titleTh: "DSL-Solver: Proposer ↔ Arbiter",
    status: "COMPLETED",
    progress: 100,
    summaryEn:
      "Completed the Proposer ↔ Arbiter Dialectic Synthesis Loop (DSL-Solver), trained bilingual checkpoint dsl_phase2.pt, and shipped the 4,200+ tract 3D WebGL Neural Connectome on /cortex.",
    summaryTh:
      "พัฒนาโมดูลคิดวิเคราะห์ DSL-Solver (Proposer ↔ Arbiter) พร้อมเทรนเช็กพอยต์ dsl_phase2.pt และกระดานโครงข่ายประสาท 3D WebGL บนหน้า /cortex เสร็จสมบูรณ์",
    milestones: [
      {
        labelEn: "DSL-Solver: Proposer ↔ Arbiter Loop (E < 0.15 Gate)",
        labelTh: "DSL-Solver: คู่โครงข่าย Proposer ↔ Arbiter (หยุดเมื่อ E < 0.15)",
        done: true,
      },
      {
        labelEn: "Trained Checkpoint rc1/weights/dsl_phase2.pt (TH/EN)",
        labelTh: "เทรนโมเดล dsl_phase2.pt ด้วยชุดข้อมูลสองภาษา ไทย/อังกฤษ",
        done: true,
      },
      {
        labelEn: "3D WebGL HDR Plasma Connectome & Raphael Core Console",
        labelTh: "กระดาน 3D WebGL HDR Plasma และหน้าต่างจิตสำนึก Raphael Core",
        done: true,
      },
    ],
  },
  {
    targetId: "phase-3",
    phase: "PHASE 03",
    titleEn: "BROCA-BRIDGE 7B & Interface",
    titleTh: "BROCA-BRIDGE 7B และ Interface",
    status: "IN PROGRESS",
    progress: 55,
    summaryEn:
      "Connecting the BROCA-BRIDGE 7B GGUF language cortex (via Ollama + FastAPI SSE streaming) with the Cardinal Intelligence web interface, /cortex telemetry, and /workspace dataset feeder.",
    summaryTh:
      "กำลังเชื่อมต่อสมองส่วนภาษา BROCA-BRIDGE 7B (ผ่าน Ollama + FastAPI SSE Streaming) เข้ากับหน้าเว็บ Cardinal Intelligence, กระดาน /cortex และระบบป้อน Dataset /workspace",
    milestones: [
      {
        labelEn: "FastAPI Server + Ollama BROCA-BRIDGE 7B SSE Streaming",
        labelTh: "FastAPI Server เชื่อมต่อ Ollama BROCA-BRIDGE 7B แบบ SSE Streaming",
        done: true,
      },
      {
        labelEn: "Cardinal Intelligence Web Interface & Dataset Feeder (/workspace)",
        labelTh: "หน้าเว็บ Cardinal Intelligence และระบบป้อนข้อมูล /workspace",
        done: true,
      },
      {
        labelEn: "Full Live BROCA-BRIDGE 7B Dialogue & Real-Time Cortex Sync",
        labelTh: "เชื่อมต่อบทสนทนาสด BROCA-BRIDGE 7B กับหน้า 3D /cortex แบบเรียลไทม์",
        done: false,
      },
    ],
  },
  {
    targetId: "phase-4",
    phase: "PHASE 04",
    titleEn: "SLLM Pipeline",
    titleTh: "SLLM Pipeline (สายการผลิตโมเดลขนาดเล็ก)",
    status: "PLANNED",
    progress: 0,
    summaryEn:
      "Building an end-to-end Small Language Model (SLLM) curation, distillation, and fine-tuning pipeline powering lightweight Cardinal tiers such as Sage (Ultra-Light) and Great Sage.",
    summaryTh:
      "วางระบบ SLLM Pipeline ครบวงจรสำหรับคัดกรองข้อมูล กลั่นโมเดล (Distillation) และ Fine-tune เพื่อขับเคลื่อนรุ่นเบาอย่าง Sage (Ultra-Light) และ Great Sage",
    milestones: [
      {
        labelEn: "Automated Dataset Verification & Curation Pipeline from /workspace",
        labelTh: "ระบบคัดกรองและตรวจสอบคุณภาพ Dataset อัตโนมัติจาก /workspace",
        done: false,
      },
      {
        labelEn: "LoRA / QLoRA Distillation for Sage 1.0 & Sage 3.8 Ultra-Light",
        labelTh: "เทรนและกลั่นโมเดลขนาดเบาสำหรับ Sage 1.0 และ Sage 3.8 (Ultra-Light)",
        done: false,
      },
      {
        labelEn: "Quantized GGUF Packaging & Automated Benchmark Evaluation",
        labelTh: "แปลงไฟล์ GGUF แบบ Quantized และรันชุดทดสอบมาตรฐานอัตโนมัติ",
        done: false,
      },
    ],
  },
  {
    targetId: "phase-5",
    phase: "PHASE 05",
    titleEn: "Autonomous Self-Learning Loop",
    titleTh: "Autonomous Self-Learning Loop",
    status: "PLANNED",
    progress: 0,
    summaryEn:
      "Closing the cognitive loop with autonomous self-evaluation, episodic memory consolidation, and continuous self-improvement toward the Ciel (Flagship) AGI horizon.",
    summaryTh:
      "ปิดวงจรการเรียนรู้ด้วยตนเองอย่างอิสระ: ประเมินผลลัพธ์ด้วยตนเอง จัดเรียงความจำระยะยาว และพัฒนาความสามารถต่อเนื่องมุ่งสู่ระดับสูงสุด Ciel (Flagship / AGI)",
    milestones: [
      {
        labelEn: "Self-Critique & Closed-Loop Experience Replay Memory",
        labelTh: "ระบบประเมินคำตอบด้วยตนเองและทบทวนประสบการณ์อัตโนมัติ",
        done: false,
      },
      {
        labelEn: "Continuous Preference & Reasoning Alignment Without Manual Re-seeding",
        labelTh: "ปรับจูนตรรกะและบุคลิกต่อเนื่องจากปฏิสัมพันธ์จริงแบบอัตโนมัติ",
        done: false,
      },
      {
        labelEn: "Ciel Flagship Architecture: Autonomous Goal Planning & Agency",
        labelTh: "สถาปัตยกรรมระดับสูงสุด Ciel: วางแผนเป้าหมายและปฏิบัติการอิสระ",
        done: false,
      },
    ],
  },
];

interface ChangelogEntry {
  version: string;
  phase: string;
  tag: string;
  titleEn: string;
  titleTh: string;
  detailsEn: string;
  detailsTh: string;
}

const CHANGELOG: ChangelogEntry[] = [
  {
    version: "v0.4.0",
    phase: "PHASE 03",
    tag: "CARDINAL · BROCA",
    titleEn: "Cardinal Intelligence Rebrand, 4-Tier Model Lineage & BROCA-BRIDGE 7B Server",
    titleTh: "อัปเกรดแบรนด์ Cardinal Intelligence, รุ่นโมเดล 4 ระดับ และเซิร์ฟเวอร์ BROCA-BRIDGE 7B",
    detailsEn:
      "Unified platform branding under Cardinal Intelligence powered by RC-1 (Raphael Core 1), introduced Sage → Great Sage → Raphael → Ciel tiers, and connected FastAPI SSE streaming to Ollama BROCA-BRIDGE 7B.",
    detailsTh:
      "ปรับชื่อแพลตฟอร์มเป็น Cardinal Intelligence บนแกน RC-1 (Raphael Core 1), เพิ่มลำดับรุ่น Sage → Great Sage → Raphael → Ciel และเชื่อมต่อ FastAPI SSE กับ Ollama BROCA-BRIDGE 7B",
  },
  {
    version: "v0.3.0",
    phase: "PHASE 02",
    tag: "MASTER BLUEPRINT",
    titleEn: "4,200+ Volumetric 3D Tracts, L6–L8 Blueprint Cortices & Raphael Core Console",
    titleTh: "อัปสเกล 4,200+ เส้นใย 3 มิติ, คลัสเตอร์อนาคต L6–L8 และหน้าต่างจิตสำนึก Raphael Core",
    detailsEn:
      "Expanded /cortex to 3-tier volumetric tract density, added dormant holographic cortices (ALS/ToM/BROCA, SAS-Engine, Action Cortex), interactive Core Mind Console, and 5-Phase Roadmap.",
    detailsTh:
      "ขยายความหนาแน่นเส้นใย 3 ระดับบน /cortex เพิ่มคลัสเตอร์โฮโลแกรม L6–L8 (พร้อม BROCA-BRIDGE), ระบบคลิกแกนกลางดูความคิดสด และแผนแม่บท 5 เฟส",
  },
  {
    version: "v0.2.8",
    phase: "PHASE 02",
    tag: "WEBGL HDR",
    titleEn: "Three.js 3D Curved Funnel & Custom GLSL HDR Plasma Ribbons",
    titleTh: "เอนจิน Three.js ทรงกรวยโค้ง 3 มิติและลำแสงพลาสมา HDR GLSL",
    detailsEn:
      "Engineered custom camera-billboarded GLSL plasma ribbons (toneMapped: false) with UnrealBloomPass, trailing micro-sparks, and 3D impact shockwaves.",
    detailsTh:
      "สร้าง Shader ลำแสงพลาสมาหางยาวระดับ HDR พุ่งตามเส้นโค้ง 3 มิติ พร้อมสะเก็ดไฟและวงแหวนคลื่นกระแทก 3 มิติเมื่อชนโหนด",
  },
  {
    version: "v0.2.2",
    phase: "PHASE 02",
    tag: "WEIGHTS",
    titleEn: "DSL-Solver Phase 2 Checkpoint (dsl_phase2.pt)",
    titleTh: "เช็กพอยต์โมเดล DSL-Solver Phase 2 (dsl_phase2.pt)",
    detailsEn:
      "Completed bilingual Thai-English triplet training in rc1/train_dsl.py; achieved stable convergence under logic_energy < 0.15.",
    detailsTh:
      "เทรนชุดข้อมูล Triplets ไทย-อังกฤษใน rc1/train_dsl.py สำเร็จ ลู่เข้าเสถียรที่ logic_energy < 0.15",
  },
  {
    version: "v0.1.0",
    phase: "PHASE 01",
    tag: "CORE",
    titleEn: "Initial RC-1 Cognitive Pipeline (PRG → PIM → AIC)",
    titleTh: "วางระบบ Cognitive Pipeline รุ่นแรกของ RC-1 (PRG → PIM → AIC)",
    detailsEn:
      "Shipped interactive CLI (rc1/main.py) with Dynamic EMA intent retention and autonomous post-response expectation vector generation.",
    detailsTh:
      "เปิดตัว Terminal CLI (rc1/main.py) พร้อมระบบรักษาเจตนาแบบ Dynamic EMA และการสร้าง expectation_vector อัตโนมัติ",
  },
];

export function PhaseProgressChangelog() {
  const { locale } = useLanguage();
  const {
    registerTarget,
    hoveredTarget,
    setHoveredTarget,
    selectedTarget,
    setSelectedTarget,
  } = useNodeTargets();

  const isTh = locale === "th";

  const renderStatusIcon = (status: PhaseBadgeStatus) => {
    switch (status) {
      case "COMPLETED":
        return <Check className="h-3 w-3" />;
      case "IN PROGRESS":
        return <CircleDot className="h-3 w-3" />;
      case "PLANNED":
        return <Clock className="h-3 w-3" />;
    }
  };

  return (
    <div className="relative z-20 space-y-12">
      {/* 5-Phase Master Blueprint Grid:
          Solid bright borders for COMPLETED / IN PROGRESS vs Thin/Dashed blueprint borders for PLANNED */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-6">
        {PHASES.map((item, idx) => {
          const isDone = item.status === "COMPLETED";
          const isActive = item.status === "IN PROGRESS";
          const isOnlineOrActive = isDone || isActive;
          const isFocused =
            hoveredTarget === item.targetId || selectedTarget === item.targetId;

          // Top row: Phase 01, 02, 03 (2 cols each = 6 cols) — Completed & In Progress;
          // Bottom row: Phase 04 & Phase 05 (3 cols each = 6 cols) — Planned roadmap
          const colSpanClass = idx < 3 ? "lg:col-span-2" : "lg:col-span-3";

          const borderStyleClass = isActive
            ? "border border-white/75 bg-[#09090B]/92 shadow-[0_0_30px_rgba(255,255,255,0.06)]"
            : isDone
            ? "border border-[#52525B] bg-[#070709]/90"
            : "border border-dashed border-[#2A2A30] bg-[#050507]/75";

          return (
            <motion.article
              key={item.phase}
              ref={(el) => registerTarget(item.targetId, "phase", el)}
              onMouseEnter={() => setHoveredTarget(item.targetId)}
              onMouseLeave={() => setHoveredTarget(null)}
              onClick={() =>
                setSelectedTarget(
                  selectedTarget === item.targetId ? null : item.targetId
                )
              }
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ duration: 0.42, delay: idx * 0.06 }}
              className={`${colSpanClass} ${borderStyleClass} relative flex cursor-pointer flex-col justify-between p-6 transition-all duration-300 ${
                isFocused ? "ring-1 ring-inset ring-white/80 bg-[#0D0D10]/95" : "hover:border-white/50"
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-3">
                  <span
                    className={`font-mono text-[11px] uppercase tracking-[0.2em] ${
                      isOnlineOrActive ? "text-[#D4D4D8]" : "text-[#71717A]"
                    }`}
                  >
                    {item.phase}
                  </span>

                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.16em] ${
                      isActive
                        ? "border border-white bg-white text-[#050505] font-semibold"
                        : isDone
                        ? "border border-[#52525B] bg-[#141417] text-white"
                        : "border border-dashed border-[#3F3F46] bg-transparent text-[#8A8A8A]"
                    }`}
                  >
                    {renderStatusIcon(item.status)}
                    {item.status}
                  </span>
                </div>

                <h3
                  className={`mt-4 text-lg font-medium tracking-tight ${
                    isOnlineOrActive ? "text-white" : "text-[#D4D4D8]"
                  }`}
                >
                  {isTh ? item.titleTh : item.titleEn}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#8A8A8A]">
                  {isTh ? item.summaryTh : item.summaryEn}
                </p>

                <div className="mt-6">
                  <div className="flex items-center justify-between font-mono text-[11px] text-[#71717A]">
                    <span>{isTh ? "ความคืบหน้า" : "COMPLETION"}</span>
                    <span className="text-[#E4E4E7] tabular-nums">{item.progress}%</span>
                  </div>
                  <div className="mt-2 h-[2px] w-full bg-[#18181B]">
                    <div
                      className={`h-full transition-all duration-700 ${
                        isActive || isFocused
                          ? "bg-white"
                          : isDone
                          ? "bg-[#A1A1AA]"
                          : "bg-[#52525B]"
                      }`}
                      style={{ width: `${item.progress}%` }}
                    />
                  </div>
                </div>
              </div>

              <ul className="mt-6 space-y-2.5 border-t border-[#18181B] pt-5">
                {item.milestones.map((m) => (
                  <li
                    key={m.labelEn}
                    className="flex items-start gap-2.5 font-mono text-[11px] leading-relaxed"
                  >
                    <span
                      className={`mt-1.5 inline-block h-1.5 w-1.5 shrink-0 ${
                        m.done
                          ? "bg-white"
                          : "border border-dashed border-[#52525B] bg-transparent"
                      }`}
                    />
                    <span className={m.done ? "text-[#D4D4D8]" : "text-[#71717A]"}>
                      {isTh ? m.labelTh : m.labelEn}
                    </span>
                  </li>
                ))}
              </ul>
            </motion.article>
          );
        })}
      </div>

      {/* Minimalist Architecture Changelog */}
      <div className="border border-[#1F1F1F] bg-[#070707]/85 backdrop-blur-sm">
        <div className="flex items-center justify-between border-b border-[#1F1F1F] px-6 py-4">
          <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#8A8A8A]">
            {isTh ? "ประวัติการอัปเดตระบบ · RC-1 REVISIONS" : "SYSTEM CHANGELOG · RC-1 REVISIONS"}
          </div>
          <span className="font-mono text-[11px] text-[#52525B]">5-PHASE MASTER PLAN</span>
        </div>

        <div className="divide-y divide-[#18181B]">
          {CHANGELOG.map((entry, idx) => (
            <motion.div
              key={entry.version}
              initial={{ opacity: 0, y: 8 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-40px" }}
              transition={{ duration: 0.35, delay: idx * 0.05 }}
              className="group grid grid-cols-1 gap-3 px-6 py-5 transition-colors hover:bg-[#0B0B0B] md:grid-cols-12 md:items-baseline"
            >
              <div className="flex items-center gap-3 md:col-span-3">
                <span className="font-mono text-xs font-medium text-white tabular-nums">
                  {entry.version}
                </span>
                <span className="border border-[#222226] px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#8A8A8A]">
                  {entry.tag}
                </span>
              </div>

              <div className="md:col-span-7">
                <div className="text-sm font-medium text-[#F4F4F5] group-hover:text-white">
                  {isTh ? entry.titleTh : entry.titleEn}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#71717A]">
                  {isTh ? entry.detailsTh : entry.detailsEn}
                </p>
              </div>

              <div className="flex items-center justify-between md:col-span-2 md:justify-end">
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#52525B]">
                  {entry.phase}
                </span>
                <ArrowUpRight className="ml-2 hidden h-3.5 w-3.5 text-[#3F3F46] transition-colors group-hover:text-white md:inline-block" />
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
