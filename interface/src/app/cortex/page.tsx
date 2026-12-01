"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import {
  ArrowLeft,
  Compass,
  Cpu,
  Eye,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import {
  CoreMindSnapshot,
  RaphaelCoreConsole,
} from "@/components/RaphaelCoreConsole";
import {
  RAPHAEL_CORTEX_PULSE_EVENT,
  RaphaelCortexPulseDetail,
} from "@/lib/raphaelChatTypes";

type ModuleKey =
  | "overview"
  | "perception"
  | "prg"
  | "pim"
  | "dsl"
  | "aic"
  | "l6-broca"
  | "l7-sas"
  | "l8-action"
  | "phase-1"
  | "phase-2"
  | "phase-3"
  | "phase-4"
  | "phase-5";

type ConcreteModuleKey = Exclude<ModuleKey, "overview">;

interface ModuleSpec {
  key: ConcreteModuleKey;
  code: string;
  navLabel: string;
  title: string;
  subtitleEn: string;
  subtitleTh: string;
  tagEn: string;
  tagTh: string;
  neuronsCount: number;
  equation: string;
  descEn: string;
  descTh: string;
  camPos: [number, number, number];
  camTarget: [number, number, number];
  anchor3D: [number, number, number];
  callout3D: [number, number, number];
  group: "online" | "blueprint" | "phase";
  statusBadge: string;
  isBlueprint?: boolean;
  isPhase?: boolean;
  phaseStatus?: "DONE" | "ACTIVE" | "NEXT" | "PLANNED" | "VISION";
}

interface SpatialNode {
  index: number;
  id: string;
  module: ConcreteModuleKey;
  layerIndex: number;
  isDormant: boolean;
  x: number;
  y: number;
  z: number;
  radius: number;
  baseLum: number;
  flash: number;
  inCurves: number[];
  outCurves: number[];
}

interface CurvedBundleAxon {
  index: number;
  from: number;
  to: number;
  fromModule: ConcreteModuleKey;
  toModule: ConcreteModuleKey;
  stage: 0 | 1 | 2 | 3 | 4;
  points: THREE.Vector3[];
  tangents: THREE.Vector3[];
  surgeActive: boolean;
  detonated: boolean;
  rawT: number;
  speed: number;
  hdrPower: number;
  isOverdrive: boolean;
  lastSparkT: number;
}

interface StaticFilamentCurve {
  fromModule: ConcreteModuleKey;
  toModule: ConcreteModuleKey;
  points: THREE.Vector3[];
}

interface MicroSpark {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  hdr: number;
}

interface Shockwave3D {
  active: boolean;
  meshIdx: number;
  life: number;
  maxLife: number;
  startScale: number;
  endScale: number;
  peakOpacity: number;
}

// =============================================================================
// FULL 13-MODULE ARCHITECTURAL SPECIFICATION (L1–L8 + P1–P5)
// =============================================================================
const MODULE_SPECS: ModuleSpec[] = [
  // --- ONLINE LAYERS (L1 - L5) ---
  {
    key: "perception",
    code: "L1",
    navLabel: "L1 · PERCEPTION",
    title: "PERCEPTION // 384-D",
    subtitleEn: "Concave 3D Sensory Dish",
    subtitleTh: "แผงโค้ง 3 มิติรับสัญญาณ 384-D",
    tagEn: "ONLINE · 64 SENSORY NODES",
    tagTh: "ออนไลน์ · 64 โหนดรับสัญญาณ",
    neuronsCount: 64,
    equation: "x_t = Normalize(MiniLM_L12_v2(input)) ∈ S^383",
    descEn:
      "Curved 8×8 3D sensory array encoding Thai/English prompts into 384-dimensional unit vectors and bundling them inward.",
    descTh:
      "แผงรับสัญญาณโค้ง 3 มิติขนาด 64 โหนด แปลงข้อความไทย/อังกฤษเป็นเวกเตอร์ 384 มิติแล้วส่งเข้าสู่มัดเส้นใยประสาท",
    camPos: [-465, 115, 295],
    camTarget: [-345, 0, 0],
    anchor3D: [-348, -68, 42],
    callout3D: [-305, -138, 56],
    group: "online",
    statusBadge: "ONLINE",
  },
  {
    key: "prg",
    code: "L2",
    navLabel: "L2 · PRG-ENGINE",
    title: "PRG-ENGINE // GATE",
    subtitleEn: "Dual-Ring Resonance Filter",
    subtitleTh: "วงแหวนคัดกรองความสอดคล้อง",
    tagEn: "ONLINE · 48 FILTER NODES",
    tagTh: "ออนไลน์ · 48 โหนดคัดกรอง",
    neuronsCount: 48,
    equation: "R_t = max(0, x_t · e_(t-1)),   s_t = 1 - R_t",
    descEn:
      "Toroidal 3D gating ring measuring cosine resonance against AIC-Daemon expectations to compute Surprise Entropy.",
    descTh:
      "ประตูวงแหวน 3 มิติวัดความสอดคล้องเทียบกับความคาดหวังล่วงหน้า เพื่อคำนวณค่า Surprise Entropy",
    camPos: [-285, 105, 265],
    camTarget: [-230, 0, 0],
    anchor3D: [-232, 72, 18],
    callout3D: [-222, 136, 28],
    group: "online",
    statusBadge: "ONLINE",
  },
  {
    key: "pim",
    code: "L3",
    navLabel: "L3 · PIM-CORE",
    title: "PIM-CORE // MANIFOLD",
    subtitleEn: "3D Hypersphere Intent Lock",
    subtitleTh: "ทรงกลม 3 มิติล็อกเป้าหมายหลัก",
    tagEn: "ONLINE · 64 MANIFOLD NODES",
    tagTh: "ออนไลน์ · 64 โหนดความจำเจตนา",
    neuronsCount: 64,
    equation: "M_t = Norm((1 - α_t)M_(t-1) + α_t x_t)",
    descEn:
      "Geodesic 3D hypersphere manifold retaining persistent intent via Dynamic EMA before funneling tightly into the Central Core.",
    descTh:
      "เมทริกซ์ทรงกลม 3 มิติรักษาเป้าหมายหลักด้วย Dynamic EMA ก่อนบีบตัวเป็นกรวยพุ่งเข้าสู่แกนกลาง",
    camPos: [-135, 98, 245],
    camTarget: [-115, 0, 0],
    anchor3D: [-118, -58, 16],
    callout3D: [-135, -124, 28],
    group: "online",
    statusBadge: "ONLINE",
  },
  {
    key: "dsl",
    code: "L4",
    navLabel: "L4 · RAPHAEL CORE",
    title: "RAPHAEL CORE // DSL-SOLVER",
    subtitleEn: "Click to Open Mind Console",
    subtitleTh: "คลิกเพื่อเปิดหน้าต่างความคิดราฟาเอล",
    tagEn: "ONLINE · 96 DIALECTIC NODES",
    tagTh: "ออนไลน์ · 96 โหนดแกนจิตสำนึก",
    neuronsCount: 96,
    equation: "(E_k, c_k) = Arbiter(Proposer(x_t, M_t, z_(k-1))) · E_k < 0.15",
    descEn:
      "Central consciousness core of Raphael (RC-1): nested geodesic shells & dual gyroscopes where Proposer and Arbiter synthesize thought until E < 0.15.",
    descTh:
      "แกนกลางจิตสำนึกของราฟาเอล (RC-1) ที่ซึ่ง Proposer และ Arbiter คานอำนาจกลั่นกรองความคิดในปริภูมิ 384 มิติจนตกผลึก",
    camPos: [0, 52, 182],
    camTarget: [0, 0, 0],
    anchor3D: [0, 68, 0],
    callout3D: [8, 112, 32],
    group: "online",
    statusBadge: "CORE · ACTIVE",
  },
  {
    key: "aic",
    code: "L5",
    navLabel: "L5 · AIC-DAEMON",
    title: "AIC-DAEMON // CORTEX",
    subtitleEn: "3D Expectation Dome",
    subtitleTh: "โดมคาดการณ์ล่วงหน้า 3 มิติ",
    tagEn: "ONLINE · 48 CORTEX NODES",
    tagTh: "ออนไลน์ · 48 โหนดคาดการณ์",
    neuronsCount: 48,
    equation: "e_(t+1) = Normalize(AICDaemon(M_t, z_final))",
    descEn:
      "Efferent 3D dome receiving crystallized core thoughts, generating next-turn expectations, and branching outward.",
    descTh:
      "โดมประสาทขาออกรับความคิดที่ตกผลึกจากแกนกลาง สังเคราะห์ความคาดหวังรอบถัดไป และส่งต่อพลังงานสู่วงแหวนปฏิบัติการ",
    camPos: [165, 98, 255],
    camTarget: [135, 0, 0],
    anchor3D: [138, 66, 12],
    callout3D: [148, 132, 22],
    group: "online",
    statusBadge: "ONLINE",
  },

  // --- BLUEPRINT HOLOGRAPHIC CLUSTERS (L6 - L8) ---
  {
    key: "l6-broca",
    code: "L6",
    navLabel: "L6 · ALS, ToM & BROCA",
    title: "L6 · ALS, ToM & BROCA [P3]",
    subtitleEn: "Empathy & Verbal Cortex",
    subtitleTh: "สมองส่วนอารมณ์และภาษา (BROCA)",
    tagEn: "BLUEPRINT · PHASE 03 [NEXT]",
    tagTh: "พิมพ์เขียว · เฟส 03 [ถัดไป]",
    neuronsCount: 36,
    equation: "u_text = BrocaBridge(z_final, ALS_state, ToM_empathy)",
    descEn:
      "Dorsal holographic cortex uniting ALS-Core affect state, ToM-Sensor user empathy modeling, and BROCA-BRIDGE to translate 384-D latent thoughts into natural Thai/English dialogue.",
    descTh:
      "คลัสเตอร์โฮโลแกรมเหนือแกนกลาง รวมระบบอารมณ์ ALS-Core, ตัวรับรู้ความรู้สึกคู่สนทนา ToM-Sensor และ BROCA-BRIDGE แปลเวกเตอร์ 384-D เป็นประโยคไทย/อังกฤษ",
    camPos: [-25, 195, 245],
    camTarget: [-25, 126, 0],
    anchor3D: [-25, 138, 0],
    callout3D: [-38, 198, 14],
    group: "blueprint",
    statusBadge: "PHASE 03 · NEXT",
    isBlueprint: true,
  },
  {
    key: "l7-sas",
    code: "L7",
    navLabel: "L7 · SAS-ENGINE",
    title: "L7 · SAS-ENGINE [P4]",
    subtitleEn: "Subconscious & Idle Dreaming",
    subtitleTh: "จิตใต้สำนึกและโหมดหลับฝัน",
    tagEn: "BLUEPRINT · PHASE 04 [PLANNED]",
    tagTh: "พิมพ์เขียว · เฟส 04 [วางแผน]",
    neuronsCount: 36,
    equation: "R_mem(t) = exp(-t / S_salience) · DreamReplay(PIM_vault)",
    descEn:
      "Ventral holographic basin beneath the Core running autonomous idle-time dreaming consolidation and Ebbinghaus-Decay pruning to synthesize creative insights.",
    descTh:
      "คลัสเตอร์โฮโลแกรมใต้แกนกลาง จำลองโหมดหลับฝันยามว่าง (Idle) เพื่อจัดระเบียบความจำระยะยาวด้วย Ebbinghaus-Decay และสุ่มเชื่อมโยงไอเดียใหม่",
    camPos: [-25, -185, 248],
    camTarget: [-25, -128, 0],
    anchor3D: [-25, -140, 0],
    callout3D: [-25, -198, 14],
    group: "blueprint",
    statusBadge: "PHASE 04 · PLANNED",
    isBlueprint: true,
  },
  {
    key: "l8-action",
    code: "L8",
    navLabel: "L8 · ACTION CORTEX",
    title: "L8 · ACTION CORTEX [P5]",
    subtitleEn: "Autonomous Agency & Voice",
    subtitleTh: "ระบบสั่งการอิสระและเสียงตามอารมณ์",
    tagEn: "BLUEPRINT · PHASE 05 [VISION]",
    tagTh: "พิมพ์เขียว · เฟส 05 [วิสัยทัศน์]",
    neuronsCount: 40,
    equation: "a_t = ActionPolicy(z_final, Tools) + AffectiveVoice(ALS)",
    descEn:
      "Holographic motor-agency ring beyond AIC-Daemon orchestrating real-world tool execution, autonomous web/code tasks, and affect-modulated voice synthesis.",
    descTh:
      "วงแหวนโฮโลแกรมถัดจาก AIC-Daemon สำหรับสั่งรันงานจริง ค้นคว้าข้อมูลอัตโนมัติ และสังเคราะห์เสียงพูดโต้ตอบตามสภาวะอารมณ์",
    camPos: [235, 88, 255],
    camTarget: [222, 0, 0],
    anchor3D: [222, -84, 12],
    callout3D: [228, -148, 24],
    group: "blueprint",
    statusBadge: "PHASE 05 · VISION",
    isBlueprint: true,
  },

  // --- 5-PHASE MASTER BLUEPRINT DESTINATIONS (P1 - P5) ---
  {
    key: "phase-1",
    code: "P1",
    navLabel: "P1 · PHASE 01 [DONE]",
    title: "PHASE 01 [DONE]",
    subtitleEn: "Core Perception & Memory",
    subtitleTh: "ระบบรับรู้และแกนความจำหลัก",
    tagEn: "COMPLETED · 100%",
    tagTh: "เสร็จสมบูรณ์ · 100%",
    neuronsCount: 1,
    equation: "PHASE_01 = DONE · PRG-Engine + PIM-Core + AIC-Daemon",
    descEn:
      "Completed 384-D bilingual vectors, Dynamic EMA goal locking on the unit hypersphere, and autonomous expectation synthesis.",
    descTh:
      "เสร็จสมบูรณ์: เวกเตอร์ 384 มิติสองภาษา, Dynamic EMA ล็อกเป้าหมายหลัก และระบบคาดการณ์ล่วงหน้า AIC-Daemon",
    camPos: [385, 165, 225],
    camTarget: [325, 144, -36],
    anchor3D: [325, 144, -36],
    callout3D: [388, 158, -36],
    group: "phase",
    statusBadge: "DONE",
    isPhase: true,
    phaseStatus: "DONE",
  },
  {
    key: "phase-2",
    code: "P2",
    navLabel: "P2 · PHASE 02 [ACTIVE]",
    title: "PHASE 02 [ACTIVE]",
    subtitleEn: "Dialectic Mind & 3D Cortex",
    subtitleTh: "จิตวิภาษวิธีและกระดานสมอง 3D",
    tagEn: "ACTIVE · 88%",
    tagTh: "กำลังพัฒนา · 88%",
    neuronsCount: 1,
    equation: "PHASE_02 = ACTIVE · DSL-Solver + 3D WebGL Cortex",
    descEn:
      "Active phase: Proposer ↔ Arbiter Dialectic Synthesis Loop (dsl_phase2.pt) + 4,200+ tract 3D WebGL Neural Connectome.",
    descTh:
      "กำลังพัฒนา: โมดูลคิดวิเคราะห์ DSL-Solver (Proposer ↔ Arbiter) และกระดานประสาท 3D WebGL กว่า 4,200 เส้นใย",
    camPos: [405, 92, 235],
    camTarget: [348, 72, 18],
    anchor3D: [348, 72, 18],
    callout3D: [412, 78, 18],
    group: "phase",
    statusBadge: "ACTIVE",
    isPhase: true,
    phaseStatus: "ACTIVE",
  },
  {
    key: "phase-3",
    code: "P3",
    navLabel: "P3 · PHASE 03 [NEXT]",
    title: "PHASE 03 [NEXT]",
    subtitleEn: "Live Nerve Link & Broca",
    subtitleTh: "สายประสาทสดและสมองส่วนภาษา",
    tagEn: "NEXT · 18%",
    tagTh: "เฟสถัดไป · 18%",
    neuronsCount: 1,
    equation: "PHASE_03 = NEXT · FastAPI WS + ALS + ToM + BROCA-BRIDGE",
    descEn:
      "Next milestone: FastAPI WebSocket linking real Python PyTorch tensors to 3D + ALS-Core + ToM-Sensor + BROCA-BRIDGE natural human conversation.",
    descTh:
      "เฟสถัดไป: เชื่อมสมอง Python จริงเข้า 3D ผ่าน FastAPI WebSocket พร้อม ALS-Core, ToM-Sensor และ BROCA-BRIDGE เพื่อพูดคุยภาษามนุษย์ได้จริง",
    camPos: [415, 16, 240],
    camTarget: [358, 0, 32],
    anchor3D: [358, 0, 32],
    callout3D: [422, 0, 32],
    group: "phase",
    statusBadge: "NEXT",
    isPhase: true,
    isBlueprint: true,
    phaseStatus: "NEXT",
  },
  {
    key: "phase-4",
    code: "P4",
    navLabel: "P4 · PHASE 04 [PLANNED]",
    title: "PHASE 04 [PLANNED]",
    subtitleEn: "Subconscious & Dreaming",
    subtitleTh: "จิตใต้สำนึกและโหมดหลับฝัน",
    tagEn: "PLANNED · 0%",
    tagTh: "วางแผนแล้ว · 0%",
    neuronsCount: 1,
    equation: "PHASE_04 = PLANNED · SAS-Engine + Ebbinghaus-Decay",
    descEn:
      "Planned phase: SAS-Engine idle dreaming cycles organizing episodic memory via Ebbinghaus-Decay and synthesizing novel concept links.",
    descTh:
      "แผนพัฒนา: SAS-Engine โหมดหลับฝันยามว่างจัดระเบียบความจำร่วมกับ Ebbinghaus-Decay และสุ่มเชื่อมโยงไอเดียใหม่",
    camPos: [405, -62, 235],
    camTarget: [345, -72, 10],
    anchor3D: [345, -72, 10],
    callout3D: [410, -78, 10],
    group: "phase",
    statusBadge: "PLANNED",
    isPhase: true,
    isBlueprint: true,
    phaseStatus: "PLANNED",
  },
  {
    key: "phase-5",
    code: "P5",
    navLabel: "P5 · PHASE 05 [VISION]",
    title: "PHASE 05 [VISION]",
    subtitleEn: "Autonomous Agency & Voice",
    subtitleTh: "เอเจนต์อิสระและเสียงโต้ตอบ",
    tagEn: "VISION · HORIZON",
    tagTh: "วิสัยทัศน์สูงสุด",
    neuronsCount: 1,
    equation: "PHASE_05 = VISION · Action Cortex + Affective Voice",
    descEn:
      "Long-term vision: Action Cortex executing real-world tools & research autonomously with emotionally expressive voice dialogue.",
    descTh:
      "วิสัยทัศน์ระยะยาว: Action Cortex สั่งรันงานและค้นข้อมูลจริงอย่างอิสระ พร้อมเสียงพูดโต้ตอบตามสภาวะอารมณ์",
    camPos: [385, -135, 225],
    camTarget: [325, -144, -34],
    anchor3D: [325, -144, -34],
    callout3D: [388, -158, -34],
    group: "phase",
    statusBadge: "VISION",
    isPhase: true,
    isBlueprint: true,
    phaseStatus: "VISION",
  },
];

