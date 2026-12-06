import type { DataStreamId, PipelinePhase, SpatialNodeId } from "./useCortexEngine";

export const OVERVIEW_CAMERA = {
  pos: [0, 68, 235] as [number, number, number],
  target: [0, 2, 0] as [number, number, number],
};

export interface SpatialNodeSpec {
  id: SpatialNodeId;
  code: string;
  label: string;
  subtitleEn: string;
  subtitleTh: string;
  equation: string;
  position: [number, number, number];
  cameraPos: [number, number, number];
  cameraTarget: [number, number, number];
  labelOffset: [number, number];
  activePhases: PipelinePhase[];
  geometryKind: "core" | "torus" | "geodesic" | "dialectic" | "prism" | "dome";
  hitRadius: number;
}

export const SPATIAL_NODES: SpatialNodeSpec[] = [
  {
    id: "core",
    code: "CORE",
    label: "RC-1 // CONVERGENCE CORE",
    subtitleEn: "384-D Convergent Cognitive Nucleus",
    subtitleTh: "แกนกลางจิตสำนึก 384 มิติ (จุดลู่เข้าความคิด)",
    equation: "M_t, z_final → E_k < Gate → BROCA + AIC",
    position: [0, 0, 0],
    cameraPos: [0, 26, 98],
    cameraTarget: [0, 0, 0],
    labelOffset: [0, -56],
    activePhases: ["PRG", "PIM", "DSL", "BROCA", "AIC"],
    geometryKind: "core",
    hitRadius: 16,
  },
  {
    id: "prg",
    code: "L2 · PRG",
    label: "PRG-Engine",
    subtitleEn: "Predictive Resonance & Surprise Gate",
    subtitleTh: "เกตวัดความสอดคล้องและค่า Surprise Entropy",
    equation: "s_t = 1 - clamp(cos(x_t, e_t), 0, 1)",
    position: [-108, 22, 34],
    cameraPos: [-108, 42, 118],
    cameraTarget: [-108, 22, 34],
    labelOffset: [-76, -42],
    activePhases: ["PRG"],
    geometryKind: "torus",
    hitRadius: 14,
  },
  {
    id: "pim",
    code: "L3 · PIM",
    label: "PIM-Core",
    subtitleEn: "Dynamic EMA Hypersphere Intent Lock",
    subtitleTh: "ทรงกลมล็อกเจตนาหลัก 384 มิติด้วย Dynamic EMA",
    equation: "M_t = Norm((1 - α_t)·M_(t-1) + α_t·x_t)",
    position: [-72, -30, -38],
    cameraPos: [-72, -8, 48],
    cameraTarget: [-72, -30, -38],
    labelOffset: [-72, 42],
    activePhases: ["PIM"],
    geometryKind: "geodesic",
    hitRadius: 14,
  },
  {
    id: "dsl",
    code: "L4 · DSL",
    label: "DSL-Solver",
    subtitleEn: "Proposer ↔ Arbiter Dialectic Synthesis",
    subtitleTh: "วงรอบวิภาษวิธีกลั่นกรองความคิด (Proposer ↔ Arbiter)",
    equation: "(E_k, c_k) = Arbiter(Proposer(x_t, M_t, z_(k-1)))",
    position: [0, 56, -24],
    cameraPos: [0, 74, 62],
    cameraTarget: [0, 56, -24],
    labelOffset: [0, -48],
    activePhases: ["DSL"],
    geometryKind: "dialectic",
    hitRadius: 15,
  },
  {
    id: "broca",
    code: "L6 · BROCA",
    label: "BROCA-BRIDGE 7B",
    subtitleEn: "Live Ollama Verbal Cortex (GGUF Q4_K_M)",
    subtitleTh: "สมองส่วนภาษาผ่าน Ollama สด (GGUF Q4_K_M)",
    equation: "u_text = Broca7B(z_final, RC1_context)",
    position: [106, 20, 36],
    cameraPos: [106, 40, 120],
    cameraTarget: [106, 20, 36],
    labelOffset: [76, -42],
    activePhases: ["BROCA"],
    geometryKind: "prism",
    hitRadius: 14,
  },
  {
    id: "aic",
    code: "L5 · AIC",
    label: "AIC-Daemon",
    subtitleEn: "Autonomous Next-Turn Expectation Dome",
    subtitleTh: "โดมสังเคราะห์เวกเตอร์ความคาดหวังรอบถัดไป",
    equation: "e_(t+1) = Normalize(AICDaemon(M_t, z_final))",
    position: [76, -32, -36],
    cameraPos: [76, -10, 52],
    cameraTarget: [76, -32, -36],
    labelOffset: [72, 42],
    activePhases: ["AIC", "DONE"],
    geometryKind: "dome",
    hitRadius: 14,
  },
];

export interface SpatialStreamSpec {
  id: DataStreamId;
  code: string;
  fromNode: SpatialNodeId;
  toNode: SpatialNodeId;
  fromLabel: string;
  toLabel: string;
  titleEn: string;
  titleTh: string;
  descEn: string;
  descTh: string;
  equation: string;
  tensorShape: string;
  bidirectional: boolean;
  strandCount: number;
  wingSpread: number;
  controlPoints: [number, number, number][];
  activePhases: PipelinePhase[];
}

/**
 * Symmetrical Second Brain Neural Pathways (6 Functional Real RC-1 Buses)
 * Centered symmetrically around the Vertical Neural Spine (DSL <-> CORE).
 */
