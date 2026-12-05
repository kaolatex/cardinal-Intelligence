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
  DataStreamId,
  SpatialNodeId,
} from "./useCortexEngine";
import {
  OVERVIEW_CAMERA,
  SPATIAL_NODES,
  SPATIAL_STREAMS,
  type SpatialNodeSpec,
} from "./cortexSpatialLayout";

export interface StreamAnchorScreenPos {
  streamId: DataStreamId;
  x: number;
  y: number;
  pinned: boolean;
}

interface SpatialWhiteboard3DProps {
  state: CortexEngineState;
  isTh: boolean;
  cameraResetSeq: number;
  onSelectNode: (id: SpatialNodeId | null) => void;
  onSelectStream: (id: DataStreamId | null) => void;
  onStreamAnchorChange: (anchor: StreamAnchorScreenPos | null) => void;
  onFps?: (fps: number) => void;
}

const MANIFOLD_X = 110;
const MANIFOLD_Z = 100;
const MANIFOLD_GRID_COUNT = MANIFOLD_X * MANIFOLD_Z; // 11,000 points
const DUST_COUNT = 1500; // 12,500 total bokeh points
const FIBER_TRACTS = 144;
const FIBER_SEGMENTS = 28;
const STREAM_SAMPLES = 64;
const PACKETS_PER_STREAM = 60;
const TOTAL_PACKETS = SPATIAL_STREAMS.length * PACKETS_PER_STREAM; // 420 GPU packets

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

function getNodeLiveMetric(spec: SpatialNodeSpec, state: CortexEngineState): string {
  switch (spec.id) {
    case "core":
      return state.isRunning
        ? `${state.phase} · E=${state.logicEnergy.toFixed(3)}`
        : state.converged
        ? `CONVERGED · E=${state.logicEnergy.toFixed(3)}`
        : `E=${state.logicEnergy.toFixed(3)}`;
    case "prg":
      return `RES ${state.resonanceScore.toFixed(1)}% · s=${state.surpriseEntropy.toFixed(2)}`;
    case "pim":
      return `α=${state.pimAlpha.toFixed(4)} · ${state.surpriseEntropy > state.tuners.surpriseLockThreshold ? "LOCK" : "EMA"}`;
    case "dsl":
      return `${state.dslCompleted}/${state.tuners.maxDslIterations} · E=${state.logicEnergy.toFixed(3)}`;
    case "broca":
      return state.brocaModelReady ? "OLLAMA Q4_K_M" : state.backendOnline ? "BRIDGE SSE" : "SIM Q4_K_M";
    case "aic":
      return `${state.mindSnapshot.intentAlignmentPct.toFixed(1)}% ALIGN`;
  }
}