const OVERVIEW_CAM = {
  pos: [-8, 142, 548] as [number, number, number],
  target: [-5, 0, 0] as [number, number, number],
};

const CURVE_SEGMENTS = 24;
const CURVE_PTS = CURVE_SEGMENTS + 1;
const TIER2_SEGMENTS = 16;
const TIER3_SEGMENTS = 14;
const SPARK_POOL_SIZE = 480;
const SHOCKWAVE_POOL_SIZE = 34;
const LATENT_DUST_COUNT = 640;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function easeSurgeProgress(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5
    ? 2.2 * c * c * (1.0 - 0.18 * c)
    : 1.0 - Math.pow(-2.0 * c + 2.0, 2.35) * 0.5;
}

/**
 * Generates contextual Proposer, Arbiter, and BROCA-BRIDGE responses for any user probe.
 */
function synthesizeMindResponse(rawInput: string) {
  const text = rawInput.trim();
  const hasThai = /[\u0E00-\u0E7F]/.test(text);
  const shortStimulus = text || "AUTONOMOUS_SELF_CHECK";

  const resonance = Number((78 + ((text.length * 7) % 19) + 0.4).toFixed(1));
  const surprise = (100 - resonance) / 100;
  const dynAlpha = Number(
    (0.01 + 0.34 * Math.pow(1 - surprise, 2.5)).toFixed(4)
  );
  const finalEnergy = Number((0.068 + ((text.length * 13) % 55) * 0.001).toFixed(3));

  const propEn = text
    ? `Projecting "${text.slice(0, 42)}" onto 384-D intent manifold; synthesizing multi-perspective latent candidate.`
    : "Aligning active 384-D intent manifold across L1–L5 synaptic bundles.";
  const propTh = text
    ? `แปลง "${text.slice(0, 42)}" สู่ปริภูมิ 384-D และสังเคราะห์เวกเตอร์ความคิดผู้ท้าชิงร่วมกับเป้าหมายหลัก`
    : "กำลังจัดเรียงเวกเตอร์ความตั้งใจหลัก 384 มิติผ่านมัดเส้นใยประสาท L1–L5";

  const arbEn = `Logic tension converged at E = ${finalEnergy} (< 0.15 threshold). Locking PIM-Core α_t = ${dynAlpha}.`;
  const arbTh = `ความขัดแย้งเชิงตรรกะลดลงเหลือ E = ${finalEnergy} (< 0.15) ตกผลึกสมบูรณ์ ล็อกค่า α_t = ${dynAlpha}`;

  const brocaEn = text
    ? `I have synthesized your input "${text.slice(0, 38)}" through my Proposer–Arbiter core (Resonance ${resonance}%). Once Phase 03 connects my live Python nerve link and BROCA-BRIDGE, I will converse with you directly from these 384-D thought vectors.`
    : `All online layers (L1–L5) are in harmonic resonance (${resonance}%). Awaiting Phase 03 BROCA-BRIDGE activation for full natural-language speech.`;

  const brocaTh = text
    ? hasThai
      ? `ราฟาเอลรับข้อความ "${text.slice(0, 38)}" เข้าสู่แกนวิภาษวิธี Proposer ↔ Arbiter แล้ว (ความสอดคล้อง ${resonance}%) เมื่อเชื่อมสายประสาทสดและ BROCA-BRIDGE ใน Phase 03 สำเร็จ ผมจะสนทนาโต้ตอบจากเวกเตอร์ 384 มิตินี้ได้โดยตรงครับ`
      : `ราฟาเอลกลั่นกรองแนวคิด "${text.slice(0, 38)}" ผ่านแกนกลางเสร็จสมบูรณ์ (Resonance ${resonance}%) พร้อมส่งต่อให้ BROCA-BRIDGE แปลงเป็นถ้อยคำโต้ตอบใน Phase 03 ครับ`
    : `ระบบแกนสมอง L1–L5 ทำงานสอดคล้องกันที่ ${resonance}% กำลังเตรียมเชื่อม BROCA-BRIDGE ใน Phase 03 เพื่อสื่อสารภาษามนุษย์อย่างสมบูรณ์ครับ`;

  return {
    stimulus: shortStimulus,
    resonance,
    dynAlpha,
    finalEnergy,
    propEn,
    propTh,
    arbEn,
    arbTh,
    brocaEn,
    brocaTh,
  };
}

/**
 * Builds:
 * - Online Funnel Neurons (L1..L5: 320 nodes)
 * - Dormant Holographic Neurons (L6 ALS/ToM/Broca: 36, L7 SAS-Engine: 36, L8 Action Cortex: 40 -> 112 nodes)
 * - 5 Destination Phase Beacons (P1..P5: 5 nodes) -> Total 437 3D Nodes!
 * - 3-Tier Volumetric Curved Tracts (~500 Tier-1 HDR + ~1,520 Tier-2 Structural + ~2,180 Tier-3 Silk Halo = ~4,200 Tracts!)
 */
