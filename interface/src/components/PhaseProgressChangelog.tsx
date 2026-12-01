"use client";

import React from "react";
import { motion } from "framer-motion";
import { Check, CircleDot, Compass, Sparkles, Clock, ArrowUpRight } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { TargetNodeId, useNodeTargets } from "@/context/NodeTargetContext";

type PhaseBadgeStatus = "COMPLETED" | "ACTIVE" | "NEXT" | "PLANNED" | "VISION";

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
    titleEn: "Core Perception & Memory",
    titleTh: "ระบบรับรู้และแกนความจำหลัก",
    status: "COMPLETED",
    progress: 100,
    summaryEn:
      "Established the 384-D multilingual latent pipeline uniting PRG-Engine resonance gating, PIM-Core Dynamic EMA goal locking, and AIC-Daemon expectation synthesis.",
    summaryTh:
      "วางรากฐานสมอง 384 มิติครบวงจร: PRG-Engine ตรวจจับความสอดคล้อง, PIM-Core ล็อกเป้าหมายหลักด้วย Dynamic EMA และ AIC-Daemon คาดการณ์ล่วงหน้า",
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
    titleEn: "Dialectic Mind & 3D Cortex",
    titleTh: "จิตวิภาษวิธีและกระดานสมอง 3 มิติ",
    status: "COMPLETED",
    progress: 100,
    summaryEn:
      "Completed RC-1 with the Proposer ↔ Arbiter Dialectic Synthesis Loop (DSL-Solver), trained bilingual weights, and a 4,200+ tract Cinematic 3D WebGL Connectome on /cortex.",
    summaryTh:
      "พัฒนาโมดูลคิดวิเคราะห์ DSL-Solver (Proposer ↔ Arbiter), เทรนน้ำหนักสองภาษา และกระดานโครงข่ายประสาท 3D WebGL กว่า 4,200+ เส้นใยบนหน้า /cortex เสร็จสมบูรณ์",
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
    titleEn: "Live Nerve Link & Verbal Humanity",
    titleTh: "สายประสาทสดและสมองส่วนภาษา/อารมณ์",
    status: "ACTIVE",
    progress: 55,
    summaryEn:
      "Actively linking the Python FastAPI Live Nerve server and modular ToM → DSL → BROCA pipeline with the draggable RAPHAEL // LINK chat, 3D /cortex pulses, and /workspace dataset feeder.",
    summaryTh:
      "กำลังพัฒนาสายประสาทสดเชื่อม FastAPI Server และท่อประมวลผล ToM → DSL → BROCA เข้ากับหน้าต่างแชท RAPHAEL // LINK แบบลากได้ คลื่นสมอง 3D /cortex และระบบป้อนข้อมูล /workspace",
    milestones: [
      {
        labelEn:
          "FastAPI Live Nerve Server (rc1/server.py) & Modular Pipeline (ToM-Sensor → DSL-Solver → BROCA-BRIDGE)",
        labelTh:
          "FastAPI Live Nerve Server (rc1/server.py) และ Modular Pipeline (ToM-Sensor → DSL-Solver → BROCA-BRIDGE)",
        done: true,
      },
      {
        labelEn:
          "Draggable RAPHAEL // LINK Chat Interface Linked to 3D /cortex Pulses",
        labelTh:
          "หน้าต่างแชท RAPHAEL // LINK แบบลากได้ เชื่อมต่อคลื่นสมอง 3D /cortex",
        done: true,
      },
      {
        labelEn: "/workspace Dataset Feeder & .jsonl Loader Ready (4 Modules)",
        labelTh: "ระบบ /workspace Dataset Feeder และ .jsonl Loader พร้อมใช้งาน",
        done: true,
      },
      {
        labelEn:
          "Full Neural Fine-Tuning for ALS-Core, ToM-Sensor & BROCA-BRIDGE",
        labelTh:
          "เทรนน้ำหนักโมเดลเชิงลึกสำหรับ ALS-Core, ToM-Sensor และ BROCA-BRIDGE",
        done: false,
      },
    ],
  },
  {
    targetId: "phase-4",
    phase: "PHASE 04",
    titleEn: "Subconscious & Dreaming",
    titleTh: "จิตใต้สำนึกและโหมดหลับฝันจัดความจำ",
    status: "PLANNED",
    progress: 0,
    summaryEn:
      "Introducing SAS-Engine idle dreaming cycles and Ebbinghaus-Decay memory pruning to consolidate long-term experiences and spark novel latent associations.",
    summaryTh:
      "พัฒนาระบบ SAS-Engine จำลองการหลับฝันยามว่าง (Idle) ร่วมกับ Ebbinghaus-Decay เพื่อจัดระเบียบความจำระยะยาวและสุ่มเชื่อมโยงแนวคิดใหม่",
    milestones: [
      {
        labelEn: "SAS-Engine: Autonomous Idle Dreaming & Replay Consolidation",
        labelTh: "SAS-Engine: โหมดหลับฝันจัดเรียงความจำและสังเคราะห์ไอเดียยามว่าง",
        done: false,
      },
      {
        labelEn: "Ebbinghaus-Decay: Biological Forgetting & Salience Retention",
        labelTh: "Ebbinghaus-Decay: คัดกรองความจำตามความสำคัญและลดทอนสิ่งไม่จำเป็น",
        done: false,
      },
      {
        labelEn: "Persistent Episodic Vector Vault Across Sessions",
        labelTh: "คลังความจำเหตุการณ์ต่อเนื่องข้ามเซสชันการสนทนา",
        done: false,
      },
    ],
  },
  {
    targetId: "phase-5",
    phase: "PHASE 05",
    titleEn: "Autonomous Agency & Voice",
    titleTh: "เอเจนต์ปฏิบัติการอิสระและเสียงตามอารมณ์",
    status: "VISION",
    progress: 0,
    summaryEn:
      "Empowering Raphael with an Action Cortex capable of real-world tool execution, autonomous research, and affect-modulated low-latency voice interaction.",
    summaryTh:
      "ยกระดับสู่ Action Cortex ที่สั่งรันงานจริง ค้นคว้าข้อมูลอัตโนมัติ พร้อมระบบเสียงพูดโต้ตอบที่แปรผันโทนเสียงตามสภาวะอารมณ์",
    milestones: [
      {
        labelEn: "Action Cortex: Sandboxed Code, Search & Tool Execution",
        labelTh: "Action Cortex: ระบบสั่งรันเครื่องมือและค้นหาข้อมูลจริงอย่างปลอดภัย",
        done: false,
      },
      {
        labelEn: "Affective Neural Voice Synthesis Synced with ALS-Core",
        labelTh: "ระบบสังเคราะห์เสียงพูดโต้ตอบตามสภาวะอารมณ์จาก ALS-Core",
        done: false,
      },
      {
        labelEn: "Closed-Loop Self-Directed Goal Planning & Verification",
        labelTh: "การวางแผนและตรวจสอบผลลัพธ์ด้วยตนเองแบบครบวงจร",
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
    version: "v0.3.2",
    phase: "PHASE 03",
    tag: "LIVE NERVE",
    titleEn: "FastAPI Live Nerve Server, Modular Phase 3 Pipeline & Draggable RAPHAEL // LINK",
    titleTh: "เปิดใช้งาน FastAPI Live Nerve Server, ท่อประมวลผล Phase 3 และแชท RAPHAEL // LINK แบบลากได้",
    detailsEn:
      "Launched rc1/server.py (/health & /chat), rc1/phase3_pipeline.py (ToM-Sensor → DSL-Solver → BROCA-BRIDGE), rc1/dataset_loader.py (.jsonl), /workspace feeder, and draggable 3D-pulse-linked chat.",
    detailsTh:
      "เปิดตัว rc1/server.py (/health และ /chat), rc1/phase3_pipeline.py (ToM-Sensor → DSL-Solver → BROCA-BRIDGE), rc1/dataset_loader.py (.jsonl), ระบบ /workspace และหน้าต่างแชทลากได้เชื่อมคลื่น 3D",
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
      case "ACTIVE":
        return <CircleDot className="h-3 w-3" />;
      case "NEXT":
        return <Sparkles className="h-3 w-3" />;
      case "PLANNED":
        return <Clock className="h-3 w-3" />;
      case "VISION":
        return <Compass className="h-3 w-3" />;
    }
  };

  const renderStatusLabel = (status: PhaseBadgeStatus) => {
    switch (status) {
      case "COMPLETED":
        return isTh ? "เสร็จสมบูรณ์ · COMPLETED" : "COMPLETED";
      case "ACTIVE":
        return isTh ? "กำลังดำเนินการ · ACTIVE" : "ACTIVE / IN PROGRESS";
      case "NEXT":
        return isTh ? "ถัดไป · NEXT" : "NEXT";
      case "PLANNED":
        return isTh ? "วางแผน · PLANNED" : "PLANNED";
      case "VISION":
        return isTh ? "วิสัยทัศน์ · VISION" : "VISION";
    }
  };

  return (
    <div className="relative z-20 space-y-12">
      {/* 5-Phase Master Blueprint Grid:
          Solid bright borders for COMPLETED / ACTIVE vs Thin/Dashed blueprint borders for NEXT / PLANNED / VISION */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-6">
        {PHASES.map((item, idx) => {
          const isDone = item.status === "COMPLETED";
          const isActive = item.status === "ACTIVE";
          const isOnlineOrActive = isDone || isActive;
          const isFocused =
            hoveredTarget === item.targetId || selectedTarget === item.targetId;

          // Top row: Phase 01 & Phase 02 span 3 cols each (completed foundation);
          // Bottom row: Phase 03 (active) & Phase 04, 05 span 2 cols each
          const colSpanClass = idx < 2 ? "lg:col-span-3" : "lg:col-span-2";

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
                    className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] ${
                      isActive
                        ? "border border-white bg-white text-[#050505] font-semibold"
                        : isDone
                        ? "border border-[#52525B] bg-[#141417] text-white"
                        : "border border-dashed border-[#3F3F46] bg-transparent text-[#8A8A8A]"
                    }`}
                  >
                    {renderStatusIcon(item.status)}
                    {renderStatusLabel(item.status)}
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