export function SpatialWhiteboard3D({
  state,
  isTh,
  cameraResetSeq,
  onSelectNode,
  onSelectStream,
  onStreamAnchorChange,
  onFps,
}: SpatialWhiteboard3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const labelRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const stateRef = useRef<CortexEngineState>(state);
  const callbacksRef = useRef({
    onSelectNode,
    onSelectStream,
    onStreamAnchorChange,
    onFps,
  });

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    callbacksRef.current = {
      onSelectNode,
      onSelectStream,
      onStreamAnchorChange,
      onFps,
    };
  }, [onSelectNode, onSelectStream, onStreamAnchorChange, onFps]);

  // Camera fly-to trigger stored in a ref so the animation loop moves smoothly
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

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050505, 0.00145);

    const camera = new THREE.PerspectiveCamera(44, initW / initH, 0.5, 1400);
    camera.position.set(...OVERVIEW_CAMERA.pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
      alpha: false,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setSize(initW, initH);
    renderer.setClearColor(0x050505, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    container.appendChild(renderer.domElement);

    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(initW, initH),
      1.05,
      0.5,
      0.18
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
    // 1. Infinite Spatial Polar Grid & Crosshairs at y = -60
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
        opacity: 0.07,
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
      opacity: 0.06,
      depthWrite: false,
    });
    gridGroup.add(new THREE.LineSegments(crossGeo, crossMat));
    disposables.push(crossGeo, crossMat);

    // ------------------------------------------------------------------------
    // 2. 12,500-Point 384-D Latent Manifold Field (Simplex Noise + GLSL Bokeh)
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
          vec3 silver = vec3(0.62, 0.64, 0.70);
          vec3 white = vec3(1.0, 1.0, 1.0);
          vec3 amber = vec3(0.98, 0.66, 0.10);
          vec3 col = mix(silver, white, smoothstep(0.25, 0.72, vGate));
          col = mix(col, amber, smoothstep(uThreshold, 0.96, vGate));
          gl_FragColor = vec4(col, bokeh * (0.20 + vGate * 0.48));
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
    // 3. 144 Fiber-Optic Background Funnel Tracts Through Core (0,0,0)
    // ------------------------------------------------------------------------
    const fVerts = new Float32Array(FIBER_TRACTS * FIBER_SEGMENTS * 2 * 3);
    const fCols = new Float32Array(FIBER_TRACTS * FIBER_SEGMENTS * 2 * 3);
    const silverCol = new THREE.Color(0xa1a1aa);
    const amberCol = new THREE.Color(0xf59e0b);
    const tmpCol = new THREE.Color();
    let fPtr = 0;

    for (let i = 0; i < FIBER_TRACTS; i++) {
      const half = FIBER_TRACTS / 2;
      const isLeft = i < half;
      const lane = ((i % half) / (half - 1)) * 2 - 1;
      const zOff = (rand() - 0.5) * 90;
      const yPinch = (rand() - 0.5) * 8;
      const yOuter = lane * 68 + (rand() - 0.5) * 14;
      const curve = isLeft
        ? new THREE.CubicBezierCurve3(
            new THREE.Vector3(-180, yOuter, zOff),
            new THREE.Vector3(-102, yOuter * 0.68, zOff * 0.55),
            new THREE.Vector3(-42, yPinch, zOff * 0.14),
            new THREE.Vector3(0, 0, 0)
          )
        : new THREE.CubicBezierCurve3(
            new THREE.Vector3(0, 0, 0),
            new THREE.Vector3(42, yPinch, zOff * 0.14),
            new THREE.Vector3(102, yOuter * 0.68, zOff * 0.55),
            new THREE.Vector3(180, yOuter, zOff)
          );
      const pts = curve.getPoints(FIBER_SEGMENTS);
      for (let s = 0; s < FIBER_SEGMENTS; s++) {
        const a = pts[s];
        const b = pts[s + 1];
        const proxA = isLeft ? Math.pow(s / FIBER_SEGMENTS, 2) : Math.pow(1 - s / FIBER_SEGMENTS, 2);
        const proxB = isLeft ? Math.pow((s + 1) / FIBER_SEGMENTS, 2) : Math.pow(1 - (s + 1) / FIBER_SEGMENTS, 2);

        fVerts[fPtr * 3] = a.x;
        fVerts[fPtr * 3 + 1] = a.y;
        fVerts[fPtr * 3 + 2] = a.z;
        tmpCol.lerpColors(silverCol, amberCol, proxA * 0.8);
        fCols[fPtr * 3] = tmpCol.r;
        fCols[fPtr * 3 + 1] = tmpCol.g;
        fCols[fPtr * 3 + 2] = tmpCol.b;
        fPtr++;

        fVerts[fPtr * 3] = b.x;
        fVerts[fPtr * 3 + 1] = b.y;
        fVerts[fPtr * 3 + 2] = b.z;
        tmpCol.lerpColors(silverCol, amberCol, proxB * 0.8);
        fCols[fPtr * 3] = tmpCol.r;
        fCols[fPtr * 3 + 1] = tmpCol.g;
        fCols[fPtr * 3 + 2] = tmpCol.b;
        fPtr++;
      }
    }

    const fiberGeo = new THREE.BufferGeometry();
    fiberGeo.setAttribute("position", new THREE.BufferAttribute(fVerts, 3));
    fiberGeo.setAttribute("color", new THREE.BufferAttribute(fCols, 3));
    const fiberMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    scene.add(new THREE.LineSegments(fiberGeo, fiberMat));
    disposables.push(fiberGeo, fiberMat);

    // ------------------------------------------------------------------------
    // 4. Clickable 3D Core & 5 Cognitive Module Sculptures + Hitboxes
    // ------------------------------------------------------------------------
    const raycastTargets: THREE.Object3D[] = [];
    interface NodeRig {
      spec: SpatialNodeSpec;
      group: THREE.Group;
      primaryMat: THREE.Material;
      secondaryMat: THREE.Material;
      spinMeshA: THREE.Object3D;
      spinMeshB?: THREE.Object3D;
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

      if (spec.geometryKind === "core") {
        const sGeo = new THREE.SphereGeometry(5.2, 28, 28);
        const sMat = new THREE.MeshBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.94,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const sphere = new THREE.Mesh(sGeo, sMat);
        group.add(sphere);

        const icoGeo = new THREE.IcosahedronGeometry(11.2, 1);
        const icoWire = new THREE.WireframeGeometry(icoGeo);
        const wMat = new THREE.LineBasicMaterial({
          color: 0xf59e0b,
          transparent: true,
          opacity: 0.55,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const wireMesh = new THREE.LineSegments(icoWire, wMat);
        group.add(wireMesh);

        const t1Geo = new THREE.TorusGeometry(15.5, 0.25, 12, 72);
        const t1Mat = new THREE.MeshBasicMaterial({
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.72,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const ringA = new THREE.Mesh(t1Geo, t1Mat);
        ringA.rotation.x = Math.PI * 0.35;
        group.add(ringA);

        const t2Geo = new THREE.TorusGeometry(19.0, 0.18, 12, 72);
        const t2Mat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          opacity: 0.36,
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
          color: 0xf59e0b,
          transparent: true,
          opacity: 0.75,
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
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.65,
        });
        const core = new THREE.Mesh(cGeo, cMat);
        group.add(core);

        disposables.push(gGeo, gMat, cGeo, cMat);
        primaryMat = gMat;
        secondaryMat = cMat;
        spinMeshA = outer;
        spinMeshB = core;
      } else if (spec.geometryKind === "dialectic") {
        // Interlocking dual octahedra (Proposer <-> Arbiter)
        const d1Geo = new THREE.OctahedronGeometry(7.2, 0);
        const d1Mat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          wireframe: true,
          transparent: true,
          opacity: 0.52,
        });
        const m1 = new THREE.Mesh(d1Geo, d1Mat);
        m1.position.x = -3.8;
        group.add(m1);

        const d2Geo = new THREE.OctahedronGeometry(7.2, 0);
        const d2Mat = new THREE.MeshBasicMaterial({
          color: 0xf59e0b,
          wireframe: true,
          transparent: true,
          opacity: 0.65,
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
          color: 0xfbbf24,
          transparent: true,
          opacity: 0.72,
        });
        const orb = new THREE.Mesh(sGeo, sMat);
        group.add(orb);

        disposables.push(pGeo, pMat, sGeo, sMat);
        primaryMat = pMat;
        secondaryMat = sMat;
        spinMeshA = prism;
        spinMeshB = orb;
      } else {
        // AIC Dome + Ring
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
          color: 0xf59e0b,
          transparent: true,
          opacity: 0.68,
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

      // Raycast hitbox sphere
      const hitGeo = new THREE.SphereGeometry(spec.hitRadius, 12, 12);
      const hitMat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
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
        worldPos: new THREE.Vector3(...spec.position),
      });
    }

    // ------------------------------------------------------------------------
    // 5. Interactive Data Streams + TubeGeometry Hitboxes + 420 GPU Packets
    // ------------------------------------------------------------------------
    const streamLookup = new Float32Array(SPATIAL_STREAMS.length * STREAM_SAMPLES * 3);
    interface StreamRig {
      id: DataStreamId;
      activePhases: SpatialNodeSpec["activePhases"];
      lineMat: THREE.LineBasicMaterial;
    }
    const streamRigs: StreamRig[] = [];

    SPATIAL_STREAMS.forEach((streamSpec, sIdx) => {
      const [p0, p1, p2, p3] = streamSpec.points.map((pt) => new THREE.Vector3(...pt));
      const curve = new THREE.CubicBezierCurve3(p0, p1, p2, p3);

      for (let k = 0; k < STREAM_SAMPLES; k++) {
        const pt = curve.getPoint(k / (STREAM_SAMPLES - 1));
        const base = (sIdx * STREAM_SAMPLES + k) * 3;
        streamLookup[base] = pt.x;
        streamLookup[base + 1] = pt.y;
        streamLookup[base + 2] = pt.z;
      }

      const linePts = curve.getPoints(48);
      const lineGeo = new THREE.BufferGeometry().setFromPoints(linePts);
      const lineMat = new THREE.LineBasicMaterial({
        color: 0xa1a1aa,
        transparent: true,
        opacity: 0.36,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const line = new THREE.Line(lineGeo, lineMat);
      scene.add(line);
      disposables.push(lineGeo, lineMat);

      // Raycast hitbox tube around stream
      const tubeGeo = new THREE.TubeGeometry(curve, 36, 3.6, 6, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
      tubeMesh.userData = { kind: "stream", streamId: streamSpec.id };
      scene.add(tubeMesh);
      raycastTargets.push(tubeMesh);
      disposables.push(tubeGeo, tubeMat);

      streamRigs.push({
        id: streamSpec.id,
        activePhases: streamSpec.activePhases,
        lineMat,
      });
    });

    // 420 glowing data packets traveling along streams
    const pktPos = new Float32Array(TOTAL_PACKETS * 3);
    const pktCol = new Float32Array(TOTAL_PACKETS * 3);
    const pktSize = new Float32Array(TOTAL_PACKETS);
    const pktStreamIdx = new Uint8Array(TOTAL_PACKETS);
    const pktT = new Float32Array(TOTAL_PACKETS);
    const pktSpeed = new Float32Array(TOTAL_PACKETS);

    for (let i = 0; i < TOTAL_PACKETS; i++) {
      const sIdx = Math.floor(i / PACKETS_PER_STREAM);
      const tInit = ((i % PACKETS_PER_STREAM) / PACKETS_PER_STREAM + rand() * 0.02) % 1;
      pktStreamIdx[i] = sIdx;
      pktT[i] = tInit;
      pktSpeed[i] = 0.22 + rand() * 0.24;
      pktSize[i] = 2.4 + rand() * 2.4;

      const sampleIdx = Math.min(STREAM_SAMPLES - 1, Math.floor(tInit * (STREAM_SAMPLES - 1)));
      const base = (sIdx * STREAM_SAMPLES + sampleIdx) * 3;
      pktPos[i * 3] = streamLookup[base];
      pktPos[i * 3 + 1] = streamLookup[base + 1];
      pktPos[i * 3 + 2] = streamLookup[base + 2];
      pktCol[i * 3] = 1;
      pktCol[i * 3 + 1] = 1;
      pktCol[i * 3 + 2] = 1;
    }

    const pktGeo = new THREE.BufferGeometry();
    const pktPosAttr = new THREE.BufferAttribute(pktPos, 3);
    pktPosAttr.setUsage(THREE.DynamicDrawUsage);
    const pktColAttr = new THREE.BufferAttribute(pktCol, 3);
    pktColAttr.setUsage(THREE.DynamicDrawUsage);
    pktGeo.setAttribute("position", pktPosAttr);
    pktGeo.setAttribute("aColor", pktColAttr);
    pktGeo.setAttribute("aSize", new THREE.BufferAttribute(pktSize, 1));
    pktGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 320);

    const pktMat = new THREE.ShaderMaterial({
      vertexShader: /* glsl */ `
        attribute float aSize;
        attribute vec3 aColor;
        varying vec3 vColor;
        void main() {
          vColor = aColor;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * (250.0 / max(1.0, -mvPos.z));
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        void main() {
          float d = length(gl_PointCoord - vec2(0.5)) * 2.0;
          if (d > 1.0) discard;
          float alpha = pow(max(0.0, 1.0 - d), 2.1);
          gl_FragColor = vec4(vColor, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const packetPoints = new THREE.Points(pktGeo, pktMat);
    scene.add(packetPoints);
    disposables.push(pktGeo, pktMat);

    // ------------------------------------------------------------------------
    // 6. Raycaster Interaction (Hover & Click separated from Orbit drag)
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
      if (dist > 5) return; // Ignore orbit/pan drag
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
    // 7. ResizeObserver & Animation Loop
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
      bloomPass.setSize(w, h);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let lastTime = -1;
    let waveTime = 0;
    let fpsFrames = 0;
    let fpsLast = performance.now();
    const projVec = new THREE.Vector3();
    const whiteC = new THREE.Color(0xffffff);
    const amberC = new THREE.Color(0xfbbf24);
    const dimC = new THREE.Color(0x9ca3af);
    const maxSampleIdx = STREAM_SAMPLES - 1;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = lastTime < 0 ? 0.016 : Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
      lastTime = now;

      fpsFrames += 1;
      if (now - fpsLast >= 500) {
        callbacksRef.current.onFps?.(Math.round((fpsFrames * 1000) / (now - fpsLast)));
        fpsFrames = 0;
        fpsLast = now;
      }

      const cur = stateRef.current;
      const surprise = Number.isFinite(cur.surpriseEntropy) ? cur.surpriseEntropy : 0.12;
      const energy = Number.isFinite(cur.logicEnergy) ? cur.logicEnergy : 0.14;
      const gate = Number.isFinite(cur.tuners.gateThreshold) ? cur.tuners.gateThreshold : 0.15;
      const isConverged = energy < gate;

      // Update Simplex-Noise 384-D Manifold floor
      const amp = 7.5 + surprise * 13;
      const freq = 0.014 + surprise * 0.011;
      waveTime += dt * (0.35 + surprise * 0.85 + (cur.isRunning ? 0.45 : 0));
      manifoldMat.uniforms.uThreshold.value = isConverged ? 0.62 : 0.78;

      for (let i = 0; i < MANIFOLD_GRID_COUNT; i++) {
        const x = mBaseXZ[i * 2];
        const z = mBaseXZ[i * 2 + 1];
        const n =
          noise2D(x * freq + waveTime * 0.45, z * freq - waveTime * 0.25) +
          0.4 * noise2D(x * freq * 2.0 - waveTime * 0.3, z * freq * 2.0 + waveTime * 0.2);
        const y = n * amp - 58;
        mPos[i * 3 + 1] = y;
        mGate[i] = Math.min(1, Math.max(0, (y + 72) / 34 + (isConverged ? 0.16 : 0)));
      }
      mPosAttr.needsUpdate = true;
      mGateAttr.needsUpdate = true;

      // Animate Core & 5 Cognitive Module Rigs
      for (const rig of nodeRigs) {
        const isPhaseActive = rig.spec.activePhases.includes(cur.phase);
        const isSelected = cur.selectedNode === rig.spec.id;
        const isHovered = hoveredNodeId === rig.spec.id;
        const targetScale = isHovered || isSelected ? 1.16 : isPhaseActive ? 1.08 : 1.0;

        if (rig.spec.id === "core") {
          const breath = Math.sin(now * 0.001 * (cur.isRunning ? 5.2 : 2.1));
          rig.group.scale.setScalar(targetScale * (0.94 + energy * 0.32 + breath * 0.05));
          rig.spinMeshA.rotation.z += dt * (0.55 + surprise * 1.1);
          if (rig.spinMeshB) {
            rig.spinMeshB.rotation.y += dt * (0.38 + energy * 0.85);
            rig.spinMeshB.rotation.x += dt * 0.2;
          }
        } else {
          rig.group.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.12);
          rig.spinMeshA.rotation.y += dt * (isPhaseActive ? 1.15 : 0.32);
          rig.spinMeshA.rotation.x += dt * (isPhaseActive ? 0.45 : 0.12);
          if (rig.spinMeshB) rig.spinMeshB.rotation.z -= dt * (isPhaseActive ? 0.95 : 0.25);

          const pMat = rig.primaryMat as THREE.MeshBasicMaterial;
          const sMat = rig.secondaryMat as THREE.MeshBasicMaterial;
          if (isSelected || isHovered || isPhaseActive) {
            pMat.color.setHex(0xfbbf24);
            pMat.opacity = 0.88;
            sMat.opacity = 0.95;
          } else {
            pMat.color.setHex(0xffffff);
            pMat.opacity = 0.42;
            sMat.opacity = 0.65;
          }
        }
      }

      // Animate 7 Interactive Streams & 420 GPU Signal Packets
      for (const sr of streamRigs) {
        const isStreamActive = sr.activePhases.includes(cur.phase);
        const isFocused = hoveredStreamId === sr.id || cur.selectedStream === sr.id;
        if (isFocused || isStreamActive) {
          sr.lineMat.color.setHex(0xfbbf24);
          sr.lineMat.opacity = isFocused ? 0.92 : 0.72;
        } else {
          sr.lineMat.color.setHex(0xa1a1aa);
          sr.lineMat.opacity = 0.24;
        }
      }

      for (let i = 0; i < TOTAL_PACKETS; i++) {
        const sIdx = pktStreamIdx[i];
        const sr = streamRigs[sIdx];
        const active = sr.activePhases.includes(cur.phase) || hoveredStreamId === sr.id || cur.selectedStream === sr.id;
        const speedBoost = active ? 2.1 + surprise * 1.4 : 0.72 + surprise * 0.6;
        let t = pktT[i] + pktSpeed[i] * speedBoost * dt;
        t = Number.isFinite(t) ? t - Math.floor(t) : 0;
        pktT[i] = t;

        const fs = Math.max(0, Math.min(maxSampleIdx, t * maxSampleIdx));
        const s0 = Math.max(0, Math.min(maxSampleIdx, Math.floor(fs)));
        const s1 = Math.min(maxSampleIdx, s0 + 1);
        const frac = fs - s0;
        const b0 = (sIdx * STREAM_SAMPLES + s0) * 3;
        const b1 = (sIdx * STREAM_SAMPLES + s1) * 3;

        pktPos[i * 3] = streamLookup[b0] + (streamLookup[b1] - streamLookup[b0]) * frac;
        pktPos[i * 3 + 1] = streamLookup[b0 + 1] + (streamLookup[b1 + 1] - streamLookup[b0 + 1]) * frac;
        pktPos[i * 3 + 2] = streamLookup[b0 + 2] + (streamLookup[b1 + 2] - streamLookup[b0 + 2]) * frac;

        const c = active ? amberC : i % 3 === 0 ? whiteC : dimC;
        pktCol[i * 3] = c.r;
        pktCol[i * 3 + 1] = c.g;
        pktCol[i * 3 + 2] = c.b;
      }
      pktPosAttr.needsUpdate = true;
      pktColAttr.needsUpdate = true;

      // Smooth Fly-to camera interpolation when user selects a node or resets view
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
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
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
  }, []);

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden bg-[#050505]">
      {/* 3D Projected HUD Pills for Convergence Core + 5 Cognitive Modules */}
      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {SPATIAL_NODES.map((spec) => {
          const isSelected = state.selectedNode === spec.id;
          const isActive = spec.activePhases.includes(state.phase);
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
              className={`absolute border px-2 py-1 text-left font-mono backdrop-blur-md transition-colors cursor-pointer ${
                isSelected
                  ? "border-amber-400 bg-amber-950/55 text-[#FBBF24] shadow-[0_0_18px_rgba(245,158,11,0.35)]"
                  : isActive
                  ? "border-amber-500/60 bg-[#0A0A0C]/85 text-white"
                  : "border-white/15 bg-[#0A0A0C]/75 text-[#D4D4D8] hover:border-white/50 hover:text-white"
              }`}
            >
              <div className="flex items-center gap-1.5 text-[8.5px] tracking-[0.16em]">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    isSelected || isActive ? "bg-[#F59E0B]" : "bg-white/40"
                  }`}
                />
                <span className="text-[#71717A]">{spec.code}</span>
                <span className="font-semibold text-white">{spec.label}</span>
              </div>
              <div className="mt-0.5 text-[8.5px] text-[#A1A1AA] tabular-nums">
                {getNodeLiveMetric(spec, state)}
              </div>
            </button>
          );
        })}
      </div>

      {/* Subtle Bottom-Left Spatial Controls Legend */}
      <div className="pointer-events-none fixed bottom-24 left-3 z-20 hidden border border-white/[0.08] bg-[#0A0A0C]/75 px-2.5 py-1 font-mono text-[9px] tracking-[0.15em] text-[#71717A] backdrop-blur-md lg:block">
        {isTh
          ? "ลาก: หมุน | คลิกขวา: เลื่อนกระดาน | สโครล: ซูม | คลิกโหนดหรือเส้นแสงเพื่อเจาะลึก"
          : "DRAG: ORBIT · RIGHT-DRAG: PAN · SCROLL: ZOOM · CLICK NODES OR STREAMS TO INSPECT"}
      </div>
    </div>
  );
}