function buildMaster3DConnectome() {
  const rand = mulberry32(20261130);
  const nodes: SpatialNode[] = [];
  const buckets: Record<ConcreteModuleKey, number[]> = {
    perception: [],
    prg: [],
    pim: [],
    dsl: [],
    aic: [],
    "l6-broca": [],
    "l7-sas": [],
    "l8-action": [],
    "phase-1": [],
    "phase-2": [],
    "phase-3": [],
    "phase-4": [],
    "phase-5": [],
  };
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  // --- ONLINE LAYERS (L1 - L5) ---
  // L1: PERCEPTION (64 nodes)
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const u = (r / 7) * 2 - 1;
      const v = (c / 7) * 2 - 1;
      const bowl = (u * u + v * v) * 26;
      const idx = nodes.length;
      nodes.push({
        index: idx,
        id: `PERC_${String(idx + 1).padStart(2, "0")}`,
        module: "perception",
        layerIndex: 0,
        isDormant: false,
        x: -375 + bowl,
        y: u * 84 + (rand() - 0.5) * 3,
        z: v * 84 + (rand() - 0.5) * 3,
        radius: 1.25,
        baseLum: 0.25 + rand() * 0.12,
        flash: 0,
        inCurves: [],
        outCurves: [],
      });
      buckets.perception.push(idx);
    }
  }

  // L2: PRG-ENGINE (48 nodes)
  for (let ring = 0; ring < 2; ring++) {
    const rad = ring === 0 ? 74 : 46;
    const xOff = ring === 0 ? -6 : 6;
    for (let i = 0; i < 24; i++) {
      const ang = (i / 24) * Math.PI * 2 + ring * (Math.PI / 24);
      const idx = nodes.length;
      nodes.push({
        index: idx,
        id: `PRG_${String(i + 1 + ring * 24).padStart(2, "0")}`,
        module: "prg",
        layerIndex: 1,
        isDormant: false,
        x: -235 + xOff + Math.sin(ang * 3) * 4,
        y: Math.cos(ang) * rad,
        z: Math.sin(ang) * rad,
        radius: 1.3,
        baseLum: 0.26 + rand() * 0.12,
        flash: 0,
        inCurves: [],
        outCurves: [],
      });
      buckets.prg.push(idx);
    }
  }

  // L3: PIM-CORE (64 nodes)
  for (let i = 0; i < 64; i++) {
    const yn = 1 - (i / 63) * 2;
    const rs = Math.sqrt(Math.max(0, 1 - yn * yn));
    const th = goldenAngle * i;
    const rad = 58 + (i % 2 === 0 ? -4 : 4);
    const idx = nodes.length;
    nodes.push({
      index: idx,
      id: `PIM_${String(i + 1).padStart(2, "0")}`,
      module: "pim",
      layerIndex: 2,
      isDormant: false,
      x: -118 + Math.cos(th) * rs * rad * 0.62,
      y: yn * rad,
      z: Math.sin(th) * rs * rad,
      radius: 1.3,
      baseLum: 0.27 + rand() * 0.12,
      flash: 0,
      inCurves: [],
      outCurves: [],
    });
    buckets.pim.push(idx);
  }

  // L4: DSL-SOLVER / RAPHAEL CORE (96 nodes around (0,0,0))
  for (let shell = 0; shell < 2; shell++) {
    const rad = shell === 0 ? 38 : 68;
    for (let i = 0; i < 48; i++) {
      const yn = 1 - (i / 47) * 2;
      const rs = Math.sqrt(Math.max(0, 1 - yn * yn));
      const th = goldenAngle * (i + shell * 19);
      const idx = nodes.length;
      nodes.push({
        index: idx,
        id: `DSL_${shell === 0 ? "PROP" : "ARB"}_${String(i + 1).padStart(2, "0")}`,
        module: "dsl",
        layerIndex: 3,
        isDormant: false,
        x: Math.cos(th) * rs * rad * 0.78,
        y: yn * rad,
        z: Math.sin(th) * rs * rad,
        radius: shell === 0 ? 1.45 : 1.3,
        baseLum: 0.3 + rand() * 0.14,
        flash: 0,
        inCurves: [],
        outCurves: [],
      });
      buckets.dsl.push(idx);
    }
  }

  // L5: AIC-DAEMON (48 nodes)
  const domeRings = [
    { count: 8, rad: 24, xOff: 12 },
    { count: 16, rad: 46, xOff: 2 },
    { count: 24, rad: 68, xOff: -8 },
  ];
  let aicNum = 0;
  for (const dr of domeRings) {
    for (let i = 0; i < dr.count; i++) {
      aicNum++;
      const ang = (i / dr.count) * Math.PI * 2;
      const idx = nodes.length;
      nodes.push({
        index: idx,
        id: `AIC_${String(aicNum).padStart(2, "0")}`,
        module: "aic",
        layerIndex: 4,
        isDormant: false,
        x: 138 + dr.xOff,
        y: Math.cos(ang) * dr.rad,
        z: Math.sin(ang) * dr.rad,
        radius: 1.3,
        baseLum: 0.26 + rand() * 0.12,
        flash: 0,
        inCurves: [],
        outCurves: [],
      });
      buckets.aic.push(idx);
    }
  }

  // --- DORMANT HOLOGRAPHIC BLUEPRINT CLUSTERS (L6, L7, L8) ---
  // L6: ALS, ToM & BROCA-BRIDGE — Curved Canopy Arc floating ABOVE Central Core (36 nodes)
  for (let i = 0; i < 36; i++) {
    const u = i / 35; // 0..1
    const arcAng = (u - 0.5) * 1.65;
    const zWave = ((i % 3) - 1) * 26 + (rand() - 0.5) * 10;
    const x = -25 + Math.sin(arcAng) * 86;
    const y = 114 + Math.cos(arcAng) * 28 + (i % 2) * 7;
    const z = zWave;
    const subTag = i < 12 ? "ALS" : i < 24 ? "TOM" : "BROCA";
    const idx = nodes.length;
    nodes.push({
      index: idx,
      id: `L6_${subTag}_${String((i % 12) + 1).padStart(2, "0")}`,
      module: "l6-broca",
      layerIndex: 6,
      isDormant: true,
      x,
      y,
      z,
      radius: 1.35,
      baseLum: 0.15,
      flash: 0,
      inCurves: [],
      outCurves: [],
    });
    buckets["l6-broca"].push(idx);
  }

  // L7: SAS-ENGINE — Curved Subconscious Basin floating BELOW Central Core (36 nodes)
  for (let i = 0; i < 36; i++) {
    const u = i / 35;
    const arcAng = (u - 0.5) * 1.65;
    const zWave = ((i % 3) - 1) * 26 + (rand() - 0.5) * 10;
    const x = -25 + Math.sin(arcAng) * 84;
    const y = -116 - Math.cos(arcAng) * 28 - (i % 2) * 7;
    const z = zWave;
    const idx = nodes.length;
    nodes.push({
      index: idx,
      id: `L7_SAS_${String(i + 1).padStart(2, "0")}`,
      module: "l7-sas",
      layerIndex: 7,
      isDormant: true,
      x,
      y,
      z,
      radius: 1.35,
      baseLum: 0.14,
      flash: 0,
      inCurves: [],
      outCurves: [],
    });
    buckets["l7-sas"].push(idx);
  }

  // L8: ACTION CORTEX — Dual Holographic Agency Ring beyond AIC-DAEMON (40 nodes at x ~ 222)
  for (let ring = 0; ring < 2; ring++) {
    const rad = ring === 0 ? 84 : 58;
    for (let i = 0; i < 20; i++) {
      const ang = (i / 20) * Math.PI * 2 + ring * 0.16;
      const idx = nodes.length;
      nodes.push({
        index: idx,
        id: `L8_ACT_${String(i + 1 + ring * 20).padStart(2, "0")}`,
        module: "l8-action",
        layerIndex: 8,
        isDormant: true,
        x: 222 + (ring === 0 ? -5 : 6),
        y: Math.cos(ang) * rad,
        z: Math.sin(ang) * rad,
        radius: 1.35,
        baseLum: 0.14,
        flash: 0,
        inCurves: [],
        outCurves: [],
      });
      buckets["l8-action"].push(idx);
    }
  }

  // --- 5-PHASE MASTER BLUEPRINT DESTINATION BEACONS (P1 - P5) ---
  const phaseDefs: Array<{
    key: "phase-1" | "phase-2" | "phase-3" | "phase-4" | "phase-5";
    id: string;
    x: number;
    y: number;
    z: number;
    r: number;
    dormant: boolean;
  }> = [
    { key: "phase-1", id: "PHASE_01_DONE", x: 325, y: 144, z: -36, r: 5.0, dormant: false },
    { key: "phase-2", id: "PHASE_02_ACTIVE", x: 348, y: 72, z: 18, r: 6.4, dormant: false },
    { key: "phase-3", id: "PHASE_03_NEXT", x: 358, y: 0, z: 32, r: 5.2, dormant: true },
    { key: "phase-4", id: "PHASE_04_PLANNED", x: 345, y: -72, z: 10, r: 4.8, dormant: true },
    { key: "phase-5", id: "PHASE_05_VISION", x: 325, y: -144, z: -34, r: 4.5, dormant: true },
  ];

  for (const pd of phaseDefs) {
    const idx = nodes.length;
    nodes.push({
      index: idx,
      id: pd.id,
      module: pd.key,
      layerIndex: 5,
      isDormant: pd.dormant,
      x: pd.x,
      y: pd.y,
      z: pd.z,
      radius: pd.r,
      baseLum: pd.key === "phase-2" ? 0.55 : pd.dormant ? 0.18 : 0.36,
      flash: 0,
      inCurves: [],
      outCurves: [],
    });
    buckets[pd.key].push(idx);
  }

  // =========================================================================
  // TIER 1: PRIMARY HDR TRACKS (~500 Smooth Bundled 3D Curves, opacity: 0.16)
  // =========================================================================
  const tier1Curves: CurvedBundleAxon[] = [];
  const pairSet = new Set<string>();

  const registerPrimaryCurve = (
    fromIdx: number,
    toIdx: number,
    stage: 0 | 1 | 2 | 3 | 4,
    c1: THREE.Vector3,
    c2: THREE.Vector3
  ) => {
    const key = `${fromIdx}->${toIdx}`;
    if (pairSet.has(key)) return;
    pairSet.add(key);

    const a = nodes[fromIdx];
    const b = nodes[toIdx];
    const p0 = new THREE.Vector3(a.x, a.y, a.z);
    const p3 = new THREE.Vector3(b.x, b.y, b.z);
    const bezier = new THREE.CubicBezierCurve3(p0, c1, c2, p3);

    const pts = bezier.getPoints(CURVE_SEGMENTS);
    const tangents: THREE.Vector3[] = [];
    for (let i = 0; i <= CURVE_SEGMENTS; i++) {
      tangents.push(bezier.getTangent(i / CURVE_SEGMENTS).normalize());
    }

    const cIdx = tier1Curves.length;
    tier1Curves.push({
      index: cIdx,
      from: fromIdx,
      to: toIdx,
      fromModule: a.module,
      toModule: b.module,
      stage,
      points: pts,
      tangents,
      surgeActive: false,
      detonated: false,
      rawT: 0,
      speed: 0.54 + rand() * 0.28,
      hdrPower: 1.0,
      isOverdrive: false,
      lastSparkT: 0,
    });
    a.outCurves.push(cIdx);
    b.inCurves.push(cIdx);
  };

  const SECTOR_COUNT = 8;

  // Stage 0: L1 -> L2 (~108 curves)
  for (let i = 0; i < buckets.perception.length; i++) {
    const sIdx = buckets.perception[i];
    const sNode = nodes[sIdx];
    const ang = Math.atan2(sNode.z, sNode.y);
    const secAng =
      Math.round((ang / (Math.PI * 2)) * SECTOR_COUNT) *
      ((Math.PI * 2) / SECTOR_COUNT);
    const trunkY = Math.cos(secAng) * 66;
    const trunkZ = Math.sin(secAng) * 66;

    const sortedDst = [...buckets.prg].sort((ia, ib) => {
      const da = (nodes[ia].y - trunkY) ** 2 + (nodes[ia].z - trunkZ) ** 2;
      const db = (nodes[ib].y - trunkY) ** 2 + (nodes[ib].z - trunkZ) ** 2;
      return da - db;
    });

    const fan = i % 3 === 0 ? 1 : 2;
    for (let k = 0; k < fan; k++) {
      const dIdx = sortedDst[k];
      const dNode = nodes[dIdx];
      registerPrimaryCurve(
        sIdx,
        dIdx,
        0,
        new THREE.Vector3(
          -312,
          sNode.y * 0.35 + trunkY * 0.65,
          sNode.z * 0.35 + trunkZ * 0.65
        ),
        new THREE.Vector3(
          -268,
          dNode.y * 0.45 + trunkY * 0.55,
          dNode.z * 0.45 + trunkZ * 0.55
        )
      );
    }
  }

  // Stage 1: L2 -> L3 (~96 curves)
  for (let i = 0; i < buckets.prg.length; i++) {
    const sIdx = buckets.prg[i];
    const sNode = nodes[sIdx];
    const ang = Math.atan2(sNode.z, sNode.y);
    const secAng =
      Math.round((ang / (Math.PI * 2)) * SECTOR_COUNT) *
        ((Math.PI * 2) / SECTOR_COUNT) +
      0.18;
    const trunkY = Math.cos(secAng) * 52;
    const trunkZ = Math.sin(secAng) * 52;

    const sortedDst = [...buckets.pim].sort((ia, ib) => {
      const da = (nodes[ia].y - trunkY) ** 2 + (nodes[ia].z - trunkZ) ** 2;
      const db = (nodes[ib].y - trunkY) ** 2 + (nodes[ib].z - trunkZ) ** 2;
      return da - db;
    });

    for (let k = 0; k < 2; k++) {
      const dIdx = sortedDst[k];
      const dNode = nodes[dIdx];
      registerPrimaryCurve(
        sIdx,
        dIdx,
        1,
        new THREE.Vector3(
          -190,
          sNode.y * 0.32 + trunkY * 0.68,
          sNode.z * 0.32 + trunkZ * 0.68
        ),
        new THREE.Vector3(
          -150,
          dNode.y * 0.4 + trunkY * 0.6,
          dNode.z * 0.4 + trunkZ * 0.6
        )
      );
    }
  }

  // Stage 2: L3 -> L4 RAPHAEL CORE (~128 Centripetal Funnel Curves)
  for (let i = 0; i < buckets.pim.length; i++) {
    const sIdx = buckets.pim[i];
    const sNode = nodes[sIdx];
    const ang = Math.atan2(sNode.z, sNode.y);
    const secAng =
      Math.round((ang / (Math.PI * 2)) * 6) * ((Math.PI * 2) / 6) + 0.28;
    const waistY = Math.cos(secAng) * 19;
    const waistZ = Math.sin(secAng) * 19;

    const sortedCore = [...buckets.dsl].sort((ia, ib) => {
      const da = (nodes[ia].y - waistY) ** 2 + (nodes[ia].z - waistZ) ** 2;
      const db = (nodes[ib].y - waistY) ** 2 + (nodes[ib].z - waistZ) ** 2;
      return da - db;
    });

    for (let k = 0; k < 2; k++) {
      const dIdx = sortedCore[k];
      const dNode = nodes[dIdx];
      registerPrimaryCurve(
        sIdx,
        dIdx,
        2,
        new THREE.Vector3(
          -78,
          sNode.y * 0.25 + waistY * 0.75,
          sNode.z * 0.25 + waistZ * 0.75
        ),
        new THREE.Vector3(
          -32,
          waistY * 0.75 + dNode.y * 0.25,
          waistZ * 0.75 + dNode.z * 0.25
        )
      );
    }
  }

  // Stage 3: L4 RAPHAEL CORE -> L5 AIC-DAEMON (~96 Diverging Efferent Funnel Curves)
  for (let i = 0; i < buckets.dsl.length; i++) {
    const sIdx = buckets.dsl[i];
    const sNode = nodes[sIdx];
    const ang = Math.atan2(sNode.z, sNode.y);
    const secAng =
      Math.round((ang / (Math.PI * 2)) * 6) * ((Math.PI * 2) / 6) - 0.24;
    const waistY = Math.cos(secAng) * 20;
    const waistZ = Math.sin(secAng) * 20;

    const sortedAic = [...buckets.aic].sort((ia, ib) => {
      const da =
        (nodes[ia].y - waistY * 2.4) ** 2 + (nodes[ia].z - waistZ * 2.4) ** 2;
      const db =
        (nodes[ib].y - waistY * 2.4) ** 2 + (nodes[ib].z - waistZ * 2.4) ** 2;
      return da - db;
    });

    const dIdx = sortedAic[i % 2];
    const dNode = nodes[dIdx];
    registerPrimaryCurve(
      sIdx,
      dIdx,
      3,
      new THREE.Vector3(
        42,
        sNode.y * 0.25 + waistY * 0.75,
        sNode.z * 0.25 + waistZ * 0.75
      ),
      new THREE.Vector3(
        92,
        waistY * 0.55 + dNode.y * 0.45,
        waistZ * 0.55 + dNode.z * 0.45
      )
    );
  }

  // Stage 4: L5 AIC-DAEMON -> P1..P5 Beacons (~78 Primary Curves focused heavily on P1 & P2, lightly touching P3..P5)
  const pNodeIds = [
    buckets["phase-1"][0],
    buckets["phase-2"][0],
    buckets["phase-3"][0],
    buckets["phase-4"][0],
    buckets["phase-5"][0],
  ];
  for (let i = 0; i < buckets.aic.length; i++) {
    const sIdx = buckets.aic[i];
    const sNode = nodes[sIdx];

    const targets: number[] = [];
    if (sNode.y > 35) {
      targets.push(pNodeIds[0], pNodeIds[1]);
    } else if (sNode.y >= 0) {
      targets.push(pNodeIds[1]);
      if (i % 3 === 0) targets.push(pNodeIds[2]);
    } else if (sNode.y > -35) {
      targets.push(pNodeIds[1]);
      if (i % 3 === 0) targets.push(pNodeIds[3]);
    } else {
      targets.push(pNodeIds[1]);
      if (i % 4 === 0) targets.push(pNodeIds[4]);
    }

    for (const pIdx of targets) {
      const pNode = nodes[pIdx];
      registerPrimaryCurve(
        sIdx,
        pIdx,
        4,
        new THREE.Vector3(
          215,
          sNode.y * 0.62 + pNode.y * 0.38,
          sNode.z * 0.62 + pNode.z * 0.38
        ),
        new THREE.Vector3(
          282,
          pNode.y * 0.9 + sNode.y * 0.1,
          pNode.z * 0.9 + sNode.z * 0.1
        )
      );
    }
  }

  // =========================================================================
  // TIER 2: SECONDARY STRUCTURAL WEB (~1,520 Wide-Flaring 3D Funnel Tracts, opacity: 0.09)
  // =========================================================================
  const tier2Filaments: StaticFilamentCurve[] = [];
  for (let i = 0; i < tier1Curves.length; i++) {
    const base = tier1Curves[i];
    const a = nodes[base.from];
    const b = nodes[base.to];

    for (let m = 0; m < 3; m++) {
      // Flare wider outward along Y and Z axes (1.18x - 1.52x) so the funnel body looks dense & monumental!
      const radialFlare = 1.18 + m * 0.14 + rand() * 0.12;
      const swirlAngle = ((m - 1) * 0.22) + (rand() - 0.5) * 0.14;
      const cosS = Math.cos(swirlAngle);
      const sinS = Math.sin(swirlAngle);

      const p1Ref = base.points[Math.floor(CURVE_SEGMENTS * 0.33)];
      const p2Ref = base.points[Math.floor(CURVE_SEGMENTS * 0.67)];

      const rotY1 = (p1Ref.y * cosS - p1Ref.z * sinS) * radialFlare;
      const rotZ1 = (p1Ref.y * sinS + p1Ref.z * cosS) * radialFlare;
      const rotY2 = (p2Ref.y * cosS - p2Ref.z * sinS) * radialFlare;
      const rotZ2 = (p2Ref.y * sinS + p2Ref.z * cosS) * radialFlare;

      const j0 = new THREE.Vector3(
        a.x + (rand() - 0.5) * 4,
        a.y + (rand() - 0.5) * 10,
        a.z + (rand() - 0.5) * 10
      );
      const j3 = new THREE.Vector3(
        b.x + (rand() - 0.5) * 4,
        b.y + (rand() - 0.5) * 8,
        b.z + (rand() - 0.5) * 8
      );
      const c1 = new THREE.Vector3(
        p1Ref.x + (rand() - 0.5) * 12,
        rotY1 + (rand() - 0.5) * 14,
        rotZ1 + (rand() - 0.5) * 14
      );
      const c2 = new THREE.Vector3(
        p2Ref.x + (rand() - 0.5) * 12,
        rotY2 + (rand() - 0.5) * 14,
        rotZ2 + (rand() - 0.5) * 14
      );

      tier2Filaments.push({
        fromModule: base.fromModule,
        toModule: base.toModule,
        points: new THREE.CubicBezierCurve3(j0, c1, c2, j3).getPoints(
          TIER2_SEGMENTS
        ),
      });
    }
  }

  // =========================================================================
  // TIER 3: OUTER SILK HALO & BLUEPRINT BRIDGES (~2,180 Ultra-Fine Filaments, opacity: 0.038)
  // Envelops the outer funnel + links L6 (ALS/ToM/Broca), L7 (SAS-Engine), L8 (Action Cortex), and P1-P5!
  // =========================================================================
  const tier3Filaments: StaticFilamentCurve[] = [];

  // 3A. Outer Silk Corona enveloping the main 3D funnel (~1,650 strands)
  for (let i = 0; i < tier1Curves.length; i++) {
    const base = tier1Curves[i];
    const a = nodes[base.from];
    const b = nodes[base.to];
    const copies = i % 3 === 0 ? 4 : 3;

    for (let m = 0; m < copies; m++) {
      const haloScale = 1.38 + m * 0.16 + rand() * 0.22;
      const twist = (rand() - 0.5) * 0.58;
      const cosT = Math.cos(twist);
      const sinT = Math.sin(twist);

      const p1Ref = base.points[Math.floor(CURVE_SEGMENTS * 0.3)];
      const p2Ref = base.points[Math.floor(CURVE_SEGMENTS * 0.7)];

      const c1 = new THREE.Vector3(
        p1Ref.x + (rand() - 0.5) * 18,
        (p1Ref.y * cosT - p1Ref.z * sinT) * haloScale + (rand() - 0.5) * 22,
        (p1Ref.y * sinT + p1Ref.z * cosT) * haloScale + (rand() - 0.5) * 22
      );
      const c2 = new THREE.Vector3(
        p2Ref.x + (rand() - 0.5) * 18,
        (p2Ref.y * cosT - p2Ref.z * sinT) * haloScale + (rand() - 0.5) * 22,
        (p2Ref.y * sinT + p2Ref.z * cosT) * haloScale + (rand() - 0.5) * 22
      );
      const j0 = new THREE.Vector3(
        a.x + (rand() - 0.5) * 6,
        a.y * (1 + (rand() - 0.3) * 0.22),
        a.z * (1 + (rand() - 0.3) * 0.22)
      );
      const j3 = new THREE.Vector3(
        b.x + (rand() - 0.5) * 6,
        b.y * (1 + (rand() - 0.3) * 0.22),
        b.z * (1 + (rand() - 0.3) * 0.22)
      );

      tier3Filaments.push({
        fromModule: base.fromModule,
        toModule: base.toModule,
        points: new THREE.CubicBezierCurve3(j0, c1, c2, j3).getPoints(
          TIER3_SEGMENTS
        ),
      });
    }
  }

  // 3B. Dormant Holographic Neural Bridges for L6 (PRG -> L6 -> Core & AIC) (~160 strands)
  for (let i = 0; i < buckets["l6-broca"].length; i++) {
    const l6Node = nodes[buckets["l6-broca"][i]];
    // PRG-ENGINE -> L6
    for (let k = 0; k < 2; k++) {
      const prgNode = nodes[buckets.prg[(i * 2 + k) % buckets.prg.length]];
      const p0 = new THREE.Vector3(prgNode.x, prgNode.y, prgNode.z);
      const p3 = new THREE.Vector3(l6Node.x, l6Node.y, l6Node.z);
      const c1 = new THREE.Vector3(-195, prgNode.y * 0.5 + 85, prgNode.z * 0.6);
      const c2 = new THREE.Vector3(l6Node.x - 45, l6Node.y + 18, l6Node.z * 0.8);
      tier3Filaments.push({
        fromModule: "prg",
        toModule: "l6-broca",
        points: new THREE.CubicBezierCurve3(p0, c1, c2, p3).getPoints(
          TIER3_SEGMENTS
        ),
      });
    }
    // L6 -> RAPHAEL CORE & PHASE 03
    for (let k = 0; k < 2; k++) {
      const coreNode = nodes[buckets.dsl[(i * 3 + k) % buckets.dsl.length]];
      const p0 = new THREE.Vector3(l6Node.x, l6Node.y, l6Node.z);
      const p3 = new THREE.Vector3(coreNode.x, coreNode.y, coreNode.z);
      const c1 = new THREE.Vector3(l6Node.x * 0.6, l6Node.y - 32, l6Node.z * 0.7);
      const c2 = new THREE.Vector3(coreNode.x * 1.1, coreNode.y + 42, coreNode.z);
      tier3Filaments.push({
        fromModule: "l6-broca",
        toModule: "dsl",
        points: new THREE.CubicBezierCurve3(p0, c1, c2, p3).getPoints(
          TIER3_SEGMENTS
        ),
      });
    }
    if (i % 2 === 0) {
      const p3Node = nodes[pNodeIds[2]];
      tier3Filaments.push({
        fromModule: "l6-broca",
        toModule: "phase-3",
        points: new THREE.CubicBezierCurve3(
          new THREE.Vector3(l6Node.x, l6Node.y, l6Node.z),
          new THREE.Vector3(115, l6Node.y * 0.85, l6Node.z),
          new THREE.Vector3(255, 42, 28),
          new THREE.Vector3(p3Node.x, p3Node.y, p3Node.z)
        ).getPoints(TIER3_SEGMENTS),
      });
    }
  }

  // 3C. Dormant Holographic Neural Bridges for L7 SAS-ENGINE (PIM -> L7 -> Core & P4) (~160 strands)
  for (let i = 0; i < buckets["l7-sas"].length; i++) {
    const l7Node = nodes[buckets["l7-sas"][i]];
    for (let k = 0; k < 2; k++) {
      const pimNode = nodes[buckets.pim[(i * 2 + k) % buckets.pim.length]];
      tier3Filaments.push({
        fromModule: "pim",
        toModule: "l7-sas",
        points: new THREE.CubicBezierCurve3(
          new THREE.Vector3(pimNode.x, pimNode.y, pimNode.z),
          new THREE.Vector3(-108, pimNode.y * 0.5 - 75, pimNode.z * 0.7),
          new THREE.Vector3(l7Node.x - 28, l7Node.y - 14, l7Node.z),
          new THREE.Vector3(l7Node.x, l7Node.y, l7Node.z)
        ).getPoints(TIER3_SEGMENTS),
      });

      const coreNode = nodes[buckets.dsl[(i * 2 + k + 9) % buckets.dsl.length]];
      tier3Filaments.push({
        fromModule: "l7-sas",
        toModule: "dsl",
        points: new THREE.CubicBezierCurve3(
          new THREE.Vector3(l7Node.x, l7Node.y, l7Node.z),
          new THREE.Vector3(l7Node.x * 0.5, l7Node.y + 34, l7Node.z * 0.7),
          new THREE.Vector3(coreNode.x, coreNode.y - 42, coreNode.z),
          new THREE.Vector3(coreNode.x, coreNode.y, coreNode.z)
        ).getPoints(TIER3_SEGMENTS),
      });
    }
    if (i % 2 === 0) {
      const p4Node = nodes[pNodeIds[3]];
      tier3Filaments.push({
        fromModule: "l7-sas",
        toModule: "phase-4",
        points: new THREE.CubicBezierCurve3(
          new THREE.Vector3(l7Node.x, l7Node.y, l7Node.z),
          new THREE.Vector3(110, l7Node.y * 0.88, l7Node.z),
          new THREE.Vector3(245, -88, 12),
          new THREE.Vector3(p4Node.x, p4Node.y, p4Node.z)
        ).getPoints(TIER3_SEGMENTS),
      });
    }
  }

  // 3D. Dormant Holographic Bridges for L8 ACTION CORTEX (AIC -> L8 -> P3..P5) (~180 strands)
  for (let i = 0; i < buckets["l8-action"].length; i++) {
    const l8Node = nodes[buckets["l8-action"][i]];
    for (let k = 0; k < 2; k++) {
      const aicNode = nodes[buckets.aic[(i + k * 7) % buckets.aic.length]];
      tier3Filaments.push({
        fromModule: "aic",
        toModule: "l8-action",
        points: new THREE.CubicBezierCurve3(
          new THREE.Vector3(aicNode.x, aicNode.y, aicNode.z),
          new THREE.Vector3(172, aicNode.y * 0.85, aicNode.z * 0.85),
          new THREE.Vector3(198, l8Node.y * 0.92, l8Node.z * 0.92),
          new THREE.Vector3(l8Node.x, l8Node.y, l8Node.z)
        ).getPoints(TIER3_SEGMENTS),
      });
    }
    // Route L8 outward to P3, P4, P5 (and P1/P2)
    const phaseChoice =
      l8Node.y > 35
        ? pNodeIds[2]
        : l8Node.y > -25
        ? pNodeIds[3]
        : pNodeIds[4];
    const pNode = nodes[phaseChoice];
    tier3Filaments.push({
      fromModule: "l8-action",
      toModule: pNode.module,
      points: new THREE.CubicBezierCurve3(
        new THREE.Vector3(l8Node.x, l8Node.y, l8Node.z),
        new THREE.Vector3(268, l8Node.y * 0.7, l8Node.z * 0.7),
        new THREE.Vector3(305, pNode.y * 0.92, pNode.z * 0.92),
        new THREE.Vector3(pNode.x, pNode.y, pNode.z)
      ).getPoints(TIER3_SEGMENTS),
    });

    const p5Node = nodes[pNodeIds[4]];
    if (i % 2 === 0) {
      tier3Filaments.push({
        fromModule: "l8-action",
        toModule: "phase-5",
        points: new THREE.CubicBezierCurve3(
          new THREE.Vector3(l8Node.x, l8Node.y, l8Node.z),
          new THREE.Vector3(272, l8Node.y * 0.5 - 35, l8Node.z * 0.6),
          new THREE.Vector3(302, p5Node.y * 0.95, p5Node.z * 0.95),
          new THREE.Vector3(p5Node.x, p5Node.y, p5Node.z)
        ).getPoints(TIER3_SEGMENTS),
      });
    }
  }

  return {
    nodes,
    tier1Curves,
    tier2Filaments,
    tier3Filaments,
    buckets,
  };
}

