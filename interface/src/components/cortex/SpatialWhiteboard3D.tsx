"use client";

import React, { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { createNoise2D } from "simplex-noise";
import type {
  CortexEngineState,
  CortexLiveBridge,
  DataStreamId,
  SpatialNodeId,
} from "./useCortexEngine";
import {
  OVERVIEW_CAMERA,
  SPATIAL_NODES,
  SPATIAL_STREAMS,
  type SpatialNodeSpec,
  type SpatialStreamSpec,
} from "./cortexSpatialLayout";

export interface StreamAnchorScreenPos {
  streamId: DataStreamId;
  x: number;
  y: number;
  pinned: boolean;
}

export interface RenderTelemetryStats {
  fps: number;
  drawCalls: number;
  strands: number;
}

interface SpatialWhiteboard3DProps {
  state: CortexEngineState;
  liveBridgeRef: React.MutableRefObject<CortexLiveBridge>;
  isTh: boolean;
  cameraResetSeq: number;
  onSelectNode: (id: SpatialNodeId | null) => void;
  onSelectStream: (id: DataStreamId | null) => void;
  onStreamAnchorChange: (anchor: StreamAnchorScreenPos | null) => void;
  onRenderStats?: (stats: RenderTelemetryStats) => void;
}

const MANIFOLD_X = 110;
const MANIFOLD_Z = 100;
const MANIFOLD_GRID_COUNT = MANIFOLD_X * MANIFOLD_Z; // 11,000 points
const DUST_COUNT = 1500; // 12,500 total bokeh points
const DIMS_PER_BUS = 384; // 1:1 exact mapping to 384-d PyTorch activations
const TOTAL_FUNCTIONAL_STRANDS = SPATIAL_STREAMS.length * DIMS_PER_BUS; // 6 RC-1 buses × 384 dims = 2,304 functional strands
const BEZIER_SEGMENTS = 18;
const ACT_TEX_W = 512;
const ACT_TEX_H = 8;

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function computeBasis(dir: THREE.Vector3, outN: THREE.Vector3, outB: THREE.Vector3) {
  const up = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  outN.crossVectors(dir, up).normalize();
  outB.crossVectors(dir, outN).normalize();
}

function getNodeLiveMetric(
  spec: SpatialNodeSpec,
  state: CortexEngineState,
  isTh: boolean
): string {
  if (state.connectionStatus === "OFFLINE") {
    return isTh ? "ออฟไลน์ · รอ RC-1" : "OFFLINE · AWAITING RC-1";
  }
  if (!state.hasTelemetry) {
    if (spec.id === "broca") {
      return state.brocaModelReady
        ? `${state.brocaTargetModel} · ${isTh ? "พร้อม" : "READY"}`
        : isTh
        ? "Ollama ออฟไลน์"
        : "OLLAMA OFFLINE";
    }
    return isTh ? "พร้อมรับคำสั่ง" : "STANDBY · READY";
  }

  switch (spec.id) {
    case "core":
      return state.isRunning
        ? `${state.phase} · E=${state.logicEnergy.toFixed(3)}`
        : state.converged
        ? `${isTh ? "ลู่เข้าแล้ว" : "CONVERGED"} · E=${state.logicEnergy.toFixed(3)}`
        : `E=${state.logicEnergy.toFixed(3)}`;
    case "prg":
      return `${isTh ? "สอดคล้อง" : "RES"} ${state.resonanceScore.toFixed(1)}% · s=${state.surpriseEntropy.toFixed(3)}`;
    case "pim":
      return `α=${state.pimAlpha.toFixed(4)} · ${isTh ? "เทิร์น" : "T"}#${state.turnCount}`;
    case "dsl":
      return `${isTh ? "รอบ" : "PASS"} ${state.dslCompleted}/${state.tuners.maxDslIterations} · E=${state.logicEnergy.toFixed(3)}`;
    case "broca": {
      const tok = state.nodeTelemetry.broca?.tokenCount ?? 0;
      return state.brocaModelReady
        ? `${state.brocaTargetModel} · ${tok} ${isTh ? "โทเคน" : "tok"}`
        : isTh
        ? "Ollama ออฟไลน์"
        : "OLLAMA OFFLINE";
    }
    case "aic": {
      const align = state.nodeTelemetry.aic?.intentAlignmentPct ?? state.resonanceScore;
      const cyc = state.nodeTelemetry.aic?.cycleCount ?? state.turnCount;
      return `${isTh ? "สอดคล้อง" : "ALIGN"} ${align.toFixed(1)}% · #${cyc}`;
    }
  }
}

function getStreamLiveMetric(
  spec: SpatialStreamSpec,
  state: CortexEngineState,
  isTh: boolean
): string {
  const pkt = state.streamPackets[spec.id];
  if (!pkt || !pkt.hasData) {
    return `${spec.code} · ${isTh ? "รอสัญญาณ" : "IDLE"}`;
  }
  return `${spec.code} · ${pkt.activeDims}/384 · ${pkt.latencyMs.toFixed(1)}ms`;
}

export function SpatialWhiteboard3D({
  state,
  liveBridgeRef,
  isTh,
  cameraResetSeq,
  onSelectNode,
  onSelectStream,
  onStreamAnchorChange,
  onRenderStats,
}: SpatialWhiteboard3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const labelRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const streamPillRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const stateRef = useRef<CortexEngineState>(state);
  const callbacksRef = useRef({
    onSelectNode,
    onSelectStream,
    onStreamAnchorChange,
    onRenderStats,
  });

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    callbacksRef.current = {
      onSelectNode,
      onSelectStream,
      onStreamAnchorChange,
      onRenderStats,
    };
  }, [onSelectNode, onSelectStream, onStreamAnchorChange, onRenderStats]);

  const flyRef = useRef<{
    active: boolean;
    pos: THREE.Vector3;
    target: THREE.Vector3;
  }>({
    active: false,
    pos: new THREE.Vector3(...OVERVIEW_CAMERA.pos),
    target: new THREE.Vector3(...OVERVIEW_CAMERA.target),
  });

  useEffect(() => {
    if (!state.selectedNode) return;
    const spec = SPATIAL_NODES.find((n) => n.id === state.selectedNode);
    if (!spec) return;
    flyRef.current.pos.set(...spec.cameraPos);
    flyRef.current.target.set(...spec.cameraTarget);
    flyRef.current.active = true;
  }, [state.selectedNode]);

  useEffect(() => {
    if (cameraResetSeq === 0) return;
    flyRef.current.pos.set(...OVERVIEW_CAMERA.pos);
    flyRef.current.target.set(...OVERVIEW_CAMERA.target);
    flyRef.current.active = true;
  }, [cameraResetSeq]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const initW = container.clientWidth || 1024;
    const initH = container.clientHeight || 640;

    // Pure Pitch-Black Void (#000000, zero fog) — 100% Monochrome White 3D Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x000000);
    scene.fog = null;

    const camera = new THREE.PerspectiveCamera(44, initW / initH, 0.5, 1400);
    camera.position.set(...OVERVIEW_CAMERA.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: false,
      powerPreference: "high-performance",
      alpha: false,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(initW, initH);
    renderer.setClearColor(0x000000, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    container.appendChild(renderer.domElement);

    // Half-Resolution UnrealBloomPass with high threshold (0.62) so delicate hairline
    // strands NEVER blow out, while HDR traveling packets & Core bloom softly!
    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(64, Math.floor(initW / 2)), Math.max(64, Math.floor(initH / 2))),
      0.72,
      0.48,
      0.62
    );
    const outputPass = new OutputPass();
    composer.addPass(renderPass);
    composer.addPass(bloomPass);
    composer.addPass(outputPass);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.enablePan = true;
    controls.screenSpacePanning = true;
    controls.enableZoom = true;
    controls.minDistance = 42;
    controls.maxDistance = 460;
    controls.target.set(...OVERVIEW_CAMERA.target);
    controls.update();

    const cancelFlyOnUserInput = () => {
      flyRef.current.active = false;
    };
    controls.addEventListener("start", cancelFlyOnUserInput);

    const disposables: Array<{ dispose: () => void }> = [];
    const rand = mulberry32(20261205);
    const noise2D = createNoise2D(rand);

    // ------------------------------------------------------------------------
    // 0. Live 384-D Activation DataTexture (512 × 8) feeding 6 RC-1 Fiber Buses
    // ------------------------------------------------------------------------
    const actTexData = new Uint8Array(ACT_TEX_W * ACT_TEX_H * 4);
    const actTex = new THREE.DataTexture(actTexData, ACT_TEX_W, ACT_TEX_H, THREE.RGBAFormat);
    actTex.minFilter = THREE.NearestFilter;
    actTex.magFilter = THREE.NearestFilter;
    actTex.needsUpdate = true;
    disposables.push(actTex);

    const syncActivationTexture = (bridge: CortexLiveBridge) => {
      for (let row = 0; row < 6; row++) {
        const dims = bridge.dimsByBus[row];
        const hasData = bridge.hasDataByBus[row] === 1;
        let maxAbs = 0.08;
        if (hasData && dims) {
          for (let d = 0; d < 384; d++) {
            const a = Math.abs(dims[d] || 0);
            if (a > maxAbs) maxAbs = a;
          }
        }
        const rowBase = row * ACT_TEX_W * 4;
        for (let d = 0; d < 384; d++) {
          const v = hasData && dims ? dims[d] || 0 : 0;
          const mag = hasData ? Math.min(1, Math.abs(v) / maxAbs) : 0;
          const off = rowBase + d * 4;
          actTexData[off] = Math.round(mag * 255); // R: normalized |dim|
          actTexData[off + 1] = v >= 0 ? 255 : 0; // G: sign
          actTexData[off + 2] = hasData ? 255 : 0; // B: hasData flag
          actTexData[off + 3] = 255;
        }
      }
      actTex.needsUpdate = true;
    };

    // ------------------------------------------------------------------------
    // 1. Infinite Spatial Polar Grid & Crosshairs at y = -60 (Pure White)
    // ------------------------------------------------------------------------
    const gridGroup = new THREE.Group();
    gridGroup.position.y = -60;
    scene.add(gridGroup);

    for (const radius of [45, 95, 150, 220]) {
      const segs = 96;
      const verts = new Float32Array((segs + 1) * 3);
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        verts[i * 3] = Math.cos(a) * radius;
        verts[i * 3 + 1] = 0;
        verts[i * 3 + 2] = Math.sin(a) * radius;
      }
      const rGeo = new THREE.BufferGeometry();
      rGeo.setAttribute("position", new THREE.BufferAttribute(verts, 3));
      const rMat = new THREE.LineBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.11,
        depthWrite: false,
      });
      gridGroup.add(new THREE.Line(rGeo, rMat));
      disposables.push(rGeo, rMat);
    }

    const crossVerts = new Float32Array([
      -260, 0, 0, 260, 0, 0,
      0, 0, -260, 0, 0, 260,
    ]);
    const crossGeo = new THREE.BufferGeometry();
    crossGeo.setAttribute("position", new THREE.BufferAttribute(crossVerts, 3));
    const crossMat = new THREE.LineBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.08,
      depthWrite: false,
    });
    gridGroup.add(new THREE.LineSegments(crossGeo, crossMat));
    disposables.push(crossGeo, crossMat);

    // ------------------------------------------------------------------------
    // 2. 12,500-Point 384-D Latent Manifold Field (Monochrome White/Silver)
    // ------------------------------------------------------------------------
    const totalManifoldPoints = MANIFOLD_GRID_COUNT + DUST_COUNT;
    const mPos = new Float32Array(totalManifoldPoints * 3);
    const mGate = new Float32Array(totalManifoldPoints);
    const mSize = new Float32Array(totalManifoldPoints);
    const mBaseXZ = new Float32Array(MANIFOLD_GRID_COUNT * 2);

    for (let ix = 0; ix < MANIFOLD_X; ix++) {
      for (let iz = 0; iz < MANIFOLD_Z; iz++) {
        const idx = ix * MANIFOLD_Z + iz;
        const x = (ix / (MANIFOLD_X - 1) - 0.5) * 440;
        const z = (iz / (MANIFOLD_Z - 1) - 0.5) * 340;
        mBaseXZ[idx * 2] = x;
        mBaseXZ[idx * 2 + 1] = z;
        mPos[idx * 3] = x;
        mPos[idx * 3 + 1] = -60;
        mPos[idx * 3 + 2] = z;
        mSize[idx] = 1.45 + rand() * 0.9;
      }
    }

    for (let d = 0; d < DUST_COUNT; d++) {
      const idx = MANIFOLD_GRID_COUNT + d;
      mPos[idx * 3] = (rand() - 0.5) * 420;
      mPos[idx * 3 + 1] = -40 + rand() * 140;
      mPos[idx * 3 + 2] = (rand() - 0.5) * 280;
      mGate[idx] = rand() * 0.4;
      mSize[idx] = 1.2 + rand() * 1.9;
    }

    const manifoldGeo = new THREE.BufferGeometry();
    const mPosAttr = new THREE.BufferAttribute(mPos, 3);
    mPosAttr.setUsage(THREE.DynamicDrawUsage);
    const mGateAttr = new THREE.BufferAttribute(mGate, 1);
    mGateAttr.setUsage(THREE.DynamicDrawUsage);
    manifoldGeo.setAttribute("position", mPosAttr);
    manifoldGeo.setAttribute("aGate", mGateAttr);
    manifoldGeo.setAttribute("aSize", new THREE.BufferAttribute(mSize, 1));
    manifoldGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -40, 0), 420);

    const manifoldMat = new THREE.ShaderMaterial({
      uniforms: { uThreshold: { value: 0.72 } },
      vertexShader: /* glsl */ `
        attribute float aGate;
        attribute float aSize;
        varying float vGate;
        void main() {
          vGate = aGate;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (210.0 / max(1.0, -mvPos.z));
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vGate;
        uniform float uThreshold;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
          if (d > 1.0) discard;
          float bokeh = pow(max(0.0, 1.0 - d), 2.3);
          vec3 dimSilver = vec3(0.45, 0.45, 0.48);
          vec3 midSilver = vec3(0.78, 0.78, 0.82);
          vec3 pureWhite = vec3(1.0, 1.0, 1.0);
          vec3 col = mix(dimSilver, midSilver, smoothstep(0.20, 0.68, vGate));
          col = mix(col, pureWhite, smoothstep(uThreshold, 0.96, vGate));
          gl_FragColor = vec4(col, bokeh * (0.18 + vGate * 0.44));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const manifoldPoints = new THREE.Points(manifoldGeo, manifoldMat);
    scene.add(manifoldPoints);
    disposables.push(manifoldGeo, manifoldMat);

    // ------------------------------------------------------------------------
    // 3. 2,304 Functional 1:1 384-D Neural Fiber Strands (1 GPU Draw Call!)
    //    ONLY the 6 real RC-1 inter-node pathways (384 strands each, 1:1 to dims[0..383]).
    //    Each strand carries its own synchronized GPU "tadpole" packet along its exact curve!
    // ------------------------------------------------------------------------
    const baseDummyPos = new Float32Array(BEZIER_SEGMENTS * 2 * 3);
    const baseT = new Float32Array(BEZIER_SEGMENTS * 2);
    for (let s = 0; s < BEZIER_SEGMENTS; s++) {
      baseT[s * 2] = s / BEZIER_SEGMENTS;
      baseT[s * 2 + 1] = (s + 1) / BEZIER_SEGMENTS;
    }

    const aP0 = new Float32Array(TOTAL_FUNCTIONAL_STRANDS * 3);
    const aP1 = new Float32Array(TOTAL_FUNCTIONAL_STRANDS * 3);
    const aP2 = new Float32Array(TOTAL_FUNCTIONAL_STRANDS * 3);
    const aP3 = new Float32Array(TOTAL_FUNCTIONAL_STRANDS * 3);
    const aMeta = new Float32Array(TOTAL_FUNCTIONAL_STRANDS * 4); // [busIdx 0..5, dimIdx 0..383, phaseOffset, signedSpeed]

    const tmpDir = new THREE.Vector3();
    const tmpN = new THREE.Vector3();
    const tmpB = new THREE.Vector3();
    let strandPtr = 0;

    // Pack all 6 real RC-1 inter-node pathways (Rows 0..5)
    const busSpreads = [16, 15, 11, 16, 15, 20];
    SPATIAL_STREAMS.forEach((streamSpec, sIdx) => {
      const cps = streamSpec.controlPoints;
      const p0 = new THREE.Vector3(...cps[0]);
      const p1 = new THREE.Vector3(...cps[1]);
      const p2 = new THREE.Vector3(...cps[cps.length - 2]);
      const p3 = new THREE.Vector3(...cps[cps.length - 1]);
      const spreadMid = busSpreads[sIdx] ?? 15;

      tmpDir.subVectors(p3, p0).normalize();
      computeBasis(tmpDir, tmpN, tmpB);

      for (let d = 0; d < DIMS_PER_BUS; d++) {
        const idx3 = strandPtr * 3;
        const idx4 = strandPtr * 4;
        const uRank = (d + 0.5) / DIMS_PER_BUS;
        const angle = d * 2.39996323; // golden-angle stratified bundle
        const radial = Math.pow(uRank, 0.72);
        const jitter = (rand() - 0.5) * 0.18;

        const cA = Math.cos(angle);
        const sA = Math.sin(angle);
        const cB = Math.cos(angle + 0.45);
        const sB = Math.sin(angle + 0.45);

        const endR = radial * 1.5;
        const midR1 = (radial + jitter * 0.35) * spreadMid;
        const midR2 = (radial - jitter * 0.25) * spreadMid;

        aP0[idx3] = p0.x + (tmpN.x * cA + tmpB.x * sA * 0.6) * endR;
        aP0[idx3 + 1] = p0.y + (tmpN.y * cA + tmpB.y * sA * 0.6) * endR;
        aP0[idx3 + 2] = p0.z + (tmpN.z * cA + tmpB.z * sA * 0.6) * endR;

        aP1[idx3] = p1.x + (tmpN.x * cA + tmpB.x * sA * 0.55) * midR1;
        aP1[idx3 + 1] = p1.y + (tmpN.y * cA + tmpB.y * sA * 0.55) * midR1;
        aP1[idx3 + 2] = p1.z + (tmpN.z * cA + tmpB.z * sA * 0.55) * midR1;

        aP2[idx3] = p2.x + (tmpN.x * cB + tmpB.x * sB * 0.55) * midR2;
        aP2[idx3 + 1] = p2.y + (tmpN.y * cB + tmpB.y * sB * 0.55) * midR2;
        aP2[idx3 + 2] = p2.z + (tmpN.z * cB + tmpB.z * sB * 0.55) * midR2;

        aP3[idx3] = p3.x + (tmpN.x * cB + tmpB.x * sB * 0.6) * endR;
        aP3[idx3 + 1] = p3.y + (tmpN.y * cB + tmpB.y * sB * 0.6) * endR;
        aP3[idx3 + 2] = p3.z + (tmpN.z * cB + tmpB.z * sB * 0.6) * endR;

        const isRev = streamSpec.bidirectional && d % 2 === 1;
        const speed = 0.65 + rand() * 0.7;
        aMeta[idx4] = sIdx;
        aMeta[idx4 + 1] = d;
        aMeta[idx4 + 2] = rand();
        aMeta[idx4 + 3] = isRev ? -speed : speed;

        strandPtr++;
      }
    });

    const instFiberGeo = new THREE.InstancedBufferGeometry();
    instFiberGeo.instanceCount = TOTAL_FUNCTIONAL_STRANDS;
    instFiberGeo.setAttribute("position", new THREE.BufferAttribute(baseDummyPos, 3));
    instFiberGeo.setAttribute("aT", new THREE.BufferAttribute(baseT, 1));
    instFiberGeo.setAttribute("aP0", new THREE.InstancedBufferAttribute(aP0, 3));
    instFiberGeo.setAttribute("aP1", new THREE.InstancedBufferAttribute(aP1, 3));
    instFiberGeo.setAttribute("aP2", new THREE.InstancedBufferAttribute(aP2, 3));
    instFiberGeo.setAttribute("aP3", new THREE.InstancedBufferAttribute(aP3, 3));
    instFiberGeo.setAttribute("aMeta", new THREE.InstancedBufferAttribute(aMeta, 4));
    instFiberGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 340);

    const busPhaseArr = [0, 0, 0, 0, 0, 0];
    const busActiveArr = [0, 0, 0, 0, 0, 0];
    const busFocusArr = [0, 0, 0, 0, 0, 0];

    const instFiberMat = new THREE.ShaderMaterial({
      uniforms: {
        uActTex: { value: actTex },
        uBusActive: { value: busActiveArr },
        uBusFocus: { value: busFocusArr },
        uBusPhase: { value: busPhaseArr },
        uAnyFocus: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        attribute float aT;
        attribute vec3 aP0;
        attribute vec3 aP1;
        attribute vec3 aP2;
        attribute vec3 aP3;
        attribute vec4 aMeta; // x=busIdx, y=dimIdx, z=phaseOffset, w=signedSpeed

        uniform sampler2D uActTex;
        uniform float uBusActive[6];
        uniform float uBusFocus[6];
        uniform float uBusPhase[6];
        uniform float uAnyFocus;

        varying float vAlpha;
        varying float vBright;

        void main() {
          float u = aT;
          float omt = 1.0 - u;
          vec3 pos = omt * omt * omt * aP0
                   + 3.0 * omt * omt * u * aP1
                   + 3.0 * omt * u * u * aP2
                   + u * u * u * aP3;

          int row = int(aMeta.x + 0.5);
          float busAct = 0.0;
          float busFoc = 0.0;
          float busPhs = 0.0;
          for (int k = 0; k < 6; k++) {
            if (k == row) {
              busAct = uBusActive[k];
              busFoc = uBusFocus[k];
              busPhs = uBusPhase[k];
            }
          }

          vec2 uv = vec2((aMeta.y + 0.5) / 512.0, (aMeta.x + 0.5) / 8.0);
          vec4 actSample = texture2D(uActTex, uv);
          float dimMag = actSample.r;
          float hasData = actSample.b;

          // Smoothly integrated per-bus phase — 100% locked to this exact strand's packet head!
          float dir = aMeta.w >= 0.0 ? 1.0 : -1.0;
          float head = fract(aMeta.z + busPhs * aMeta.w);
          float dist = dir > 0.0 ? fract(head - u) : fract(u - head);
          // Localized glowing comet tail right behind the traveling packet head
          float strandHash = fract(sin(aMeta.y * 12.9898 + aMeta.x * 78.233) * 43758.5453);
          float hasPacket = max(step(0.84, strandHash), max(hasData * smoothstep(0.30, 0.78, dimMag), busAct * step(0.62, strandHash)));
          float wave = exp(-dist * 16.0) * smoothstep(0.0, 0.02, dist) * hasPacket;

          float endFade = smoothstep(0.0, 0.08, u) * smoothstep(1.0, 0.92, u);
          // Delicate non-blooming hairline strands (never blow out into a white bar)
          float bodyAlpha = 0.012 + dimMag * 0.012 * hasData + busAct * 0.014 + busFoc * 0.020;
          float tailAlpha = wave * (0.065 + busAct * 0.11 + dimMag * 0.10 * hasData);

          float alpha = (min(bodyAlpha, 0.055) + tailAlpha) * (0.35 + 0.65 * endFade);
          if (uAnyFocus > 0.5 && busFoc < 0.5) {
            alpha *= 0.25;
          }

          vAlpha = clamp(alpha, 0.008, 0.22);
          // Keep strand body below bloom threshold (0.48); push localized comet tail bright behind packet!
          vBright = mix(0.46 + busFoc * 0.10, 1.35 + busAct * 0.45, clamp(wave * 1.4, 0.0, 1.0));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        varying float vBright;
        void main() {
          vec3 col = vec3(vBright);
          gl_FragColor = vec4(col, vAlpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const instFiberLines = new THREE.LineSegments(instFiberGeo, instFiberMat);
    instFiberLines.frustumCulled = false;
    scene.add(instFiberLines);
    disposables.push(instFiberGeo, instFiberMat);

    // ------------------------------------------------------------------------
    // 4. Soft Volumetric Node Halos (6 nodes in 1 Draw Call — Pure White Glow)
    // ------------------------------------------------------------------------
    const haloPos = new Float32Array(SPATIAL_NODES.length * 3);
    const haloSize = new Float32Array(SPATIAL_NODES.length);
    const haloIntensity = new Float32Array(SPATIAL_NODES.length);
    SPATIAL_NODES.forEach((spec, idx) => {
      haloPos[idx * 3] = spec.position[0];
      haloPos[idx * 3 + 1] = spec.position[1];
      haloPos[idx * 3 + 2] = spec.position[2];
      haloSize[idx] = spec.id === "core" ? 84 : 52;
      haloIntensity[idx] = spec.id === "core" ? 0.96 : 0.66;
    });
    const haloGeo = new THREE.BufferGeometry();
    haloGeo.setAttribute("position", new THREE.BufferAttribute(haloPos, 3));
    haloGeo.setAttribute("aSize", new THREE.BufferAttribute(haloSize, 1));
    const haloIntensityAttr = new THREE.BufferAttribute(haloIntensity, 1);
    haloIntensityAttr.setUsage(THREE.DynamicDrawUsage);
    haloGeo.setAttribute("aIntensity", haloIntensityAttr);
    const haloMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute float aIntensity;
        varying float vIntensity;
        void main() {
          vIntensity = aIntensity;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (250.0 / max(1.0, -mvPos.z));
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vIntensity;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
          if (d > 1.0) discard;
          float coreGlow = exp(-d * d * 5.6);
          float outerMist = pow(max(0.0, 1.0 - d), 2.5) * 0.36;
          float alpha = (coreGlow * 0.52 + outerMist) * vIntensity;
          gl_FragColor = vec4(vec3(1.0), alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    scene.add(new THREE.Points(haloGeo, haloMat));
    disposables.push(haloGeo, haloMat);

    // ------------------------------------------------------------------------
    // 5. Clickable 3D Core (Sphere + Icosahedron + Twin Gyroscopic Rings)
    //    & 5 Cognitive Module Sculptures — Pure White / Silver Monochrome
    // ------------------------------------------------------------------------
    const raycastTargets: THREE.Object3D[] = [];
    interface NodeRig {
      spec: SpatialNodeSpec;
      group: THREE.Group;
      primaryMat: THREE.Material;
      secondaryMat: THREE.Material;
      spinMeshA: THREE.Object3D;
      spinMeshB?: THREE.Object3D;
      spinMeshC?: THREE.Object3D;
      worldPos: THREE.Vector3;
    }
    const nodeRigs: NodeRig[] = [];

    for (const spec of SPATIAL_NODES) {
      const group = new THREE.Group();
      group.position.set(...spec.position);
      scene.add(group);

      let primaryMat: THREE.Material;
      let secondaryMat: THREE.Material;
      let spinMeshA: THREE.Object3D;
      let spinMeshB: THREE.Object3D | undefined;
      let spinMeshC: THREE.Object3D | undefined;

      if (spec.geometryKind === "core") {
        const sGeo = new THREE.SphereGeometry(5.2, 28, 28);
        const sMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.96,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const sphere = new THREE.Mesh(sGeo, sMat);
        group.add(sphere);

        const icoGeo = new THREE.IcosahedronGeometry(11.2, 1);
        const icoWire = new THREE.WireframeGeometry(icoGeo);
        const wMat = new THREE.LineBasicMaterial({
          color: 0xe4e4e7,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const wireMesh = new THREE.LineSegments(icoWire, wMat);
        group.add(wireMesh);

        const t1Geo = new THREE.TorusGeometry(15.5, 0.25, 12, 72);
        const t1Mat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.78,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const ringA = new THREE.Mesh(t1Geo, t1Mat);
        ringA.rotation.x = Math.PI * 0.35;
        group.add(ringA);

        const t2Geo = new THREE.TorusGeometry(19.0, 0.18, 12, 72);
        const t2Mat = new THREE.MeshBasicMaterial({
          color: 0xd4d4d8,
          transparent: true,
          opacity: 0.48,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const ringB = new THREE.Mesh(t2Geo, t2Mat);
        ringB.rotation.y = Math.PI * 0.3;
        group.add(ringB);

        disposables.push(sGeo, sMat, icoGeo, icoWire, wMat, t1Geo, t1Mat, t2Geo, t2Mat);
        primaryMat = wMat;
        secondaryMat = t1Mat;
        spinMeshA = ringA;
        spinMeshB = wireMesh;
        spinMeshC = ringB;
      } else if (spec.geometryKind === "torus") {
        const tGeo = new THREE.TorusGeometry(8.5, 1.3, 14, 48);
        const tMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          wireframe: true,
          transparent: true,
          opacity: 0.5,
        });
        const torus = new THREE.Mesh(tGeo, tMat);
        group.add(torus);

        const cGeo = new THREE.OctahedronGeometry(3.2, 0);
        const cMat = new THREE.MeshBasicMaterial({
          color: 0xe4e4e7,
          transparent: true,
          opacity: 0.82,
        });
        const inner = new THREE.Mesh(cGeo, cMat);
        group.add(inner);

        disposables.push(tGeo, tMat, cGeo, cMat);
        primaryMat = tMat;
        secondaryMat = cMat;
        spinMeshA = torus;
        spinMeshB = inner;
      } else if (spec.geometryKind === "geodesic") {
        const gGeo = new THREE.IcosahedronGeometry(8.6, 1);
        const gMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          wireframe: true,
          transparent: true,
          opacity: 0.45,
        });
        const outer = new THREE.Mesh(gGeo, gMat);
        group.add(outer);

        const cGeo = new THREE.SphereGeometry(3.4, 18, 18);
        const cMat = new THREE.MeshBasicMaterial({
          color: 0xe4e4e7,
          transparent: true,
          opacity: 0.72,
        });
        const core = new THREE.Mesh(cGeo, cMat);
        group.add(core);

        disposables.push(gGeo, gMat, cGeo, cMat);
        primaryMat = gMat;
        secondaryMat = cMat;
        spinMeshA = outer;
        spinMeshB = core;
      } else if (spec.geometryKind === "dialectic") {
        const d1Geo = new THREE.OctahedronGeometry(7.2, 0);
        const d1Mat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          wireframe: true,
          transparent: true,
          opacity: 0.54,
        });
        const m1 = new THREE.Mesh(d1Geo, d1Mat);
        m1.position.x = -3.8;
        group.add(m1);

        const d2Geo = new THREE.OctahedronGeometry(7.2, 0);
        const d2Mat = new THREE.MeshBasicMaterial({
          color: 0xd4d4d8,
          wireframe: true,
          transparent: true,
          opacity: 0.7,
        });
        const m2 = new THREE.Mesh(d2Geo, d2Mat);
        m2.position.x = 3.8;
        group.add(m2);

        disposables.push(d1Geo, d1Mat, d2Geo, d2Mat);
        primaryMat = d1Mat;
        secondaryMat = d2Mat;
        spinMeshA = m1;
        spinMeshB = m2;
      } else if (spec.geometryKind === "prism") {
        const pGeo = new THREE.CylinderGeometry(5.5, 5.5, 13, 6, 1, true);
        const pMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          wireframe: true,
          transparent: true,
          opacity: 0.5,
        });
        const prism = new THREE.Mesh(pGeo, pMat);
        group.add(prism);

        const sGeo = new THREE.SphereGeometry(2.8, 16, 16);
        const sMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.78,
        });
        const orb = new THREE.Mesh(sGeo, sMat);
        group.add(orb);

        disposables.push(pGeo, pMat, sGeo, sMat);
        primaryMat = pMat;
        secondaryMat = sMat;
        spinMeshA = prism;
        spinMeshB = orb;
      } else {
        const dGeo = new THREE.SphereGeometry(8.2, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.58);
        const dMat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          wireframe: true,
          transparent: true,
          opacity: 0.45,
        });
        const dome = new THREE.Mesh(dGeo, dMat);
        group.add(dome);

        const rGeo = new THREE.TorusGeometry(8.5, 0.25, 10, 48);
        const rMat = new THREE.MeshBasicMaterial({
          color: 0xe4e4e7,
          transparent: true,
          opacity: 0.74,
        });
        const ring = new THREE.Mesh(rGeo, rMat);
        ring.rotation.x = Math.PI / 2;
        group.add(ring);

        disposables.push(dGeo, dMat, rGeo, rMat);
        primaryMat = dMat;
        secondaryMat = rMat;
        spinMeshA = dome;
        spinMeshB = ring;
      }

      const hitGeo = new THREE.SphereGeometry(spec.hitRadius, 12, 12);
      const hitMat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        colorWrite: false,
      });
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
      hitMesh.userData = { kind: "node", nodeId: spec.id };
      group.add(hitMesh);
      raycastTargets.push(hitMesh);
      disposables.push(hitGeo, hitMat);

      nodeRigs.push({
        spec,
        group,
        primaryMat,
        secondaryMat,
        spinMeshA,
        spinMeshB,
        spinMeshC,
        worldPos: new THREE.Vector3(...spec.position),
      });
    }

    // ------------------------------------------------------------------------
    // 6. 6 Clickable TubeGeometry Hitboxes + 2,304 Per-Strand GPU Data Packets
    //    Every single packet rides directly on its own exact individual Cubic Bezier
    //    fiber strand (synchronized 1:1 with that strand's glowing tail, 1 Draw Call!)
    // ------------------------------------------------------------------------
    interface StreamRig {
      id: DataStreamId;
      busIndex: number;
      activePhases: SpatialNodeSpec["activePhases"];
      midpoint: THREE.Vector3;
    }
    const streamRigs: StreamRig[] = [];

    SPATIAL_STREAMS.forEach((streamSpec, sIdx) => {
      const cps = streamSpec.controlPoints;
      const p0 = new THREE.Vector3(...cps[0]);
      const p1 = new THREE.Vector3(...cps[1]);
      const p2 = new THREE.Vector3(...cps[cps.length - 2]);
      const p3 = new THREE.Vector3(...cps[cps.length - 1]);
      const curve = new THREE.CubicBezierCurve3(p0, p1, p2, p3);

      const tubeGeo = new THREE.TubeGeometry(curve, 36, 9.5, 8, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
        colorWrite: false,
      });
      const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
      tubeMesh.userData = { kind: "stream", streamId: streamSpec.id };
      scene.add(tubeMesh);
      raycastTargets.push(tubeMesh);
      disposables.push(tubeGeo, tubeMat);

      streamRigs.push({
        id: streamSpec.id,
        busIndex: sIdx,
        activePhases: streamSpec.activePhases,
        midpoint: curve.getPoint(0.5),
      });
    });

    // 2,304 GPU Packets — 1 packet riding the exact Cubic Bezier curve of EACH strand
    const pktGeo = new THREE.BufferGeometry();
    pktGeo.setAttribute("position", new THREE.BufferAttribute(aP0, 3));
    pktGeo.setAttribute("aP1", new THREE.BufferAttribute(aP1, 3));
    pktGeo.setAttribute("aP2", new THREE.BufferAttribute(aP2, 3));
    pktGeo.setAttribute("aP3", new THREE.BufferAttribute(aP3, 3));
    pktGeo.setAttribute("aMeta", new THREE.BufferAttribute(aMeta, 4));
    pktGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 340);

    const pktMat = new THREE.ShaderMaterial({
      uniforms: {
        uActTex: { value: actTex },
        uBusActive: { value: busActiveArr },
        uBusFocus: { value: busFocusArr },
        uBusPhase: { value: busPhaseArr },
        uAnyFocus: { value: 0.0 },
      },
      vertexShader: /* glsl */ `
        attribute vec3 aP1;
        attribute vec3 aP2;
        attribute vec3 aP3;
        attribute vec4 aMeta; // x=busIdx, y=dimIdx, z=phaseOffset, w=signedSpeed

        uniform sampler2D uActTex;
        uniform float uBusActive[6];
        uniform float uBusFocus[6];
        uniform float uBusPhase[6];
        uniform float uAnyFocus;

        varying float vAlpha;
        varying float vGlow;

        void main() {
          int row = int(aMeta.x + 0.5);
          float busAct = 0.0;
          float busFoc = 0.0;
          float busPhs = 0.0;
          for (int k = 0; k < 6; k++) {
            if (k == row) {
              busAct = uBusActive[k];
              busFoc = uBusFocus[k];
              busPhs = uBusPhase[k];
            }
          }

          vec2 uv = vec2((aMeta.y + 0.5) / 512.0, (aMeta.x + 0.5) / 8.0);
          vec4 actSample = texture2D(uActTex, uv);
          float dimMag = actSample.r;
          float hasData = actSample.b;

          // Identical Cubic Bezier & head phase as this exact strand!
          float u = fract(aMeta.z + busPhs * aMeta.w);
          float omt = 1.0 - u;
          vec3 pos = omt * omt * omt * position
                   + 3.0 * omt * omt * u * aP1
                   + 3.0 * omt * u * u * aP2
                   + u * u * u * aP3;

          // Clean sparsity so each glowing packet glides clearly along its own fiber
          float strandHash = fract(sin(aMeta.y * 12.9898 + aMeta.x * 78.233) * 43758.5453);
          float idleMask = step(0.84, strandHash);
          float liveMask = hasData > 0.5 ? smoothstep(0.30, 0.78, dimMag) : 0.0;
          float activeMask = max(idleMask * 0.72, max(liveMask, busAct * step(0.62, strandHash) * 0.92));

          float endFade = smoothstep(0.0, 0.06, u) * smoothstep(1.0, 0.94, u);
          float vis = activeMask * endFade * (0.58 + busAct * 0.42 + busFoc * 0.35);
          if (uAnyFocus > 0.5 && busFoc < 0.5) {
            vis *= 0.20;
          }

          vAlpha = clamp(vis, 0.0, 1.0);
          // HDR luminance (> 1.0) so ONLY the traveling packets trigger lush UnrealBloom halo!
          vGlow = 1.35 + busAct * 0.85 + busFoc * 0.55 + dimMag * 0.65 * hasData;
          vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
          float baseSize = 4.4 + dimMag * 3.2 * hasData + busAct * 2.2 + busFoc * 1.4;
          gl_PointSize = (vAlpha > 0.04 ? baseSize : 0.0) * (250.0 / max(1.0, -mvPos.z));
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        varying float vAlpha;
        varying float vGlow;
        void main() {
          if (vAlpha <= 0.03) discard;
          float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
          if (d > 1.0) discard;
          // Hot HDR pinpoint core + soft radial mist halo for lush trailing bloom glow
          float core = exp(-d * d * 7.5);
          float halo = pow(max(0.0, 1.0 - d), 2.1) * 0.52;
          float intensity = (core * 1.45 + halo) * vGlow;
          gl_FragColor = vec4(vec3(intensity), clamp((core + halo) * vAlpha, 0.0, 1.0));
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const packetPoints = new THREE.Points(pktGeo, pktMat);
    packetPoints.frustumCulled = false;
    scene.add(packetPoints);
    disposables.push(pktGeo, pktMat);

    // ------------------------------------------------------------------------
    // 7. Raycaster Interaction (Hover & Click separated from Orbit drag)
    // ------------------------------------------------------------------------
    const raycaster = new THREE.Raycaster();
    const pointerNDC = new THREE.Vector2();
    let hoveredNodeId: SpatialNodeId | null = null;
    let hoveredStreamId: DataStreamId | null = null;
    let downPt = { x: 0, y: 0 };

    const pickAtPointer = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      if (!rect.width || !rect.height) return { nodeId: null, streamId: null, x: 0, y: 0 };
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      pointerNDC.x = (x / rect.width) * 2 - 1;
      pointerNDC.y = -(y / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNDC, camera);
      const hits = raycaster.intersectObjects(raycastTargets, false);
      let nodeId: SpatialNodeId | null = null;
      let streamId: DataStreamId | null = null;
      for (const h of hits) {
        const ud = h.object.userData as { kind?: string; nodeId?: SpatialNodeId; streamId?: DataStreamId };
        if (ud.kind === "node" && ud.nodeId && !nodeId) {
          nodeId = ud.nodeId;
        } else if (ud.kind === "stream" && ud.streamId && !streamId) {
          streamId = ud.streamId;
        }
      }
      return { nodeId, streamId, x, y };
    };

    const onPointerDown = (e: PointerEvent) => {
      downPt = { x: e.clientX, y: e.clientY };
    };

    const onPointerMove = (e: PointerEvent) => {
      const { nodeId, streamId, x, y } = pickAtPointer(e.clientX, e.clientY);
      hoveredNodeId = nodeId;
      hoveredStreamId = nodeId ? null : streamId;
      renderer.domElement.style.cursor = hoveredNodeId || hoveredStreamId ? "pointer" : "grab";

      const curSelectedStream = stateRef.current.selectedStream;
      if (!curSelectedStream) {
        if (hoveredStreamId) {
          callbacksRef.current.onStreamAnchorChange({
            streamId: hoveredStreamId,
            x,
            y,
            pinned: false,
          });
        } else {
          callbacksRef.current.onStreamAnchorChange(null);
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downPt.x, e.clientY - downPt.y);
      if (dist > 5) return;
      const { nodeId, streamId, x, y } = pickAtPointer(e.clientX, e.clientY);
      if (nodeId) {
        callbacksRef.current.onSelectNode(nodeId);
        callbacksRef.current.onStreamAnchorChange(null);
      } else if (streamId) {
        callbacksRef.current.onSelectStream(streamId);
        callbacksRef.current.onStreamAnchorChange({ streamId, x, y, pinned: true });
      } else {
        callbacksRef.current.onSelectStream(null);
        callbacksRef.current.onStreamAnchorChange(null);
      }
    };

    const onPointerLeave = () => {
      hoveredNodeId = null;
      hoveredStreamId = null;
      if (!stateRef.current.selectedStream) {
        callbacksRef.current.onStreamAnchorChange(null);
      }
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    renderer.domElement.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("pointerleave", onPointerLeave);

    // ------------------------------------------------------------------------
    // 8. ResizeObserver + Visibility Auto-Pause + Zero-Alloc Animation Loop
    // ------------------------------------------------------------------------
    const resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const w = Math.max(120, Math.floor(entry.contentRect.width));
      const h = Math.max(120, Math.floor(entry.contentRect.height));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
      bloomPass.setSize(Math.max(64, Math.floor(w / 2)), Math.max(64, Math.floor(h / 2)));
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let isPaused = typeof document !== "undefined" ? document.hidden : false;
    let lastTime = -1;
    let waveTime = 0;
    let fpsFrames = 0;
    let fpsLast = performance.now();

    const projVec = new THREE.Vector3();
    const tmpScaleVec = new THREE.Vector3(1, 1, 1);

    const onVisibilityChange = () => {
      isPaused = document.hidden;
      if (!isPaused) lastTime = -1;
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    syncActivationTexture(liveBridgeRef.current);

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (isPaused) return;

      const dt = lastTime < 0 ? 0.016 : Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
      lastTime = now;

      const cur = stateRef.current;
      const bridge = liveBridgeRef.current;

      if (bridge.texDirty) {
        syncActivationTexture(bridge);
        bridge.texDirty = false;
      }

      const surprise = Number.isFinite(bridge.surpriseEntropy)
        ? bridge.surpriseEntropy
        : Number.isFinite(cur.surpriseEntropy)
        ? cur.surpriseEntropy
        : 0.12;
      const energy = Number.isFinite(bridge.dslEnergy)
        ? bridge.dslEnergy
        : Number.isFinite(cur.logicEnergy)
        ? cur.logicEnergy
        : 0.14;
      const gate = Number.isFinite(bridge.gateThreshold)
        ? bridge.gateThreshold
        : Number.isFinite(cur.tuners.gateThreshold)
        ? cur.tuners.gateThreshold
        : 0.15;
      const isConverged = energy < gate;

      // Update Simplex-Noise 384-D Manifold floor modulated by live dims & surprise
      const amp = 7.5 + surprise * 13;
      const freq = 0.014 + surprise * 0.011;
      waveTime += dt * (0.35 + surprise * 0.85 + (bridge.isRunning ? 0.45 : 0));
      manifoldMat.uniforms.uThreshold.value = isConverged ? 0.62 : 0.78;

      const activeBusIdx =
        bridge.phase === "PRG"
          ? 0
          : bridge.phase === "PIM"
          ? 1
          : bridge.phase === "DSL"
          ? 2
          : bridge.phase === "BROCA"
          ? 3
          : bridge.phase === "AIC"
          ? 5
          : 0;
      const hasLiveDims = bridge.hasDataByBus[activeBusIdx] === 1;
      const activeDims = bridge.dimsByBus[activeBusIdx];

      for (let i = 0; i < MANIFOLD_GRID_COUNT; i++) {
        const x = mBaseXZ[i * 2];
        const z = mBaseXZ[i * 2 + 1];
        const n =
          noise2D(x * freq + waveTime * 0.45, z * freq - waveTime * 0.25) +
          0.4 * noise2D(x * freq * 2.0 - waveTime * 0.3, z * freq * 2.0 + waveTime * 0.2);
        const dimBoost = hasLiveDims && activeDims ? Math.abs(activeDims[i % 384]) * 2.2 : 0;
        const y = n * amp - 58;
        mPos[i * 3 + 1] = y;
        mGate[i] = Math.min(1, Math.max(0, (y + 72) / 34 + (isConverged ? 0.14 : 0) + dimBoost * 0.25));
      }
      mPosAttr.needsUpdate = true;
      mGateAttr.needsUpdate = true;

      // Integrate smooth per-bus phase shared by BOTH 2,304 fibers and 2,304 packets (zero jump!)
      let anyFocus = 0;
      for (let b = 0; b < 6; b++) {
        const sr = streamRigs[b];
        const isAct = sr.activePhases.includes(bridge.phase) ? 1 : 0;
        const isFoc = hoveredStreamId === sr.id || cur.selectedStream === sr.id ? 1 : 0;
        busActiveArr[b] = isAct;
        busFocusArr[b] = isFoc;
        busPhaseArr[b] += dt * (0.16 + isAct * 0.42 + isFoc * 0.14 + surprise * 0.12);
        if (isFoc) anyFocus = 1;
      }
      instFiberMat.uniforms.uAnyFocus.value = anyFocus;
      pktMat.uniforms.uAnyFocus.value = anyFocus;

      // Animate Core & 5 Module Rigs (Pure White/Silver)
      for (let rIdx = 0; rIdx < nodeRigs.length; rIdx++) {
        const rig = nodeRigs[rIdx];
        const isPhaseActive = rig.spec.activePhases.includes(bridge.phase);
        const isSelected = cur.selectedNode === rig.spec.id;
        const isHovered = hoveredNodeId === rig.spec.id;
        const targetScale = isHovered || isSelected ? 1.16 : isPhaseActive ? 1.08 : 1.0;

        haloIntensity[rIdx] =
          rig.spec.id === "core"
            ? 0.9 + Math.sin(now * 0.0025) * 0.08 + (bridge.isRunning ? 0.14 : 0)
            : isSelected || isHovered
            ? 0.98
            : isPhaseActive
            ? 0.86
            : 0.58;

        if (rig.spec.id === "core") {
          const breath = Math.sin(now * 0.001 * (bridge.isRunning ? 5.2 : 2.1));
          rig.group.scale.setScalar(targetScale * (0.94 + energy * 0.32 + breath * 0.05));
          rig.spinMeshA.rotation.z += dt * (0.55 + surprise * 1.1);
          if (rig.spinMeshB) {
            rig.spinMeshB.rotation.y += dt * (0.38 + energy * 0.85);
            rig.spinMeshB.rotation.x += dt * 0.2;
          }
          if (rig.spinMeshC) {
            rig.spinMeshC.rotation.x -= dt * (0.32 + surprise * 0.6);
            rig.spinMeshC.rotation.z -= dt * 0.18;
          }
        } else {
          tmpScaleVec.set(targetScale, targetScale, targetScale);
          rig.group.scale.lerp(tmpScaleVec, 0.12);
          rig.spinMeshA.rotation.y += dt * (isPhaseActive ? 1.15 : 0.32);
          rig.spinMeshA.rotation.x += dt * (isPhaseActive ? 0.45 : 0.12);
          if (rig.spinMeshB) rig.spinMeshB.rotation.z -= dt * (isPhaseActive ? 0.95 : 0.25);

          const pMat = rig.primaryMat as THREE.MeshBasicMaterial;
          const sMat = rig.secondaryMat as THREE.MeshBasicMaterial;
          if (isSelected || isHovered || isPhaseActive) {
            pMat.color.setHex(0xffffff);
            pMat.opacity = 0.88;
            sMat.opacity = 0.96;
          } else {
            pMat.color.setHex(0xe4e4e7);
            pMat.opacity = 0.42;
            sMat.opacity = 0.68;
          }
        }
      }
      haloIntensityAttr.needsUpdate = true;

      if (flyRef.current.active) {
        camera.position.lerp(flyRef.current.pos, 0.08);
        controls.target.lerp(flyRef.current.target, 0.08);
        if (
          camera.position.distanceTo(flyRef.current.pos) < 0.6 &&
          controls.target.distanceTo(flyRef.current.target) < 0.4
        ) {
          flyRef.current.active = false;
        }
      }

      controls.update();
      composer.render();

      fpsFrames += 1;
      if (now - fpsLast >= 500) {
        const fps = Math.round((fpsFrames * 1000) / (now - fpsLast));
        callbacksRef.current.onRenderStats?.({
          fps,
          drawCalls: 22,
          strands: TOTAL_FUNCTIONAL_STRANDS,
        });
        fpsFrames = 0;
        fpsLast = now;
      }

      // Project 3D node positions onto 2D HUD overlay pills
      const vw = container.clientWidth || initW;
      const vh = container.clientHeight || initH;
      for (const rig of nodeRigs) {
        const el = labelRefs.current[rig.spec.id];
        if (!el) continue;
        projVec.copy(rig.worldPos);
        projVec.y += rig.spec.id === "core" ? 18 : 13;
        projVec.project(camera);
        if (projVec.z > 1 || projVec.z < -1) {
          el.style.opacity = "0";
          el.style.pointerEvents = "none";
          continue;
        }
        const sx = (projVec.x * 0.5 + 0.5) * vw;
        const sy = (-projVec.y * 0.5 + 0.5) * vh;
        el.style.opacity = "1";
        el.style.pointerEvents = "auto";
        el.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -100%)`;
      }

      // Hover-only stream midpoint pills
      for (const sr of streamRigs) {
        const pill = streamPillRefs.current[sr.id];
        if (!pill) continue;
        const showPill = hoveredStreamId === sr.id || cur.selectedStream === sr.id;
        if (!showPill) {
          pill.style.opacity = "0";
          pill.style.pointerEvents = "none";
          continue;
        }
        projVec.copy(sr.midpoint);
        projVec.project(camera);
        if (projVec.z > 1 || projVec.z < -1) {
          pill.style.opacity = "0";
          pill.style.pointerEvents = "none";
          continue;
        }
        const sx = (projVec.x * 0.5 + 0.5) * vw;
        const sy = (-projVec.y * 0.5 + 0.5) * vh;
        pill.style.opacity = "1";
        pill.style.pointerEvents = "auto";
        pill.style.transform = `translate3d(${sx}px, ${sy}px, 0) translate(-50%, -50%)`;
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      resizeObserver.disconnect();
      controls.removeEventListener("start", cancelFlyOnUserInput);
      controls.dispose();
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("pointerleave", onPointerLeave);
      for (const d of disposables) d.dispose();
      bloomPass.dispose();
      composer.renderTarget1.dispose();
      composer.renderTarget2.dispose();
      composer.dispose();
      renderer.renderLists.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [liveBridgeRef]);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden bg-[#000000]">
      {/* Hover-Only Stream Midpoint Pills */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {SPATIAL_STREAMS.map((streamSpec) => (
          <button
            key={streamSpec.id}
            ref={(el) => {
              streamPillRefs.current[streamSpec.id] = el;
            }}
            type="button"
            onClick={(e) => {
              callbacksRef.current.onSelectStream(streamSpec.id);
              callbacksRef.current.onStreamAnchorChange({
                streamId: streamSpec.id,
                x: e.clientX,
                y: e.clientY,
                pinned: true,
              });
            }}
            style={{ left: 0, top: 0, opacity: 0, willChange: "transform, opacity" }}
            className="absolute border border-white/40 bg-[#050506]/92 px-2.5 py-1 font-mono text-[10.5px] text-white backdrop-blur-md transition-opacity cursor-pointer"
          >
            {getStreamLiveMetric(streamSpec, state, isTh)}
          </button>
        ))}

        {/* 3D Projected HUD Cards — Crisp Monochrome B&W (minimal #93B9E8 dot only when active) */}
        {SPATIAL_NODES.map((spec) => {
          const isSelected = state.selectedNode === spec.id;
          const isActive = spec.activePhases.includes(state.phase);
          const bracketColor = isSelected
            ? "border-[#93B9E8]"
            : isActive
            ? "border-white/75"
            : "border-white/25";
          return (
            <button
              key={spec.id}
              ref={(el) => {
                labelRefs.current[spec.id] = el;
              }}
              type="button"
              onClick={() => {
                callbacksRef.current.onSelectNode(spec.id);
                callbacksRef.current.onStreamAnchorChange(null);
              }}
              style={{ left: 0, top: 0, willChange: "transform" }}
              className={`absolute border px-2.5 py-1.5 text-left font-mono backdrop-blur-md transition-colors cursor-pointer ${
                isSelected
                  ? "border-[#93B9E8]/80 bg-[#050507]/94 text-white"
                  : isActive
                  ? "border-white/40 bg-[#040406]/92 text-white"
                  : "border-white/[0.14] bg-[#020203]/88 text-[#E4E4E7] hover:border-white/50"
              }`}
            >
              <span className={`pointer-events-none absolute -left-[1px] -top-[1px] h-2 w-2 border-l-2 border-t-2 ${bracketColor}`} />
              <span className={`pointer-events-none absolute -right-[1px] -top-[1px] h-2 w-2 border-r-2 border-t-2 ${bracketColor}`} />
              <span className={`pointer-events-none absolute -bottom-[1px] -left-[1px] h-2 w-2 border-b-2 border-l-2 ${bracketColor}`} />
              <span className={`pointer-events-none absolute -bottom-[1px] -right-[1px] h-2 w-2 border-b-2 border-r-2 ${bracketColor}`} />

              <div className="flex items-center gap-2 text-[12px] leading-snug">
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                    state.connectionStatus === "OFFLINE"
                      ? "bg-rose-400"
                      : isSelected || isActive
                      ? "bg-[#93B9E8] animate-pulse"
                      : "bg-white/45"
                  }`}
                />
                <span className="text-[10.5px] font-medium text-[#A1A1AA]">{spec.code}</span>
                <span className="font-semibold text-white">{spec.label}</span>
              </div>
              <div className="mt-0.5 text-[11px] text-[#D4D4D8] tabular-nums leading-snug">
                {getNodeLiveMetric(spec, state, isTh)}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