export const SPATIAL_STREAMS: SpatialStreamSpec[] = [
  {
    id: "bus-prg-pim",
    code: "BUS 01",
    fromNode: "prg",
    toNode: "pim",
    fromLabel: "PRG-Engine",
    toLabel: "PIM-Core",
    titleEn: "PRG-Engine → PIM-Core",
    titleTh: "PRG-Engine → PIM-Core",
    descEn: "384-d Input Embedding & Surprise Entropy Signal",
    descTh: "ส่งเวกเตอร์อินพุต 384 มิติ และสัญญาณ Surprise Entropy",
    equation: "s_t = 1 - clamp(cos(x_t, e_t), 0, 1)",
    tensorShape: "[384] float32 + s_t",
    bidirectional: false,
    strandCount: 2400,
    wingSpread: 44,
    controlPoints: [
      [-108, 22, 34],
      [-104, -6, 12],
      [-90, -24, -18],
      [-72, -30, -38],
    ],
    activePhases: ["PRG", "PIM"],
  },
  {
    id: "bus-pim-dsl",
    code: "BUS 02",
    fromNode: "pim",
    toNode: "dsl",
    fromLabel: "PIM-Core",
    toLabel: "DSL-Solver",
    titleEn: "PIM-Core → DSL-Solver",
    titleTh: "PIM-Core → DSL-Solver",
    descEn: "Locked Intent Manifold State & Dynamic EMA α_t",
    descTh: "ส่งสถานะเวกเตอร์เจตนาหลักที่ล็อกไว้และค่า Dynamic EMA α_t",
    equation: "M_t = Norm((1 - α_t)·M_(t-1) + α_t·x_t)",
    tensorShape: "[384] unit hypersphere",
    bidirectional: false,
    strandCount: 2200,
    wingSpread: 32,
    controlPoints: [
      [-72, -30, -38],
      [-36, -14, -18],
      [-12, 26, -12],
      [0, 56, -24],
    ],
    activePhases: ["PIM", "DSL"],
  },
  {
    id: "bus-dsl-core",
    code: "BUS 03",
    fromNode: "dsl",
    toNode: "core",
    fromLabel: "DSL-Solver",
    toLabel: "Convergence Core",
    titleEn: "DSL-Solver ↔ Convergence Core",
    titleTh: "DSL-Solver ↔ Convergence Core",
    descEn: "Proposer ↔ Arbiter Iterative Vectors (Max 8 Loops)",
    descTh: "วงรอบวิภาษวิธี Proposer ↔ Arbiter แลกเปลี่ยนเวกเตอร์และคำวิจารณ์ (สูงสุด 8 รอบ)",
    equation: "(E_k, c_k) = Arbiter(Proposer(x_t, M_t, z_(k-1)))",
    tensorShape: "[384] z_k ↔ [384] c_k",
    bidirectional: true,
    strandCount: 2200,
    wingSpread: 22,
    controlPoints: [
      [0, 56, -24],
      [18, 32, -8],
      [-16, 16, 8],
      [0, 0, 0],
    ],
    activePhases: ["DSL"],
  },
  {
    id: "bus-core-broca",
    code: "BUS 04",
    fromNode: "core",
    toNode: "broca",
    fromLabel: "Convergence Core",
    toLabel: "BROCA-BRIDGE 7B",
    titleEn: "Convergence Core → BROCA-BRIDGE 7B",
    titleTh: "Convergence Core → BROCA-BRIDGE 7B",
    descEn: "Converged Intent Vector & Prompt Context",
    descTh: "ส่งเวกเตอร์ความคิดที่ลู่เข้าแล้วพร้อมบริบทคำสั่งสู่สมองส่วนภาษา 7B",
    equation: "u_text = Broca7B(z_final, prompt)",
    tensorShape: "[384] z_final → SSE UTF-8",
    bidirectional: false,
    strandCount: 2600,
    wingSpread: 42,
    controlPoints: [
      [0, 0, 0],
      [36, 12, 14],
      [72, 18, 28],
      [106, 20, 36],
    ],
    activePhases: ["BROCA"],
  },
  {
    id: "bus-broca-aic",
    code: "BUS 05",
    fromNode: "broca",
    toNode: "aic",
    fromLabel: "BROCA-BRIDGE 7B",
    toLabel: "AIC-Daemon",
    titleEn: "BROCA-BRIDGE 7B → AIC-Daemon",
    titleTh: "BROCA-BRIDGE 7B → AIC-Daemon",
    descEn: "Generated Verbal Output & Semantic Embedding",
    descTh: "ส่งข้อความคำตอบที่สร้างเสร็จแล้วและเวกเตอร์ความหมายเข้าสู่ AIC-Daemon",
    equation: "v_out = Normalize(MiniLM_L12(u_text))",
    tensorShape: "[384] output embedding",
    bidirectional: false,
    strandCount: 2300,
    wingSpread: 44,
    controlPoints: [
      [106, 20, 36],
      [98, -6, 12],
      [88, -24, -14],
      [76, -32, -36],
    ],
    activePhases: ["BROCA", "AIC"],
  },
  {
    id: "bus-aic-prg",
    code: "BUS 06",
    fromNode: "aic",
    toNode: "prg",
    fromLabel: "AIC-Daemon",
    toLabel: "PRG-Engine",
    titleEn: "AIC-Daemon → PRG-Engine",
    titleTh: "AIC-Daemon → PRG-Engine",
    descEn: "Synthesized Expectation Vector Feedback Loop",
    descTh: "วงรอบป้อนกลับเวกเตอร์ความคาดหวัง e_(t+1) เพื่อเตรียมเปรียบเทียบรอบถัดไป",
    equation: "e_(t+1) = Normalize(AICDaemon(M_t, z_final))",
    tensorShape: "[384] expectation feedback",
    bidirectional: false,
    strandCount: 2300,
    wingSpread: 38,
    controlPoints: [
      [76, -32, -36],
      [18, -68, -48],
      [-56, -58, -10],
      [-108, 22, 34],
    ],
    activePhases: ["AIC", "DONE"],
  },
];