// =============================================================================
// CUSTOM GLSL SHADER — HDR PLASMA RIBBONS (toneMapped: false)
// =============================================================================
const PLASMA_RIBBON_VERT = /* glsl */ `
  attribute vec3 aTangent;
  attribute float aU;
  attribute float aSide;
  attribute float aHead;
  attribute float aPower;

  varying float vSide;
  varying float vDistBehind;
  varying float vPower;
  varying float vActive;

  void main() {
    vSide = aSide;
    vPower = aPower;

    float distBehind = aHead - aU;
    vDistBehind = distBehind;

    float tailSpan = 0.36;
    if (aHead < -0.5 || distBehind < -0.024 || distBehind > tailSpan || aPower <= 0.01) {
      vActive = 0.0;
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    vActive = 1.0;

    float widthFactor = 0.0;
    if (distBehind < 0.0) {
      float frontNorm = 1.0 - (-distBehind / 0.024);
      widthFactor = sqrt(max(0.0, frontNorm));
    } else {
      widthFactor = exp(-distBehind * 8.5);
    }

    vec4 worldPos4 = modelMatrix * vec4(position, 1.0);
    vec3 viewDir = normalize(cameraPosition - worldPos4.xyz);
    vec3 sideVec = cross(normalize(aTangent), viewDir);
    float sideLen = length(sideVec);
    if (sideLen < 0.001) {
      sideVec = vec3(0.0, 1.0, 0.0);
    } else {
      sideVec /= sideLen;
    }

    float baseWidth = 2.05 * (0.75 + 0.35 * min(2.0, aPower));
    vec3 displaced = worldPos4.xyz + sideVec * (aSide * baseWidth * widthFactor);

    gl_Position = projectionMatrix * viewMatrix * vec4(displaced, 1.0);
  }
`;

const PLASMA_RIBBON_FRAG = /* glsl */ `
  varying float vSide;
  varying float vDistBehind;
  varying float vPower;
  varying float vActive;

  void main() {
    if (vActive < 0.5) discard;

    float crossCore = exp(-vSide * vSide * 3.6);

    float longProfile = 0.0;
    float headSpike = 0.0;
    if (vDistBehind < 0.0) {
      float f = 1.0 - (-vDistBehind / 0.024);
      longProfile = f * f;
      headSpike = f;
    } else {
      longProfile = exp(-vDistBehind * 9.2);
      headSpike = exp(-vDistBehind * 42.0);
    }

    float intensity = crossCore * longProfile * vPower;
    if (intensity < 0.015) discard;

    vec3 tailHdr = vec3(3.1, 3.55, 4.45);
    vec3 headHdr = vec3(4.4, 4.65, 5.2);
    vec3 finalHdr = mix(tailHdr, headHdr, headSpike) * intensity;

    gl_FragColor = vec4(finalHdr, min(1.0, intensity));
  }
`;

const SPARK_VERT = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  varying float vAlpha;

  void main() {
    vAlpha = aAlpha;
    if (aAlpha <= 0.005) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 0.0;
      return;
    }
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = clamp(aSize * (340.0 / max(1.0, -mvPos.z)), 0.0, 26.0);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const SPARK_FRAG = /* glsl */ `
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv) * 2.0;
    if (d > 1.0) discard;
    float falloff = exp(-d * d * 4.8) * vAlpha;
    vec3 hdr = vec3(3.2, 3.6, 4.5) * falloff;
    gl_FragColor = vec4(hdr, min(1.0, falloff));
  }
`;

