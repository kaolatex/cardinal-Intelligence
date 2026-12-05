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
    equation: "M_t, z_final -> E_k < Gate -> BROCA + AIC",
    position: [0, 0, 0],
    cameraPos: [0, 26, 98],
    cameraTarget: [0, 0, 0],
    activePhases: ["PRG", "PIM", "DSL", "BROCA", "AIC"],
    geometryKind: "core",
    hitRadius: 16,
  },
  {
    id: "prg",
    code: "L2 · PRG",
    label: "PRG-ENGINE",
    subtitleEn: "Predictive Resonance & Surprise Gate",
    subtitleTh: "เกตวัดความสอดคล้องและค่า Surprise Entropy",
    equation: "s_t = 1 - clamp(cos(x_t, e_t), 0, 1)",
    position: [-108, 22, 34],
    cameraPos: [-108, 42, 118],
    cameraTarget: [-108, 22, 34],
    activePhases: ["PRG"],
    geometryKind: "torus",
    hitRadius: 14,
  },
  {
    id: "pim",
    code: "L3 · PIM",
    label: "PIM-CORE",
    subtitleEn: "Dynamic EMA Hypersphere Intent Lock",
    subtitleTh: "ทรงกลมล็อกเจตนาหลักด้วย Dynamic EMA",
    equation: "M_t = Norm((1 - alpha_t)*M_(t-1) + alpha_t*x_t)",
    position: [-72, -30, -38],
    cameraPos: [-72, -8, 48],
    cameraTarget: [-72, -30, -38],
    activePhases: ["PIM"],
    geometryKind: "geodesic",
    hitRadius: 14,
  },
  {
    id: "dsl",
    code: "L4 · DSL",
    label: "DSL-SOLVER",
    subtitleEn: "Proposer <-> Arbiter Dialectic Synthesis",
    subtitleTh: "วงรอบวิภาษวิธีกลั่นกรองความคิด (Proposer <-> Arbiter)",
    equation: "(E_k, c_k) = Arbiter(Proposer(x_t, M_t, z_(k-1)))",
    position: [0, 56, -24],
    cameraPos: [0, 74, 62],
    cameraTarget: [0, 56, -24],
    activePhases: ["DSL"],
    geometryKind: "dialectic",
    hitRadius: 15,
  },
  {
    id: "broca",
    code: "L6 · BROCA",
    label: "BROCA-BRIDGE 7B",
    subtitleEn: "Qwen2.5-7B Verbal Cortex (Q4_K_M)",
    subtitleTh: "สมองส่วนภาษา 7B แปลงความคิดเป็นถ้อยคำ",
    equation: "u_text = Broca7B(z_final, RC1_telemetry)",
    position: [106, 20, 36],
    cameraPos: [106, 40, 120],
    cameraTarget: [106, 20, 36],
    activePhases: ["BROCA"],
    geometryKind: "prism",
    hitRadius: 14,
  },
  {
    id: "aic",
    code: "L5 · AIC",
    label: "AIC-DAEMON",
    subtitleEn: "Autonomous Next-Turn Expectation Dome",
    subtitleTh: "โดมคาดการณ์เวกเตอร์รอบถัดไปอัตโนมัติ",
    equation: "e_(t+1) = Normalize(AICDaemon(M_t, z_final))",
    position: [76, -32, -36],
    cameraPos: [76, -10, 52],
    cameraTarget: [76, -32, -36],
    activePhases: ["AIC", "DONE"],
    geometryKind: "dome",
    hitRadius: 14,
  },
];

export interface SpatialStreamSpec {
  id: DataStreamId;
  label: string;
  points: [
    [number, number, number],
    [number, number, number],
    [number, number, number],
    [number, number, number]
  ];
  activePhases: PipelinePhase[];
}

export const SPATIAL_STREAMS: SpatialStreamSpec[] = [
  {
    id: "stream-input-prg",
    label: "384-D INPUT -> PRG",
    points: [
      [-178, 36, 52],
      [-148, 32, 46],
      [-126, 26, 40],
      [-108, 22, 34],
    ],
    activePhases: ["PRG"],
  },
  {
    id: "stream-prg-pim",
    label: "PRG -> PIM MANIFOLD",
    points: [
      [-108, 22, 34],
      [-104, -6, 12],
      [-90, -24, -18],
      [-72, -30, -38],
    ],
    activePhases: ["PRG", "PIM"],
  },
  {
    id: "stream-pim-dsl",
    label: "PIM -> DSL SYNTHESIS",
    points: [
      [-72, -30, -38],
      [-36, -14, -18],
      [-12, 26, -12],
      [0, 56, -24],
    ],
    activePhases: ["PIM", "DSL"],
  },
  {
    id: "stream-proposer-arbiter",
    label: "DSL <-> CORE GATE",
    points: [
      [0, 56, -24],
      [18, 32, -8],
      [-16, 16, 8],
      [0, 0, 0],
    ],
    activePhases: ["DSL"],
  },
  {
    id: "stream-dsl-broca",
    label: "CORE -> BROCA-7B",
    points: [
      [0, 0, 0],
      [36, 12, 14],
      [72, 18, 28],
      [106, 20, 36],
    ],
    activePhases: ["BROCA"],
  },
  {
    id: "stream-dsl-aic",
    label: "CORE -> AIC-DAEMON",
    points: [
      [0, 0, 0],
      [26, -12, -12],
      [52, -24, -26],
      [76, -32, -36],
    ],
    activePhases: ["AIC", "DONE"],
  },
  {
    id: "stream-aic-prg",
    label: "AIC EXPECTATION -> PRG",
    points: [
      [76, -32, -36],
      [18, -68, -48],
      [-56, -58, -10],
      [-108, 22, 34],
    ],
    activePhases: ["AIC", "DONE"],
  },
];