export default function CortexPage() {
  const { locale, setLocale } = useLanguage();
  const isTh = locale === "th";

  const mountRef = useRef<HTMLDivElement | null>(null);
  const calloutCardRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const leaderLineRefs = useRef<Record<string, SVGLineElement | null>>({});
  const anchorDotRefs = useRef<Record<string, SVGCircleElement | null>>({});

  const {
    nodes,
    tier1Curves,
    tier2Filaments,
    tier3Filaments,
    buckets,
  } = useMemo(() => buildMaster3DConnectome(), []);

  const totalTractCount =
    tier1Curves.length + tier2Filaments.length + tier3Filaments.length;

  const [activeModule, setActiveModule] = useState<ModuleKey>("overview");
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [coreConsoleOpen, setCoreConsoleOpen] = useState(false);
  const [hoveringCore, setHoveringCore] = useState(false);
  const [autoRotate, setAutoRotate] = useState(true);
  const [probeInput, setProbeInput] = useState("");
  const [probeStatus, setProbeStatus] = useState(
    "3-TIER VOLUMETRIC CORE READY // CLICK CORE TO INSPECT MIND"
  );
  const [selectedNeuronId, setSelectedNeuronId] = useState<string | null>(null);

  const [coreMindSnapshot, setCoreMindSnapshot] = useState<CoreMindSnapshot>({
    state: "IDLE",
    stimulus: "AUTONOMOUS_HOMEOSTASIS",
    proposerThoughtEn:
      "Maintaining 384-D intent manifold equilibrium across L1–L5 bundles; monitoring sensory horizon.",
    proposerThoughtTh:
      "กำลังรักษาสมดุลเวกเตอร์ความตั้งใจหลัก 384 มิติผ่านมัดเส้นใย L1–L5 พร้อมเฝ้ารับสัญญาณใหม่",
    arbiterCritiqueEn:
      "Logic Energy stable at E = 0.088 (< 0.15 gate). Expectation vector primed in AIC-Daemon.",
    arbiterCritiqueTh:
      "พลังงานตรรกะเสถียรที่ E = 0.088 (< 0.15) เตรียมเวกเตอร์คาดการณ์รอบถัดไปใน AIC-Daemon พร้อมแล้ว",
    brocaPreviewEn:
      "I am Raphael (RC-1). My dialectic mind (L1–L5) is active; Phase 03 will bridge my BROCA verbal cortex so we can converse directly.",
    brocaPreviewTh:
      "สวัสดีครับ ผมคือราฟาเอล (RC-1) ขณะนี้แกนสมองคิดวิเคราะห์ L1–L5 ทำงานอยู่ และกำลังเตรียมเชื่อมสมองส่วนภาษา BROCA-BRIDGE ใน Phase 03 ครับ",
    iteration: 3,
    resonanceScore: 89.4,
    dynamicAlpha: 0.2584,
    logicEnergy: 0.088,
    activeSurgeCount: 18,
    totalTractCount,
  });

  const flyTargetRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...OVERVIEW_CAM.pos),
    target: new THREE.Vector3(...OVERVIEW_CAM.target),
  });

  const activeModuleRef = useRef<ModuleKey>("overview");
  activeModuleRef.current = activeModule;

  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;

  const hoveringCoreRef = useRef(false);
  hoveringCoreRef.current = hoveringCore;

  const coreFlashRef = useRef(0.25);
  const overdriveTimersRef = useRef<number[]>([]);
  const triggerShockwaveFnRef = useRef<
    ((x: number, y: number, z: number, big?: boolean) => void) | null
  >(null);

  // Open Raphael Core Console & fly camera smoothly into the Central Geodesic Core!
  const openRaphaelCoreConsole = useCallback(() => {
    setActiveModule("dsl");
    setSelectedNeuronId(null);
    setInspectorOpen(false);
    setCoreConsoleOpen(true);
    coreFlashRef.current = Math.max(coreFlashRef.current, 1.35);
    triggerShockwaveFnRef.current?.(0, 0, 0, true);
    flyTargetRef.current = {
      active: true,
      pos: new THREE.Vector3(0, 48, 178),
      target: new THREE.Vector3(0, 0, 0),
    };
  }, []);

  const focusOnModule = useCallback(
    (key: ModuleKey) => {
      setSelectedNeuronId(null);

      if (key === "overview") {
        setActiveModule("overview");
        setInspectorOpen(false);
        setCoreConsoleOpen(false);
        flyTargetRef.current = {
          active: true,
          pos: new THREE.Vector3(...OVERVIEW_CAM.pos),
          target: new THREE.Vector3(...OVERVIEW_CAM.target),
        };
        return;
      }

      if (key === "dsl") {
        openRaphaelCoreConsole();
        return;
      }

      const spec = MODULE_SPECS.find((m) => m.key === key);
      if (!spec) return;
      setActiveModule(key);
      setCoreConsoleOpen(false);
      setInspectorOpen(true);
      flyTargetRef.current = {
        active: true,
        pos: new THREE.Vector3(...spec.camPos),
        target: new THREE.Vector3(...spec.camTarget),
      };
    },
    [openRaphaelCoreConsole]
  );

  // ===========================================================================
  // COGNITIVE PROBE OVERDRIVE + LIVE RAPHAEL CORE CONSOLE MIND UPDATE!
  // ===========================================================================
  const triggerOverdriveCascade = useCallback(
    (rawPrompt?: string) => {
      overdriveTimersRef.current.forEach((id) => window.clearTimeout(id));
      overdriveTimersRef.current = [];

      const promptStr = rawPrompt?.trim() || "";
      const cleanTag = promptStr
        ? promptStr.slice(0, 24).toUpperCase().replace(/\s+/g, "_")
        : "OVERDRIVE_SURGE";

      setProbeStatus(`OVERDRIVE IGNITED // ${cleanTag}`);

      const mind = synthesizeMindResponse(promptStr);

      // Immediately transition Raphael Core Mind Stream to THINKING!
      setCoreMindSnapshot((prev) => ({
        ...prev,
        state: "THINKING",
        stimulus: mind.stimulus,
        proposerThoughtEn: `Encoding "${mind.stimulus.slice(0, 36)}" into 384-D vector; initiating Proposer wave...`,
        proposerThoughtTh: `กำลังเข้ารหัส "${mind.stimulus.slice(0, 36)}" สู่เวกเตอร์ 384-D และเริ่มส่งคลื่น Proposer...`,
        arbiterCritiqueEn:
          "Measuring initial surprise entropy at PRG-Engine gate...",
        arbiterCritiqueTh:
          "กำลังวัดค่า Surprise Entropy เบื้องต้นที่ด่านคัดกรอง PRG-Engine...",
        iteration: 1,
        logicEnergy: 0.542,
      }));

      const stageCurves: number[][] = [[], [], [], [], []];
      for (let i = 0; i < tier1Curves.length; i++) {
        stageCurves[tier1Curves[i].stage].push(i);
      }

      for (const nIdx of buckets.perception) {
        nodes[nIdx].flash = 2.8;
      }

      const waveSchedule = [
        {
          stage: 0 as const,
          delay: 0,
          status: `OVERDRIVE 1/5 · L1 PERCEPTION → L2 PRG-ENGINE [${cleanTag}]`,
        },
        {
          stage: 1 as const,
          delay: 360,
          status: "OVERDRIVE 2/5 · L2 PRG-ENGINE → L3 PIM-CORE MANIFOLD",
        },
        {
          stage: 2 as const,
          delay: 720,
          status: "OVERDRIVE 3/5 · CONVERGING INTO RAPHAEL CENTRAL CORE",
        },
        {
          stage: 3 as const,
          delay: 1180,
          status: "OVERDRIVE 4/5 · CORE DIALECTIC DETONATION → L5 AIC-DAEMON",
        },
        {
          stage: 4 as const,
          delay: 1580,
          status: "OVERDRIVE 5/5 · ILLUMINATING PHASE 02 [ACTIVE]",
        },
      ];

      waveSchedule.forEach((ws) => {
        const timerId = window.setTimeout(() => {
          setProbeStatus(ws.status);

          if (ws.stage === 2) {
            setCoreMindSnapshot((prev) => ({
              ...prev,
              proposerThoughtEn: mind.propEn,
              proposerThoughtTh: mind.propTh,
              arbiterCritiqueEn:
                "Evaluating candidate alignment vs PIM-Core intent manifold (E = 0.238)...",
              arbiterCritiqueTh:
                "Arbiter กำลังตรวจสอบความสอดคล้องกับเป้าหมายหลัก PIM-Core (E = 0.238)...",
              iteration: 3,
              resonanceScore: mind.resonance,
              dynamicAlpha: mind.dynAlpha,
              logicEnergy: 0.238,
            }));
          }

          if (ws.stage === 3) {
            coreFlashRef.current = 2.4;
            triggerShockwaveFnRef.current?.(0, 0, 0, true);
            setCoreMindSnapshot((prev) => ({
              ...prev,
              arbiterCritiqueEn: mind.arbEn,
              arbiterCritiqueTh: mind.arbTh,
              iteration: 5,
              logicEnergy: mind.finalEnergy,
            }));
          }

          const list = stageCurves[ws.stage];
          for (let i = 0; i < list.length; i++) {
            const c = tier1Curves[list[i]];
            if (Math.random() < 0.78) {
              c.surgeActive = true;
              c.detonated = false;
              c.rawT = -Math.random() * 0.14;
              c.speed = 0.82 + Math.random() * 0.24;
              c.hdrPower = 1.65;
              c.isOverdrive = true;
              c.lastSparkT = 0;
            }
          }
        }, ws.delay);
        overdriveTimersRef.current.push(timerId);
      });

      const finishTimer = window.setTimeout(() => {
        const p2Node = nodes[buckets["phase-2"][0]];
        if (p2Node) {
          p2Node.flash = 3.8;
          triggerShockwaveFnRef.current?.(p2Node.x, p2Node.y, p2Node.z, true);
        }
        setCoreMindSnapshot((prev) => ({
          ...prev,
          state: "CONVERGED",
          brocaPreviewEn: mind.brocaEn,
          brocaPreviewTh: mind.brocaTh,
          logicEnergy: mind.finalEnergy,
        }));
        setProbeStatus("PHASE 02 [ACTIVE] ENERGIZED // MIND STREAM CONVERGED");
      }, 2120);
      overdriveTimersRef.current.push(finishTimer);
    },
    [buckets, nodes, tier1Curves]
  );

  const handleProbeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = probeInput.trim();
    triggerOverdriveCascade(text || "COGNITIVE_PROBE");
    setProbeInput("");
  };

  // Listen for RAPHAEL // LINK chat widget pulses to fire 3D HDR Plasma Shockwave
  useEffect(() => {
    const onChatPulse = (evt: Event) => {
      const customEvt = evt as CustomEvent<RaphaelCortexPulseDetail>;
      const msg = customEvt.detail?.message?.trim() || "CHAT_LINK_PULSE";
      triggerOverdriveCascade(msg);
    };
    window.addEventListener(RAPHAEL_CORTEX_PULSE_EVENT, onChatPulse);
    return () => {
      window.removeEventListener(RAPHAEL_CORTEX_PULSE_EVENT, onChatPulse);
    };
  }, [triggerOverdriveCascade]);

  // Periodically sync live active surge count into Raphael Core Console ONLY when Console is open
  useEffect(() => {
    if (!coreConsoleOpen) return;
    const syncActiveCount = () => {
      let active = 0;
      for (let i = 0; i < tier1Curves.length; i++) {
        if (tier1Curves[i].surgeActive) active++;
      }
      setCoreMindSnapshot((prev) =>
        prev.activeSurgeCount === active
          ? prev
          : { ...prev, activeSurgeCount: active }
      );
    };
    syncActiveCount();
    const id = window.setInterval(syncActiveCount, 380);
    return () => window.clearInterval(id);
  }, [coreConsoleOpen, tier1Curves]);

  // ===========================================================================
  // THREE.JS WEBGL 3D ENGINE (3-TIER 4,200+ TRACTS + L6-L8 + CLICKABLE CORE)
  // ===========================================================================
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let width = container.clientWidth || window.innerWidth;
    let height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#050505");
    scene.fog = new THREE.FogExp2("#050505", 0.00098);

    const camera = new THREE.PerspectiveCamera(48, width / height, 2, 2900);
    camera.position.set(...OVERVIEW_CAM.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    const initialDpr = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(initialDpr);
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    container.appendChild(renderer.domElement);

    const composer = new EffectComposer(renderer);
    composer.setPixelRatio(initialDpr);
    composer.addPass(new RenderPass(scene, camera));

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      0.56,
      0.46,
      0.82
    );
    composer.addPass(bloomPass);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...OVERVIEW_CAM.target);
    controls.enableDamping = true;
    controls.dampingFactor = 0.055;
    controls.minDistance = 46;
    controls.maxDistance = 1100;
    controls.autoRotate = autoRotateRef.current;
    controls.autoRotateSpeed = 0.36;

    const onControlsStart = () => {
      flyTargetRef.current.active = false;
    };
    controls.addEventListener("start", onControlsStart);

    // 1. Ambient 3D Latent Dust (640 silver-gray motes) + Far Cosmic Stars
    const latentDustBase = new Float32Array(LATENT_DUST_COUNT * 3);
    const latentDustPos = new Float32Array(LATENT_DUST_COUNT * 3);
    const latentDustPhase = new Float32Array(LATENT_DUST_COUNT);
    for (let i = 0; i < LATENT_DUST_COUNT; i++) {
      const bx = (Math.random() - 0.5) * 1020;
      const by = (Math.random() - 0.5) * 520;
      const bz = (Math.random() - 0.5) * 680;
      latentDustBase[i * 3] = bx;
      latentDustBase[i * 3 + 1] = by;
      latentDustBase[i * 3 + 2] = bz;
      latentDustPos[i * 3] = bx;
      latentDustPos[i * 3 + 1] = by;
      latentDustPos[i * 3 + 2] = bz;
      latentDustPhase[i] = Math.random() * Math.PI * 2;
    }
    const latentDustGeo = new THREE.BufferGeometry();
    const latentDustPosAttr = new THREE.BufferAttribute(latentDustPos, 3);
    latentDustPosAttr.setUsage(THREE.DynamicDrawUsage);
    latentDustGeo.setAttribute("position", latentDustPosAttr);

    const dustCanvas = document.createElement("canvas");
    dustCanvas.width = 32;
    dustCanvas.height = 32;
    const dCtx = dustCanvas.getContext("2d");
    if (dCtx) {
      const g = dCtx.createRadialGradient(16, 16, 0, 16, 16, 16);
      g.addColorStop(0, "rgba(228, 232, 240, 1)");
      g.addColorStop(0.45, "rgba(180, 186, 198, 0.55)");
      g.addColorStop(1, "rgba(161, 161, 170, 0)");
      dCtx.fillStyle = g;
      dCtx.fillRect(0, 0, 32, 32);
    }
    const dustSpriteTex = new THREE.CanvasTexture(dustCanvas);

    const latentDustMat = new THREE.PointsMaterial({
      color: 0xd4d4d8,
      map: dustSpriteTex,
      size: 3.4,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      sizeAttenuation: true,
    });
    const latentDustMesh = new THREE.Points(latentDustGeo, latentDustMat);
    scene.add(latentDustMesh);

    const farDustCount = 1100;
    const farDustPos = new Float32Array(farDustCount * 3);
    for (let i = 0; i < farDustCount; i++) {
      farDustPos[i * 3] = (Math.random() - 0.5) * 2200;
      farDustPos[i * 3 + 1] = (Math.random() - 0.5) * 1300;
      farDustPos[i * 3 + 2] = (Math.random() - 0.5) * 1800;
    }
    const farDustGeo = new THREE.BufferGeometry();
    farDustGeo.setAttribute("position", new THREE.BufferAttribute(farDustPos, 3));
    const farDustMat = new THREE.PointsMaterial({
      color: 0x52525b,
      size: 1.25,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
    });
    const farDustMesh = new THREE.Points(farDustGeo, farDustMat);
    scene.add(farDustMesh);

    // 2. RAPHAEL CENTRAL CORE AT (0, 0, 0) + INVISIBLE RAYCAST HIT-SPHERE!
    const coreGroup = new THREE.Group();
    coreGroup.position.set(0, 0, 0);
    scene.add(coreGroup);

    // Invisible Hit-Sphere so hovering/clicking the Central Core is effortless!
    const coreHitGeo = new THREE.SphereGeometry(34, 16, 16);
    const coreHitMat = new THREE.MeshBasicMaterial({
      visible: false,
    });
    const coreHitSphere = new THREE.Mesh(coreHitGeo, coreHitMat);
    coreGroup.add(coreHitSphere);

    const coreSphereGeo = new THREE.SphereGeometry(4.6, 24, 24);
    const coreSphereMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.32, 1.42, 1.65),
      transparent: true,
      opacity: 0.88,
      toneMapped: false,
    });
    const coreSphere = new THREE.Mesh(coreSphereGeo, coreSphereMat);
    coreGroup.add(coreSphere);

    const innerGeoShellGeo = new THREE.IcosahedronGeometry(11.2, 1);
    const innerGeoShellMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.15, 1.24, 1.42),
      wireframe: true,
      transparent: true,
      opacity: 0.62,
      toneMapped: false,
    });
    const innerGeoShell = new THREE.Mesh(innerGeoShellGeo, innerGeoShellMat);
    coreGroup.add(innerGeoShell);

    const coreCageGeo = new THREE.IcosahedronGeometry(21.5, 2);
    const coreCageMat = new THREE.MeshBasicMaterial({
      color: 0xd4d4d8,
      wireframe: true,
      transparent: true,
      opacity: 0.24,
    });
    const coreCage = new THREE.Mesh(coreCageGeo, coreCageMat);
    coreGroup.add(coreCage);

    const innerRingAGeo = new THREE.TorusGeometry(15.2, 0.36, 10, 72);
    const innerRingAMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.55, 1.7, 2.05),
      transparent: true,
      opacity: 0.8,
      toneMapped: false,
    });
    const innerRingA = new THREE.Mesh(innerRingAGeo, innerRingAMat);
    innerRingA.rotation.x = Math.PI * 0.28;
    coreGroup.add(innerRingA);

    const innerRingBGeo = new THREE.TorusGeometry(25.5, 0.34, 10, 80);
    const innerRingBMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.35, 1.48, 1.78),
      transparent: true,
      opacity: 0.65,
      toneMapped: false,
    });
    const innerRingB = new THREE.Mesh(innerRingBGeo, innerRingBMat);
    innerRingB.rotation.y = Math.PI * 0.32;
    coreGroup.add(innerRingB);

    const gyro1Geo = new THREE.TorusGeometry(36, 0.4, 10, 88);
    const gyro1Mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.22, 1.32, 1.55),
      transparent: true,
      opacity: 0.52,
      toneMapped: false,
    });
    const gyro1 = new THREE.Mesh(gyro1Geo, gyro1Mat);
    coreGroup.add(gyro1);

    const gyro2Geo = new THREE.TorusGeometry(52, 0.36, 10, 96);
    const gyro2Mat = new THREE.MeshBasicMaterial({
      color: 0xa1a1aa,
      transparent: true,
      opacity: 0.32,
    });
    const gyro2 = new THREE.Mesh(gyro2Geo, gyro2Mat);
    gyro2.rotation.x = Math.PI * 0.38;
    coreGroup.add(gyro2);

    const gyro3Geo = new THREE.TorusGeometry(69, 0.32, 8, 96);
    const gyro3Mat = new THREE.MeshBasicMaterial({
      color: 0x71717a,
      transparent: true,
      opacity: 0.2,
    });
    const gyro3 = new THREE.Mesh(gyro3Geo, gyro3Mat);
    gyro3.rotation.y = Math.PI * 0.42;
    coreGroup.add(gyro3);

    // 3. Dormant Holographic Structural Scaffolds for L6 (Top), L7 (Bottom), L8 (Right Ring)
    const blueprintDisposablesGeo: THREE.BufferGeometry[] = [];
    const blueprintDisposablesMat: THREE.Material[] = [];

    // L8 Action Cortex Holographic Wireframe Hoop
    const l8RingGeo = new THREE.TorusGeometry(84, 0.32, 6, 72);
    const l8RingMat = new THREE.MeshBasicMaterial({
      color: 0x71717a,
      transparent: true,
      opacity: 0.16,
    });
    const l8RingMesh = new THREE.Mesh(l8RingGeo, l8RingMat);
    l8RingMesh.position.set(222, 0, 0);
    l8RingMesh.rotation.y = Math.PI * 0.5;
    scene.add(l8RingMesh);
    blueprintDisposablesGeo.push(l8RingGeo);
    blueprintDisposablesMat.push(l8RingMat);

    // L6 & L7 Delicate Holographic Canopy Lattice Lines
    const holoLatticeVerts: number[] = [];
    for (const key of ["l6-broca", "l7-sas", "l8-action"] as const) {
      const list = buckets[key];
      for (let i = 0; i < list.length; i++) {
        const a = nodes[list[i]];
        // Connect nearest 2 neighbors inside each dormant cluster
        const near = list
          .filter((id) => id !== list[i])
          .map((id) => {
            const b = nodes[id];
            return {
              id,
              d: (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2,
            };
          })
          .sort((p, q) => p.d - q.d);
        for (let k = 0; k < 2; k++) {
          const b = nodes[near[k].id];
          holoLatticeVerts.push(a.x, a.y, a.z, b.x, b.y, b.z);
        }
      }
    }
    const holoLatticeGeo = new THREE.BufferGeometry();
    holoLatticeGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(holoLatticeVerts, 3)
    );
    const holoLatticeMat = new THREE.LineBasicMaterial({
      color: 0xa1a1aa,
      transparent: true,
      opacity: 0.11,
      depthWrite: false,
    });
    const holoLatticeLines = new THREE.LineSegments(
      holoLatticeGeo,
      holoLatticeMat
    );
    scene.add(holoLatticeLines);
    blueprintDisposablesGeo.push(holoLatticeGeo);
    blueprintDisposablesMat.push(holoLatticeMat);

    // 4. Five 3D Destination Phase Beacons (P1–P2 Solid Luminous, P3–P5 Graduated Holographic Wireframe!)
    const phaseGroups: THREE.Group[] = [];
    const phaseKeys: Array<
      "phase-1" | "phase-2" | "phase-3" | "phase-4" | "phase-5"
    > = ["phase-1", "phase-2", "phase-3", "phase-4", "phase-5"];

    phaseKeys.forEach((pKey, idx) => {
      const pn = nodes[buckets[pKey][0]];
      const grp = new THREE.Group();
      grp.position.set(pn.x, pn.y, pn.z);

      const isP1 = idx === 0;
      const isP2 = idx === 1;
      const isSolid = isP1 || isP2;
      // Graduated holographic opacity for P3 (0.48) -> P4 (0.32) -> P5 (0.20)
      const holoOpacity = idx === 2 ? 0.5 : idx === 3 ? 0.34 : 0.22;

      const coreGeo = isP2
        ? new THREE.SphereGeometry(7.2, 24, 24)
        : isP1
        ? new THREE.SphereGeometry(5.6, 20, 20)
        : new THREE.IcosahedronGeometry(6.2 - idx * 0.35, 1);

      const coreMat = new THREE.MeshBasicMaterial({
        color: isP2
          ? new THREE.Color(2.35, 2.55, 3.05) // Bright HDR active energy sphere!
          : isP1
          ? new THREE.Color(0.92, 0.95, 1.02) // Luminous completed sphere
          : new THREE.Color(0.75, 0.78, 0.86),
        wireframe: !isSolid,
        transparent: !isSolid,
        opacity: isSolid ? 1.0 : holoOpacity,
        toneMapped: !isP2,
      });
      grp.add(new THREE.Mesh(coreGeo, coreMat));

      const ringGeo = new THREE.TorusGeometry(
        isP2 ? 14.2 : 10.5 - idx * 0.4,
        0.34,
        8,
        48
      );
      const ringMat = new THREE.MeshBasicMaterial({
        color: isP2
          ? new THREE.Color(1.65, 1.8, 2.15)
          : new THREE.Color(0.6, 0.62, 0.68),
        transparent: true,
        opacity: isP2 ? 0.78 : isP1 ? 0.45 : holoOpacity * 0.7,
        toneMapped: !isP2,
      });
      const rMesh = new THREE.Mesh(ringGeo, ringMat);
      rMesh.rotation.y = Math.PI * 0.45;
      grp.add(rMesh);

      blueprintDisposablesGeo.push(coreGeo, ringGeo);
      blueprintDisposablesMat.push(coreMat, ringMat);
      phaseGroups.push(grp);
      scene.add(grp);
    });

    // 5. InstancedMesh A: Online Layer Neurons (L1..L5: 320 crisp spheres)
    const onlineIndices = nodes
      .filter((n) => !n.isDormant && n.layerIndex <= 4)
      .map((n) => n.index);
    const dormantIndices = nodes
      .filter((n) => n.isDormant && n.layerIndex >= 6)
      .map((n) => n.index);

    const onlineGeo = new THREE.SphereGeometry(1, 12, 12);
    const onlineMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      toneMapped: false,
    });
    const onlineInstanced = new THREE.InstancedMesh(
      onlineGeo,
      onlineMat,
      onlineIndices.length
    );
    onlineInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();
    onlineIndices.forEach((nIdx, slot) => {
      const n = nodes[nIdx];
      dummy.position.set(n.x, n.y, n.z);
      dummy.scale.setScalar(n.radius);
      dummy.updateMatrix();
      onlineInstanced.setMatrixAt(slot, dummy.matrix);
      tmpColor.setRGB(n.baseLum, n.baseLum, n.baseLum * 1.05);
      onlineInstanced.setColorAt(slot, tmpColor);
    });
    if (onlineInstanced.instanceColor) {
      onlineInstanced.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    scene.add(onlineInstanced);

    // InstancedMesh B: Dormant Wireframe / Holographic Neurons (L6, L7, L8: 112 wireframe octahedra)
    const dormantGeo = new THREE.OctahedronGeometry(1.55, 0);
    const dormantMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      wireframe: true,
      transparent: true,
      opacity: 0.42,
    });
    const dormantInstanced = new THREE.InstancedMesh(
      dormantGeo,
      dormantMat,
      dormantIndices.length
    );
    dormantIndices.forEach((nIdx, slot) => {
      const n = nodes[nIdx];
      dummy.position.set(n.x, n.y, n.z);
      dummy.scale.setScalar(n.radius);
      dummy.updateMatrix();
      dormantInstanced.setMatrixAt(slot, dummy.matrix);
      tmpColor.setRGB(0.62, 0.65, 0.72);
      dormantInstanced.setColorAt(slot, tmpColor);
    });
    if (dormantInstanced.instanceColor) {
      dormantInstanced.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    scene.add(dormantInstanced);

    // 6. Helper to build BufferGeometry LineSegments for each of the 3 Volumetric Tract Tiers!
    const buildTierLineMesh = (
      curveList: Array<{
        fromModule: ConcreteModuleKey;
        toModule: ConcreteModuleKey;
        points: THREE.Vector3[];
      }>,
      segsPerCurve: number,
      opacity: number
    ) => {
      const totalSegs = curveList.length * segsPerCurve;
      const posArr = new Float32Array(totalSegs * 6);
      const colArr = new Float32Array(totalSegs * 6);
      let ptr = 0;
      for (let i = 0; i < curveList.length; i++) {
        const pts = curveList[i].points;
        for (let s = 0; s < segsPerCurve; s++) {
          const b = ptr * 6;
          posArr[b] = pts[s].x;
          posArr[b + 1] = pts[s].y;
          posArr[b + 2] = pts[s].z;
          posArr[b + 3] = pts[s + 1].x;
          posArr[b + 4] = pts[s + 1].y;
          posArr[b + 5] = pts[s + 1].z;
          for (let k = 0; k < 6; k++) colArr[b + k] = 1.0;
          ptr++;
        }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
      const colAttr = new THREE.BufferAttribute(colArr, 3);
      colAttr.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute("color", colAttr);

      const mat = new THREE.LineBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity,
        depthWrite: false,
      });
      const mesh = new THREE.LineSegments(geo, mat);
      scene.add(mesh);
      return { geo, mat, colArr, colAttr, segsPerCurve };
    };

    // Tier 1: Primary HDR Tracks (~500 tracts, opacity: 0.155 inside 0.14 - 0.18)
    const tier1Render = buildTierLineMesh(tier1Curves, CURVE_SEGMENTS, 0.155);
    // Tier 2: Secondary Structural Web (~1,520 wide-flaring tracts, opacity: 0.088 inside 0.07 - 0.11)
    const tier2Render = buildTierLineMesh(tier2Filaments, TIER2_SEGMENTS, 0.088);
    // Tier 3: Outer Silk Halo & Blueprint Bridges (~2,180 fine filaments, opacity: 0.038 inside 0.03 - 0.05)
    const tier3Render = buildTierLineMesh(tier3Filaments, TIER3_SEGMENTS, 0.038);

    // 7. Custom GLSL Volumetric HDR Plasma Ribbon Mesh along Tier 1 Tracks
    const vertsPerCurve = CURVE_PTS * 2;
    const totalRibbonVerts = tier1Curves.length * vertsPerCurve;
    const totalRibbonIndices = tier1Curves.length * CURVE_SEGMENTS * 6;

    const ribPos = new Float32Array(totalRibbonVerts * 3);
    const ribTan = new Float32Array(totalRibbonVerts * 3);
    const ribU = new Float32Array(totalRibbonVerts);
    const ribSide = new Float32Array(totalRibbonVerts);
    const ribHead = new Float32Array(totalRibbonVerts);
    const ribPower = new Float32Array(totalRibbonVerts);
    const ribIndices = new Uint32Array(totalRibbonIndices);

    let vCursor = 0;
    let iCursor = 0;

    for (let c = 0; c < tier1Curves.length; c++) {
      const curve = tier1Curves[c];
      const baseVertex = vCursor;

      for (let p = 0; p < CURVE_PTS; p++) {
        const pt = curve.points[p];
        const tan = curve.tangents[p];
        const uVal = p / CURVE_SEGMENTS;

        for (let s = 0; s < 2; s++) {
          const sideVal = s === 0 ? -1.0 : 1.0;
          const p3 = vCursor * 3;
          ribPos[p3] = pt.x;
          ribPos[p3 + 1] = pt.y;
          ribPos[p3 + 2] = pt.z;

          ribTan[p3] = tan.x;
          ribTan[p3 + 1] = tan.y;
          ribTan[p3 + 2] = tan.z;

          ribU[vCursor] = uVal;
          ribSide[vCursor] = sideVal;
          ribHead[vCursor] = -1.0;
          ribPower[vCursor] = 0.0;
          vCursor++;
        }
      }

      for (let seg = 0; seg < CURVE_SEGMENTS; seg++) {
        const r0 = baseVertex + seg * 2;
        const r1 = r0 + 1;
        const r2 = r0 + 2;
        const r3 = r0 + 3;
        ribIndices[iCursor++] = r0;
        ribIndices[iCursor++] = r1;
        ribIndices[iCursor++] = r2;
        ribIndices[iCursor++] = r1;
        ribIndices[iCursor++] = r3;
        ribIndices[iCursor++] = r2;
      }
    }

    const ribbonGeo = new THREE.BufferGeometry();
    ribbonGeo.setAttribute("position", new THREE.BufferAttribute(ribPos, 3));
    ribbonGeo.setAttribute("aTangent", new THREE.BufferAttribute(ribTan, 3));
    ribbonGeo.setAttribute("aU", new THREE.BufferAttribute(ribU, 1));
    ribbonGeo.setAttribute("aSide", new THREE.BufferAttribute(ribSide, 1));
    const ribHeadAttr = new THREE.BufferAttribute(ribHead, 1);
    const ribPowerAttr = new THREE.BufferAttribute(ribPower, 1);
    ribHeadAttr.setUsage(THREE.DynamicDrawUsage);
    ribPowerAttr.setUsage(THREE.DynamicDrawUsage);
    ribbonGeo.setAttribute("aHead", ribHeadAttr);
    ribbonGeo.setAttribute("aPower", ribPowerAttr);
    ribbonGeo.setIndex(new THREE.BufferAttribute(ribIndices, 1));

    const ribbonMat = new THREE.ShaderMaterial({
      vertexShader: PLASMA_RIBBON_VERT,
      fragmentShader: PLASMA_RIBBON_FRAG,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    const plasmaRibbonMesh = new THREE.Mesh(ribbonGeo, ribbonMat);
    plasmaRibbonMesh.frustumCulled = false;
    scene.add(plasmaRibbonMesh);

    // 8. Trailing HDR Micro-Sparks Pool
    const sparks: MicroSpark[] = Array.from({ length: SPARK_POOL_SIZE }, () => ({
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 0.45,
      size: 2.2,
      hdr: 1.0,
    }));
    let sparkCursor = 0;

    const sparkPosArr = new Float32Array(SPARK_POOL_SIZE * 3);
    const sparkSizeArr = new Float32Array(SPARK_POOL_SIZE);
    const sparkAlphaArr = new Float32Array(SPARK_POOL_SIZE);

    const sparkGeo = new THREE.BufferGeometry();
    const sPosAttr = new THREE.BufferAttribute(sparkPosArr, 3);
    const sSizeAttr = new THREE.BufferAttribute(sparkSizeArr, 1);
    const sAlphaAttr = new THREE.BufferAttribute(sparkAlphaArr, 1);
    sPosAttr.setUsage(THREE.DynamicDrawUsage);
    sSizeAttr.setUsage(THREE.DynamicDrawUsage);
    sAlphaAttr.setUsage(THREE.DynamicDrawUsage);
    sparkGeo.setAttribute("position", sPosAttr);
    sparkGeo.setAttribute("aSize", sSizeAttr);
    sparkGeo.setAttribute("aAlpha", sAlphaAttr);

    const sparkMat = new THREE.ShaderMaterial({
      vertexShader: SPARK_VERT,
      fragmentShader: SPARK_FRAG,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      toneMapped: false,
    });
    const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    sparkPoints.frustumCulled = false;
    scene.add(sparkPoints);

    // 9. Expanding 3D Shockwave Ring Pool
    const shockUnitGeo = new THREE.RingGeometry(0.84, 1.0, 48);
    const shockMeshes: THREE.Mesh[] = [];
    const shockMaterials: THREE.MeshBasicMaterial[] = [];
    const shockStates: Shockwave3D[] = [];

    for (let i = 0; i < SHOCKWAVE_POOL_SIZE; i++) {
      const smat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(3.0, 3.45, 4.35),
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      });
      const smesh = new THREE.Mesh(shockUnitGeo, smat);
      smesh.visible = false;
      scene.add(smesh);
      shockMeshes.push(smesh);
      shockMaterials.push(smat);
      shockStates.push({
        active: false,
        meshIdx: i,
        life: 0,
        maxLife: 0.65,
        startScale: 2,
        endScale: 16,
        peakOpacity: 0.85,
      });
    }

    let shockCursor = 0;
    const spawnShockwave3D = (
      x: number,
      y: number,
      z: number,
      big = false
    ) => {
      const idx = shockCursor++ % SHOCKWAVE_POOL_SIZE;
      const st = shockStates[idx];
      const mesh = shockMeshes[idx];
      st.active = true;
      st.life = 0;
      st.maxLife = big ? 1.05 : 0.58;
      st.startScale = big ? 10 : 2.2;
      st.endScale = big ? 92 : 14.5;
      st.peakOpacity = big ? 0.95 : 0.72;
      mesh.position.set(x, y, z);
      mesh.lookAt(camera.position);
      mesh.rotateX((Math.random() - 0.5) * 0.55);
      mesh.rotateY((Math.random() - 0.5) * 0.55);
      mesh.scale.setScalar(st.startScale);
      mesh.visible = true;
    };
    triggerShockwaveFnRef.current = spawnShockwave3D;

    const stage0Curves = tier1Curves.filter((c) => c.stage === 0);
    for (let i = 0; i < 16; i++) {
      const c = stage0Curves[Math.floor(Math.random() * stage0Curves.length)];
      if (c) {
        c.surgeActive = true;
        c.detonated = false;
        c.rawT = Math.random() * 0.8;
        c.speed = 0.52 + Math.random() * 0.22;
        c.hdrPower = 1.05;
        c.isOverdrive = false;
      }
    }

    // 10. THREE.Raycaster: Hover & Click Central Raphael Core + Click Neurons!
    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();
    let pDownX = 0;
    let pDownY = 0;

    const updateNDC = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNDC.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNDC.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerMove = (e: PointerEvent) => {
      updateNDC(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNDC, camera);
      const coreHits = raycaster.intersectObject(coreHitSphere, false);
      const isOverCore = coreHits.length > 0;
      if (isOverCore !== hoveringCoreRef.current) {
        hoveringCoreRef.current = isOverCore;
        setHoveringCore(isOverCore);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      pDownX = e.clientX;
      pDownY = e.clientY;
    };

    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - pDownX, e.clientY - pDownY) > 5) return;
      updateNDC(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNDC, camera);

      // Priority 1: Central Raphael Core Sphere -> Open RAPHAEL CORE CONSOLE!
      const coreHits = raycaster.intersectObject(coreHitSphere, false);
      if (coreHits.length > 0) {
        openRaphaelCoreConsole();
        return;
      }

      // Priority 2: Individual Online or Dormant Neurons
      const onlineHits = raycaster.intersectObject(onlineInstanced, false);
      if (onlineHits.length > 0 && onlineHits[0].instanceId !== undefined) {
        const hitNode = nodes[onlineIndices[onlineHits[0].instanceId]];
        if (hitNode) {
          hitNode.flash = 3.2;
          spawnShockwave3D(hitNode.x, hitNode.y, hitNode.z, false);
          setSelectedNeuronId(hitNode.id);
          if (hitNode.module === "dsl") {
            openRaphaelCoreConsole();
          } else {
            focusOnModule(hitNode.module);
          }
          return;
        }
      }

      const dormantHits = raycaster.intersectObject(dormantInstanced, false);
      if (dormantHits.length > 0 && dormantHits[0].instanceId !== undefined) {
        const hitNode = nodes[dormantIndices[dormantHits[0].instanceId]];
        if (hitNode) {
          setSelectedNeuronId(hitNode.id);
          focusOnModule(hitNode.module);
        }
      }
    };

    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointerup", onPointerUp);

    const handleResize = () => {
      if (!container) return;
      width = container.clientWidth || window.innerWidth;
      height = container.clientHeight || window.innerHeight;
      const nextDpr = Math.min(window.devicePixelRatio || 1, 2);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(nextDpr);
      renderer.setSize(width, height);
      composer.setPixelRatio(nextDpr);
      // composer.setSize automatically resizes all passes (including bloomPass) at full effective DPR
      composer.setSize(width, height);
    };
    window.addEventListener("resize", handleResize);

    // Gracefully pause animation loop if WebGL context is lost (e.g. backgrounded iPadOS tab)
    let animId = 0;
    let contextLost = false;
    const onWebglContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
      window.cancelAnimationFrame(animId);
    };
    renderer.domElement.addEventListener(
      "webglcontextlost",
      onWebglContextLost,
      false
    );

    // =========================================================================
    // 60FPS MASTER RENDER LOOP
    // =========================================================================
    let lastTime = performance.now();
    let waveTimer = 0;
    let prevFocusMod: ModuleKey | "__init__" = "__init__";

    const projAnchor = new THREE.Vector3();
    const projCallout = new THREE.Vector3();
    const camDiff = new THREE.Vector3();

    const applyTierFocusColors = (
      curveList: Array<{
        fromModule: ConcreteModuleKey;
        toModule: ConcreteModuleKey;
      }>,
      tierObj: {
        colArr: Float32Array;
        colAttr: THREE.BufferAttribute;
        segsPerCurve: number;
      },
      focusedMod: ModuleKey,
      highlightLum: number
    ) => {
      let ptr = 0;
      for (let i = 0; i < curveList.length; i++) {
        const cv = curveList[i];
        const linked =
          focusedMod === "overview" ||
          cv.fromModule === focusedMod ||
          cv.toModule === focusedMod;
        const lum =
          focusedMod === "overview" ? 1.0 : linked ? highlightLum : 0.22;
        for (let s = 0; s < tierObj.segsPerCurve; s++) {
          const b = ptr * 6;
          for (let k = 0; k < 6; k++) tierObj.colArr[b + k] = lum;
          ptr++;
        }
      }
      tierObj.colAttr.needsUpdate = true;
    };

    const animate = (now: number) => {
      if (contextLost) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      const tSec = now * 0.001;
      lastTime = now;

      const focusedMod = activeModuleRef.current;

      // Update Focus Dimming across ALL 3 Volumetric Tract Tiers + Dormant Neurons when focus changes!
      if (focusedMod !== prevFocusMod) {
        prevFocusMod = focusedMod;
        applyTierFocusColors(tier1Curves, tier1Render, focusedMod, 2.8);
        applyTierFocusColors(tier2Filaments, tier2Render, focusedMod, 2.4);
        applyTierFocusColors(tier3Filaments, tier3Render, focusedMod, 3.2);

        dormantIndices.forEach((nIdx, slot) => {
          const n = nodes[nIdx];
          const isFoc = focusedMod === n.module;
          const lum =
            focusedMod === "overview" ? 0.62 : isFoc ? 1.45 : 0.18;
          tmpColor.setRGB(lum * 0.94, lum * 0.98, lum * 1.08);
          dormantInstanced.setColorAt(slot, tmpColor);
        });
        if (dormantInstanced.instanceColor) {
          dormantInstanced.instanceColor.needsUpdate = true;
        }
      }

      // 1. Rhythmic Cascading Wave Generator
      waveTimer += dt;
      if (waveTimer >= 1.15) {
        waveTimer = 0;
        const waveAngle = ((tSec * 0.85) % (Math.PI * 2)) - Math.PI;
        for (let i = 0; i < stage0Curves.length; i++) {
          const cv = stage0Curves[i];
          if (cv.surgeActive) continue;
          const sn = nodes[cv.from];
          const nAng = Math.atan2(sn.z, sn.y);
          const diff = Math.abs(
            Math.atan2(Math.sin(nAng - waveAngle), Math.cos(nAng - waveAngle))
          );
          if (diff < 0.72 && Math.random() < 0.52) {
            cv.surgeActive = true;
            cv.detonated = false;
            cv.rawT = -Math.random() * 0.12;
            cv.speed = 0.52 + Math.random() * 0.2;
            cv.hdrPower = 1.08;
            cv.isOverdrive = false;
            cv.lastSparkT = 0;
            sn.flash = Math.max(sn.flash, 1.4);
          }
        }
      }

      // 2. Animate Central Raphael Core + Responsive Hover Pulse on Gyro Rings!
      coreFlashRef.current *= Math.pow(0.12, dt);
      const hoverPulse = hoveringCoreRef.current
        ? 0.35 + Math.sin(tSec * 8.5) * 0.2
        : 0;
      const coreBoost = 1 + coreFlashRef.current * 0.55 + hoverPulse * 0.85;

      innerGeoShell.rotation.y += 0.44 * coreBoost * dt;
      innerGeoShell.rotation.x -= 0.28 * coreBoost * dt;
      coreCage.rotation.y -= 0.26 * dt;
      coreCage.rotation.z += 0.16 * dt;

      innerRingA.rotation.z += 0.72 * coreBoost * dt;
      innerRingA.rotation.y += 0.35 * coreBoost * dt;
      innerRingB.rotation.z -= 0.64 * coreBoost * dt;
      innerRingB.rotation.x -= 0.31 * coreBoost * dt;

      gyro1.rotation.x += 0.46 * coreBoost * dt;
      gyro1.rotation.y += 0.3 * coreBoost * dt;
      gyro2.rotation.y -= 0.38 * coreBoost * dt;
      gyro2.rotation.z += 0.24 * coreBoost * dt;
      gyro3.rotation.x -= 0.2 * dt;
      gyro3.rotation.z -= 0.17 * dt;

      const ringHoverScale = hoveringCoreRef.current
        ? 1 + Math.sin(tSec * 9.0) * 0.06
        : 1;
      innerRingA.scale.setScalar(ringHoverScale);
      innerRingB.scale.setScalar(ringHoverScale);
      gyro1.scale.setScalar(ringHoverScale);

      const coreBreath =
        1 +
        Math.sin(tSec * 2.4) * 0.05 +
        Math.min(0.35, (coreFlashRef.current + hoverPulse) * 0.18);
      coreSphere.scale.setScalar(coreBreath);

      const coreDim =
        focusedMod === "overview" || focusedMod === "dsl" ? 1.0 : 0.32;
      const coreHdr =
        (1.28 + coreFlashRef.current * 0.95 + hoverPulse * 0.65) * coreDim;
      coreSphereMat.color.setRGB(coreHdr * 0.9, coreHdr * 0.96, coreHdr * 1.12);
      innerGeoShellMat.opacity = (0.62 + hoverPulse * 0.3) * coreDim;
      innerRingAMat.opacity = (0.8 + hoverPulse * 0.2) * coreDim;
      innerRingBMat.opacity = 0.65 * coreDim;
      gyro1Mat.opacity = 0.52 * coreDim;
      gyro2Mat.opacity = 0.32 * coreDim;

      // Drift Ambient 3D Latent Dust
      for (let i = 0; i < LATENT_DUST_COUNT; i++) {
        const ph = latentDustPhase[i];
        const i3 = i * 3;
        latentDustPos[i3] =
          latentDustBase[i3] + Math.sin(tSec * 0.32 + ph) * 8.5;
        latentDustPos[i3 + 1] =
          latentDustBase[i3 + 1] + Math.cos(tSec * 0.27 + ph * 1.3) * 7.5;
        latentDustPos[i3 + 2] =
          latentDustBase[i3 + 2] + Math.sin(tSec * 0.24 + ph * 0.7) * 8.5;
      }
      latentDustPosAttr.needsUpdate = true;
      latentDustMesh.rotation.y += 0.004 * dt;
      farDustMesh.rotation.y += 0.006 * dt;

      // Rotate 5 Phase Beacons
      phaseGroups.forEach((grp, idx) => {
        grp.children[0].rotation.y += (idx === 1 ? 0.62 : 0.26) * dt;
        grp.children[0].rotation.x += 0.18 * dt;
        grp.children[1].rotation.z -= (idx === 1 ? 0.78 : 0.28) * dt;
      });

      // 3. Advance HDR Traveling Plasma Ribbons + Micro-Sparks + Impact Detonations
      for (let c = 0; c < tier1Curves.length; c++) {
        const cv = tier1Curves[c];
        const vStart = c * vertsPerCurve;

        if (!cv.surgeActive) {
          if (ribHead[vStart] !== -1.0) {
            for (let k = 0; k < vertsPerCurve; k++) {
              ribHead[vStart + k] = -1.0;
              ribPower[vStart + k] = 0.0;
            }
          }
          continue;
        }

        cv.rawT += cv.speed * dt;

        if (cv.rawT < 0) {
          for (let k = 0; k < vertsPerCurve; k++) {
            ribHead[vStart + k] = -1.0;
          }
          continue;
        }

        if (cv.rawT >= 1.32) {
          cv.surgeActive = false;
          for (let k = 0; k < vertsPerCurve; k++) {
            ribHead[vStart + k] = -1.0;
            ribPower[vStart + k] = 0.0;
          }
          continue;
        }

        const shaderHead =
          cv.rawT <= 1.0
            ? easeSurgeProgress(cv.rawT)
            : 1.0 + (cv.rawT - 1.0) * 1.1;

        if (!cv.detonated && shaderHead >= 1.0) {
          cv.detonated = true;
          const dst = nodes[cv.to];

          dst.flash = Math.min(3.8, dst.flash + (cv.isOverdrive ? 2.4 : 1.75));
          if (dst.module === "dsl") {
            coreFlashRef.current = Math.min(
              2.2,
              coreFlashRef.current + (cv.isOverdrive ? 0.35 : 0.18)
            );
          }

          if (
            cv.isOverdrive
              ? Math.random() < 0.35
              : dst.layerIndex === 5 || Math.random() < 0.42
          ) {
            spawnShockwave3D(
              dst.x,
              dst.y,
              dst.z,
              dst.module === "phase-2" && cv.isOverdrive
            );
          }

          if (!cv.isOverdrive && dst.outCurves.length > 0 && Math.random() < 0.78) {
            const nextCurve =
              tier1Curves[
                dst.outCurves[Math.floor(Math.random() * dst.outCurves.length)]
              ];
            if (nextCurve && !nextCurve.surgeActive) {
              nextCurve.surgeActive = true;
              nextCurve.detonated = false;
              nextCurve.rawT = 0;
              nextCurve.speed = 0.56 + Math.random() * 0.24;
              nextCurve.hdrPower = 1.12;
              nextCurve.isOverdrive = false;
              nextCurve.lastSparkT = 0;
            }
          }
        }

        const isFocusLinked =
          focusedMod === "overview" ||
          cv.fromModule === focusedMod ||
          cv.toModule === focusedMod;
        const effectivePower = cv.hdrPower * (isFocusLinked ? 1.0 : 0.16);

        for (let k = 0; k < vertsPerCurve; k++) {
          ribHead[vStart + k] = shaderHead;
          ribPower[vStart + k] = effectivePower;
        }

        if (
          shaderHead <= 1.0 &&
          isFocusLinked &&
          shaderHead - cv.lastSparkT > 0.085
        ) {
          cv.lastSparkT = shaderHead;
          const sampleIdx = Math.min(
            CURVE_SEGMENTS,
            Math.max(0, Math.floor(shaderHead * CURVE_SEGMENTS))
          );
          const pt = cv.points[sampleIdx];
          const sp = sparks[sparkCursor++ % SPARK_POOL_SIZE];
          sp.active = true;
          sp.x = pt.x + (Math.random() - 0.5) * 2.4;
          sp.y = pt.y + (Math.random() - 0.5) * 2.4;
          sp.z = pt.z + (Math.random() - 0.5) * 2.4;
          sp.vx = (Math.random() - 0.5) * 14;
          sp.vy = (Math.random() - 0.5) * 14;
          sp.vz = (Math.random() - 0.5) * 14;
          sp.life = 0;
          sp.maxLife = 0.34 + Math.random() * 0.28;
          sp.size = cv.isOverdrive ? 3.1 : 2.2;
          sp.hdr = effectivePower;
        }
      }

      ribHeadAttr.needsUpdate = true;
      ribPowerAttr.needsUpdate = true;

      // 4. Update Micro-Sparks
      for (let i = 0; i < SPARK_POOL_SIZE; i++) {
        const sp = sparks[i];
        if (!sp.active) {
          sparkAlphaArr[i] = 0;
          continue;
        }
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sp.active = false;
          sparkAlphaArr[i] = 0;
          continue;
        }
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.z += sp.vz * dt;
        const p3 = i * 3;
        sparkPosArr[p3] = sp.x;
        sparkPosArr[p3 + 1] = sp.y;
        sparkPosArr[p3 + 2] = sp.z;
        sparkSizeArr[i] = sp.size;
        sparkAlphaArr[i] = Math.pow(1 - sp.life / sp.maxLife, 1.6) * sp.hdr;
      }
      sPosAttr.needsUpdate = true;
      sSizeAttr.needsUpdate = true;
      sAlphaAttr.needsUpdate = true;

      // 5. Update Expanding 3D Shockwaves
      for (let i = 0; i < SHOCKWAVE_POOL_SIZE; i++) {
        const st = shockStates[i];
        if (!st.active) continue;
        st.life += dt;
        const mesh = shockMeshes[i];
        const mat = shockMaterials[i];
        if (st.life >= st.maxLife) {
          st.active = false;
          mesh.visible = false;
          mat.opacity = 0;
          continue;
        }
        const u = st.life / st.maxLife;
        const easedScale =
          st.startScale +
          (st.endScale - st.startScale) * (1 - Math.pow(1 - u, 2.4));
        mesh.scale.setScalar(easedScale);
        mat.opacity = st.peakOpacity * Math.pow(1 - u, 1.8);
      }

      // 6. Update Online Neuron InstancedMesh (HDR Flash + Focus Dimming)
      onlineIndices.forEach((nIdx, slot) => {
        const n = nodes[nIdx];
        if (n.flash > 0.005) {
          n.flash *= Math.pow(0.032, dt);
        } else {
          n.flash = 0;
        }

        const isFocusedLayer =
          focusedMod === "overview" || n.module === focusedMod;
        const dimMult =
          focusedMod === "overview" ? 1.0 : isFocusedLayer ? 1.55 : 0.24;

        const scaleMult = 1 + Math.min(0.85, n.flash * 0.34);
        dummy.position.set(n.x, n.y, n.z);
        dummy.scale.setScalar(n.radius * scaleMult);
        dummy.updateMatrix();
        onlineInstanced.setMatrixAt(slot, dummy.matrix);

        const lum =
          n.baseLum * dimMult + n.flash * (isFocusedLayer ? 1.15 : 0.25);
        tmpColor.setRGB(lum * 0.9, lum * 0.96, lum * 1.12);
        onlineInstanced.setColorAt(slot, tmpColor);
      });
      onlineInstanced.instanceMatrix.needsUpdate = true;
      if (onlineInstanced.instanceColor) {
        onlineInstanced.instanceColor.needsUpdate = true;
      }

      // 7. Smooth Camera Fly-To + OrbitControls
      if (flyTargetRef.current.active) {
        const alpha = 1 - Math.pow(0.016, dt);
        camera.position.lerp(flyTargetRef.current.pos, alpha);
        controls.target.lerp(flyTargetRef.current.target, alpha);
        camDiff.copy(camera.position).sub(flyTargetRef.current.pos);
        if (camDiff.lengthSq() < 1.8) {
          flyTargetRef.current.active = false;
        }
      }

      controls.autoRotate =
        autoRotateRef.current && !flyTargetRef.current.active;
      controls.update();

      // 8. Project All 13 3D-Anchored Callout Frames & SVG Leader Lines!
      camera.updateMatrixWorld();
      for (let i = 0; i < MODULE_SPECS.length; i++) {
        const spec = MODULE_SPECS[i];
        const cardEl = calloutCardRefs.current[spec.key];
        const lineEl = leaderLineRefs.current[spec.key];
        const dotEl = anchorDotRefs.current[spec.key];
        if (!cardEl || !lineEl || !dotEl) continue;

        projAnchor.set(...spec.anchor3D).project(camera);
        projCallout.set(...spec.callout3D).project(camera);

        const behindCamera =
          projAnchor.z > 1.0 ||
          projCallout.z > 1.0 ||
          Math.abs(projCallout.x) > 1.25 ||
          Math.abs(projCallout.y) > 1.25;

        if (behindCamera) {
          cardEl.style.opacity = "0";
          cardEl.style.pointerEvents = "none";
          lineEl.style.opacity = "0";
          dotEl.style.opacity = "0";
          continue;
        }

        const ax = (projAnchor.x * 0.5 + 0.5) * width;
        const ay = (-projAnchor.y * 0.5 + 0.5) * height;
        let lx = (projCallout.x * 0.5 + 0.5) * width;
        let ly = (-projCallout.y * 0.5 + 0.5) * height;

        // Safe-zone guard: never overlap the Left Camera Fly-To Menu (x: 0..272px, y: 52..540px)
        if (lx < 368 && ly > 48 && ly < 545) {
          lx = Math.max(368, lx);
        }
        lx = Math.max(120, Math.min(width - 115, lx));
        ly = Math.max(70, Math.min(height - 92, ly));

        const isThisFocused =
          focusedMod === "overview" || focusedMod === spec.key;
        const baseVis = spec.isBlueprint ? 0.76 : 0.94;
        const visOpacity =
          focusedMod === "overview" ? baseVis : isThisFocused ? 1.0 : 0.2;

        cardEl.style.transform = `translate3d(${lx.toFixed(1)}px, ${ly.toFixed(1)}px, 0) translate(-50%, -50%)`;
        cardEl.style.opacity = String(visOpacity);
        cardEl.style.pointerEvents = "auto";

        lineEl.setAttribute("x1", ax.toFixed(1));
        lineEl.setAttribute("y1", ay.toFixed(1));
        lineEl.setAttribute("x2", lx.toFixed(1));
        lineEl.setAttribute("y2", ly.toFixed(1));
        lineEl.style.opacity = String(visOpacity * 0.45);

        dotEl.setAttribute("cx", ax.toFixed(1));
        dotEl.setAttribute("cy", ay.toFixed(1));
        dotEl.style.opacity = String(visOpacity * 0.78);
      }

      composer.render();
      animId = window.requestAnimationFrame(animate);
    };

    animId = window.requestAnimationFrame(animate);

    // =========================================================================
    // FULL WEBGL MEMORY CLEANUP ON UNMOUNT
    // =========================================================================
    return () => {
      window.cancelAnimationFrame(animId);
      overdriveTimersRef.current.forEach((id) => window.clearTimeout(id));
      window.removeEventListener("resize", handleResize);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      controls.removeEventListener("start", onControlsStart);
      controls.dispose();

      latentDustGeo.dispose();
      latentDustMat.dispose();
      dustSpriteTex.dispose();
      farDustGeo.dispose();
      farDustMat.dispose();
      coreHitGeo.dispose();
      coreHitMat.dispose();
      coreSphereGeo.dispose();
      coreSphereMat.dispose();
      innerGeoShellGeo.dispose();
      innerGeoShellMat.dispose();
      coreCageGeo.dispose();
      coreCageMat.dispose();
      innerRingAGeo.dispose();
      innerRingAMat.dispose();
      innerRingBGeo.dispose();
      innerRingBMat.dispose();
      gyro1Geo.dispose();
      gyro1Mat.dispose();
      gyro2Geo.dispose();
      gyro2Mat.dispose();
      gyro3Geo.dispose();
      gyro3Mat.dispose();

      blueprintDisposablesGeo.forEach((g) => g.dispose());
      blueprintDisposablesMat.forEach((m) => m.dispose());

      onlineGeo.dispose();
      onlineMat.dispose();
      onlineInstanced.dispose();
      dormantGeo.dispose();
      dormantMat.dispose();
      dormantInstanced.dispose();

      tier1Render.geo.dispose();
      tier1Render.mat.dispose();
      tier2Render.geo.dispose();
      tier2Render.mat.dispose();
      tier3Render.geo.dispose();
      tier3Render.mat.dispose();

      ribbonGeo.dispose();
      ribbonMat.dispose();
      sparkGeo.dispose();
      sparkMat.dispose();
      shockUnitGeo.dispose();
      shockMaterials.forEach((m) => m.dispose());

      // Release dangling closure ref so scene/camera/meshes are immediately GC-eligible
      triggerShockwaveFnRef.current = null;
      renderer.domElement.removeEventListener(
        "webglcontextlost",
        onWebglContextLost,
        false
      );

      // Explicitly dispose UnrealBloomPass internal high-pass shader + EffectComposer HalfFloat render targets
      (
        bloomPass as UnrealBloomPass & {
          materialHighPassFilter?: THREE.Material;
        }
      ).materialHighPassFilter?.dispose();
      bloomPass.dispose();
      composer.renderTarget1.dispose();
      composer.renderTarget2.dispose();
      composer.dispose();

      scene.clear();
      renderer.renderLists.dispose();
      renderer.dispose();
      // Critical for iPadOS Mobile Safari: immediately release the hardware WebGL context
      // instead of waiting on lazy garbage collection when navigating /cortex <-> /workspace
      renderer.forceContextLoss();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [
    buckets,
    focusOnModule,
    nodes,
    openRaphaelCoreConsole,
    tier1Curves,
    tier2Filaments,
    tier3Filaments,
  ]);

  const currentSpec =
    activeModule !== "overview"
      ? MODULE_SPECS.find((m) => m.key === activeModule) ?? null
      : null;

  const moduleStats = useMemo(() => {
    if (!currentSpec) return null;
    const modNodes = nodes.filter((n) => n.module === currentSpec.key);
    let inCount = 0;
    let outCount = 0;
    const allCurves = [...tier1Curves, ...tier2Filaments, ...tier3Filaments];
    for (const c of allCurves) {
      if (c.toModule === currentSpec.key) inCount++;
      if (c.fromModule === currentSpec.key) outCount++;
    }
    return {
      nodeCount: modNodes.length,
      inCount,
      outCount,
    };
  }, [currentSpec, nodes, tier1Curves, tier2Filaments, tier3Filaments]);

  const onlineNav = MODULE_SPECS.filter((m) => m.group === "online");
  const blueprintNav = MODULE_SPECS.filter((m) => m.group === "blueprint");
  const phaseNav = MODULE_SPECS.filter((m) => m.group === "phase");

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#050505] text-[#F5F5F5] select-none">
      {/* 100vw x 100vh WebGL 3D Viewport (switches cursor to pointer when hovering Central Core!) */}
      <div
        ref={mountRef}
        className={`fixed inset-0 h-full w-full ${
          hoveringCore
            ? "cursor-pointer"
            : "cursor-grab active:cursor-grabbing"
        }`}
      />

      {/* SVG Leader Lines Overlay connecting 3D Anchors -> 3D Callout Frames */}
      <svg
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-10 h-full w-full overflow-visible"
      >
        {MODULE_SPECS.map((spec) => (
          <g key={`leader-${spec.key}`}>
            <line
              ref={(el) => {
                leaderLineRefs.current[spec.key] = el;
              }}
              stroke={spec.isBlueprint ? "#71717A" : "#D4D4D8"}
              strokeWidth="0.8"
              strokeDasharray="2 3"
              opacity="0"
            />
            <circle
              ref={(el) => {
                anchorDotRefs.current[spec.key] = el;
              }}
              r={spec.isBlueprint ? "2.0" : "2.4"}
              fill={spec.isBlueprint ? "#A1A1AA" : "#FFFFFF"}
              opacity="0"
            />
          </g>
        ))}
      </svg>

      {/* 3D-Anchored Monochrome Tech Callout Frames (L1–L8 & P1–P5) */}
      <div className="pointer-events-none fixed inset-0 z-20 overflow-hidden">
        {MODULE_SPECS.map((spec) => {
          const isSelected = activeModule === spec.key;
          const isCore = spec.key === "dsl";
          const isActivePhase = spec.phaseStatus === "ACTIVE";
          const isBlueprint = Boolean(spec.isBlueprint);

          return (
            <button
              key={`callout-${spec.key}`}
              ref={(el) => {
                calloutCardRefs.current[spec.key] = el;
              }}
              type="button"
              onClick={() =>
                isCore ? openRaphaelCoreConsole() : focusOnModule(spec.key)
              }
              className={`group absolute left-0 top-0 px-2.5 py-1 text-left backdrop-blur-md transition-colors duration-200 cursor-pointer ${
                isSelected
                  ? "border border-white bg-black/92"
                  : isCore || isActivePhase
                  ? "border border-white/50 bg-black/82 hover:border-white"
                  : isBlueprint
                  ? "border border-dashed border-white/20 bg-black/68 hover:border-white/55"
                  : "border border-white/20 bg-black/78 hover:border-white/65"
              }`}
              style={{ willChange: "transform, opacity", opacity: 0 }}
            >
              {/* Monochrome Tech Corner Brackets */}
              <span className="pointer-events-none absolute -left-[1px] -top-[1px] h-1.5 w-1.5 border-l border-t border-white/80" />
              <span className="pointer-events-none absolute -right-[1px] -top-[1px] h-1.5 w-1.5 border-r border-t border-white/80" />
              <span className="pointer-events-none absolute -bottom-[1px] -left-[1px] h-1.5 w-1.5 border-b border-l border-white/80" />
              <span className="pointer-events-none absolute -bottom-[1px] -right-[1px] h-1.5 w-1.5 border-b border-r border-white/80" />

              <div
                className={`flex items-center gap-1.5 font-mono text-[9px] font-semibold tracking-[0.13em] whitespace-nowrap ${
                  isBlueprint ? "text-[#D4D4D8]" : "text-white"
                }`}
              >
                {(isCore || isActivePhase) && (
                  <span className="inline-block h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                )}
                <span>{spec.title}</span>
              </div>
              <div className="mt-0.5 font-mono text-[8px] text-[#9A9AA2] whitespace-nowrap">
                {isTh ? spec.subtitleTh : spec.subtitleEn}
              </div>
            </button>
          );
        })}
      </div>

      {/* Top-Left Minimal Floating Header (Displays Exact 3-Tier Volumetric Tract Total!) */}
      <div className="pointer-events-auto fixed left-4 top-4 z-30 flex flex-wrap items-center gap-2 sm:left-6 sm:top-5">
        <Link
          href="/"
          className="inline-flex items-center gap-2 border border-white/20 bg-black/82 px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.16em] text-[#E4E4E7] backdrop-blur-md transition-colors hover:border-white hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{isTh ? "หน้าหลัก" : "Home"}</span>
        </Link>

        <div className="hidden items-center gap-2.5 border border-white/20 bg-black/82 px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.16em] text-[#A1A1AA] backdrop-blur-md md:flex">
          <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
          <span className="text-white">RC-1 VOLUMETRIC CORE</span>
          <span className="text-[#3F3F46]">/</span>
          <span>{nodes.length} NODES</span>
          <span className="text-[#3F3F46]">·</span>
          <span>{totalTractCount.toLocaleString("en-US")} CURVED TRACTS</span>
        </div>
      </div>

      {/* Top-Right Minimal Controls (Core Console Shortcut, Auto-Orbit, Overview, EN/TH) */}
      <div className="pointer-events-auto fixed right-4 top-4 z-30 flex items-center gap-2 sm:right-6 sm:top-5">
        <button
          type="button"
          onClick={openRaphaelCoreConsole}
          className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] backdrop-blur-md transition-colors cursor-pointer ${
            coreConsoleOpen
              ? "border-white bg-white text-[#050505] font-semibold"
              : "border-white/30 bg-black/85 text-white hover:border-white"
          }`}
        >
          <Cpu className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">
            {isTh ? "จิตสำนึกราฟาเอล" : "Raphael Core"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setAutoRotate((v) => !v)}
          title={isTh ? "หมุนกล้องอัตโนมัติ 360°" : "Toggle 360° Auto-Orbit"}
          className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] backdrop-blur-md transition-colors cursor-pointer ${
            autoRotate
              ? "border-white/60 bg-black/85 text-white"
              : "border-white/20 bg-black/80 text-[#8A8A8A] hover:text-white"
          }`}
        >
          <Compass className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">
            {isTh ? "หมุน 360°" : "Auto-Orbit"}
          </span>
        </button>

        <button
          type="button"
          onClick={() => focusOnModule("overview")}
          title={isTh ? "รีเซ็ตมุมมองภาพรวม" : "Reset Overview Camera"}
          className="inline-flex items-center gap-1.5 border border-white/20 bg-black/80 px-2.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[#D4D4D8] backdrop-blur-md transition-colors hover:border-white hover:text-white cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">
            {isTh ? "ภาพรวม" : "Overview"}
          </span>
        </button>

        <div
          className="flex items-center border border-white/20 bg-black/80 p-0.5 font-mono text-[10px] backdrop-blur-md"
          role="group"
          aria-label="Language Switcher"
        >
          <button
            type="button"
            onClick={() => setLocale("en")}
            className={`px-2 py-1 transition-colors cursor-pointer ${
              locale === "en"
                ? "bg-white text-[#050505] font-medium"
                : "text-[#8A8A8A] hover:text-white"
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => setLocale("th")}
            className={`px-2 py-1 transition-colors cursor-pointer ${
              locale === "th"
                ? "bg-white text-[#050505] font-medium"
                : "text-[#8A8A8A] hover:text-white"
            }`}
          >
            TH
          </button>
        </div>
      </div>

      {/* Left Camera Fly-To Navigation Rail (w-60 + smooth scrolling for L1–L8 & P1–P5, zero clipping!) */}
      <nav
        aria-label="3D Neural Layer Camera Navigation"
        className="pointer-events-auto fixed left-4 top-16 z-30 flex max-h-[calc(100vh-156px)] w-60 flex-col gap-0.5 overflow-y-auto border border-white/15 bg-black/82 p-2 backdrop-blur-md sm:left-6"
      >
        <button
          type="button"
          onClick={() => focusOnModule("overview")}
          className={`flex items-center justify-between px-2.5 py-1.5 text-left font-mono text-[10px] tracking-[0.08em] whitespace-nowrap transition-colors cursor-pointer ${
            activeModule === "overview"
              ? "bg-white text-[#050505] font-semibold"
              : "text-[#D4D4D8] hover:bg-white/10 hover:text-white"
          }`}
        >
          <span>{isTh ? "00 · ภาพรวม 360°" : "00 · OVERVIEW 360°"}</span>
          <Eye className="h-3 w-3 shrink-0" />
        </button>

        {/* ONLINE LAYERS (L1 - L5) */}
        <div className="mt-1.5 border-t border-white/10 px-2.5 pt-1.5 pb-0.5 font-mono text-[8.5px] uppercase tracking-[0.18em] text-[#71717A]">
          {isTh ? "แกนสมองออนไลน์ (L1–L5)" : "ONLINE CORE (L1–L5)"}
        </div>
        {onlineNav.map((m) => {
          const selected = activeModule === m.key;
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => focusOnModule(m.key)}
              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-left font-mono text-[10px] tracking-[0.06em] whitespace-nowrap transition-colors cursor-pointer ${
                selected
                  ? "bg-white text-[#050505] font-semibold"
                  : "text-[#E4E4E7] hover:bg-white/10 hover:text-white"
              }`}
            >
              <span>{m.navLabel}</span>
              {m.key === "dsl" && !selected && (
                <Cpu className="h-3 w-3 shrink-0 text-white/80" />
              )}
            </button>
          );
        })}

        {/* BLUEPRINT CORTICES (L6 - L8) */}
        <div className="mt-1.5 border-t border-white/10 px-2.5 pt-1.5 pb-0.5 font-mono text-[8.5px] uppercase tracking-[0.18em] text-[#71717A]">
          {isTh ? "พิมพ์เขียวอนาคต (L6–L8)" : "BLUEPRINT CORTICES (L6–L8)"}
        </div>
        {blueprintNav.map((m) => {
          const selected = activeModule === m.key;
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => focusOnModule(m.key)}
              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-left font-mono text-[10px] tracking-[0.06em] whitespace-nowrap transition-colors cursor-pointer ${
                selected
                  ? "bg-white text-[#050505] font-semibold"
                  : "text-[#A1A1AA] hover:bg-white/10 hover:text-white"
              }`}
            >
              <span>{m.navLabel}</span>
              <span className="text-[8px] opacity-70">◌</span>
            </button>
          );
        })}

        {/* 5-PHASE MASTER BLUEPRINT (P1 - P5) */}
        <div className="mt-1.5 border-t border-white/10 px-2.5 pt-1.5 pb-0.5 font-mono text-[8.5px] uppercase tracking-[0.18em] text-[#71717A]">
          {isTh ? "แผนแม่บท 5 เฟส (P1–P5)" : "5-PHASE ROADMAP (P1–P5)"}
        </div>
        {phaseNav.map((m) => {
          const selected = activeModule === m.key;
          return (
            <button
              key={m.key}
              type="button"
              onClick={() => focusOnModule(m.key)}
              className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-left font-mono text-[10px] tracking-[0.06em] whitespace-nowrap transition-colors cursor-pointer ${
                selected
                  ? "bg-white text-[#050505] font-semibold"
                  : m.phaseStatus === "DONE" || m.phaseStatus === "ACTIVE"
                  ? "text-[#E4E4E7] hover:bg-white/10 hover:text-white"
                  : "text-[#8A8A8A] hover:bg-white/10 hover:text-white"
              }`}
            >
              <span>{m.navLabel}</span>
              {m.phaseStatus === "ACTIVE" && !selected && (
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-white animate-pulse" />
              )}
            </button>
          );
        })}
      </nav>

      {/* RAPHAEL CORE CONSOLE (Opens on clicking 3D Central Core or L4 Label!) */}
      <RaphaelCoreConsole
        open={coreConsoleOpen}
        onClose={() => {
          setCoreConsoleOpen(false);
          focusOnModule("overview");
        }}
        isTh={isTh}
        snapshot={coreMindSnapshot}
      />

      {/* Right Translucent Module & Equation Inspector (for non-core layers L1-L3, L5-L8, P1-P5) */}
      {inspectorOpen && !coreConsoleOpen && currentSpec && moduleStats && (
        <aside className="pointer-events-auto fixed right-4 top-16 z-30 w-76 border border-white/20 bg-black/86 p-4 backdrop-blur-md sm:right-6">
          <div className="flex items-center justify-between border-b border-white/15 pb-2.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#8A8A8A]">
              {isTh ? "ตัวตรวจสอบชั้นประสาท" : "3D LAYER INSPECTOR"}
            </span>
            <button
              type="button"
              onClick={() => {
                setInspectorOpen(false);
                focusOnModule("overview");
              }}
              className="text-[#8A8A8A] transition-colors hover:text-white cursor-pointer"
              aria-label="Close inspector"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-3">
            <div className="flex items-center justify-between gap-2">
              <div className="font-mono text-xs font-semibold tracking-[0.08em] text-white">
                {currentSpec.title}
              </div>
              <span
                className={`shrink-0 border px-1.5 py-0.5 font-mono text-[8.5px] tracking-[0.12em] ${
                  currentSpec.isBlueprint
                    ? "border-dashed border-white/30 text-[#A1A1AA]"
                    : "border-white/50 bg-white/10 text-white"
                }`}
              >
                {currentSpec.statusBadge}
              </span>
            </div>

            <div className="mt-1 font-mono text-[10px] text-[#A1A1AA]">
              {isTh ? currentSpec.subtitleTh : currentSpec.subtitleEn}
            </div>
            <div className="mt-2 inline-block border border-white/20 bg-white/5 px-2 py-0.5 font-mono text-[9px] text-[#D4D4D8]">
              {selectedNeuronId
                ? `NODE: ${selectedNeuronId}`
                : isTh
                ? currentSpec.tagTh
                : currentSpec.tagEn}
            </div>
          </div>

          <div className="mt-3.5 overflow-x-auto border border-white/15 bg-[#050505]/95 p-2.5 font-mono text-[10px] leading-relaxed text-[#E4E4E7]">
            {currentSpec.equation}
          </div>

          <p className="mt-3 text-[11px] leading-relaxed text-[#A1A1AA]">
            {isTh ? currentSpec.descTh : currentSpec.descEn}
          </p>

          <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-white/15 pt-3 font-mono text-[10px]">
            <div>
              <div className="text-[#71717A]">NEURONS</div>
              <div className="mt-0.5 text-white tabular-nums">
                {moduleStats.nodeCount}
              </div>
            </div>
            <div>
              <div className="text-[#71717A]">TRACTS IN</div>
              <div className="mt-0.5 text-white tabular-nums">
                {moduleStats.inCount}
              </div>
            </div>
            <div>
              <div className="text-[#71717A]">TRACTS OUT</div>
              <div className="mt-0.5 text-white tabular-nums">
                {moduleStats.outCount}
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Bottom Translucent Cognitive Probe Bar -> Launches Overdrive & Updates Live Mind Stream */}
      <div className="pointer-events-auto fixed inset-x-4 bottom-4 z-30 mx-auto max-w-2xl sm:bottom-5">
        <form
          onSubmit={handleProbeSubmit}
          className="flex items-center gap-2 border border-white/20 bg-black/85 p-1.5 backdrop-blur-md"
        >
          <button
            type="button"
            onClick={() => triggerOverdriveCascade("")}
            title={
              isTh
                ? "ปล่อยคลื่นพลาสมา Overdrive ซัดผ่านทุกชั้นเข้าสู่แกนกลาง"
                : "Launch HDR Overdrive Plasma Surge Wave"
            }
            className="inline-flex shrink-0 items-center gap-1.5 border border-white/25 bg-[#0D0D10] px-3 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#E4E4E7] transition-colors hover:border-white hover:text-white cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {isTh ? "โอเวอร์ไดรฟ์" : "Overdrive"}
            </span>
          </button>

          <input
            type="text"
            value={probeInput}
            onChange={(e) => setProbeInput(e.target.value)}
            placeholder={
              isTh
                ? "พิมพ์พูดคุยหรือส่งความคิดให้ราฟาเอล (อัปเดต Live Mind Stream + ยิงคลื่น HDR)..."
                : "Send thought to Raphael (updates Live Mind Stream & fires HDR wave)..."
            }
            className="w-full flex-1 bg-transparent px-2.5 py-1.5 font-mono text-xs text-white placeholder-[#71717A] outline-none"
          />

          <button
            type="submit"
            className="inline-flex shrink-0 items-center gap-1.5 border border-white bg-white px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.14em] text-[#050505] font-semibold transition-colors hover:bg-[#E4E4E7] cursor-pointer"
          >
            <Send className="h-3 w-3" />
            <span>{isTh ? "ส่งความคิด" : "Surge"}</span>
          </button>
        </form>

        <div className="mt-1.5 flex items-center justify-between px-1 font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#71717A]">
          <span className="truncate pr-3">{probeStatus}</span>
          <span className="shrink-0">
            {isTh
              ? "คลิกแกนกลาง 3D เพื่อเปิดหน้าต่างความคิดราฟาเอล · ลากหมุน 360°"
              : "CLICK 3D CENTRAL CORE TO INSPECT RAPHAEL MIND · DRAG 360°"}
          </span>
        </div>
      </div>
    </div>
  );
}
