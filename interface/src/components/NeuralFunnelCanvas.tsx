"use client";

import React, { useEffect, useRef } from "react";
import { TargetNodeId, useNodeTargets } from "@/context/NodeTargetContext";

interface MeshNode {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
}

interface MeshPulse {
  fromIdx: number;
  toIdx: number;
  t: number;
  speed: number;
}

interface FunnelParticle {
  side: -1 | 1; // -1 = left edge, 1 = right edge
  startYFrac: number; // 0..1 vertical spread along edge
  pinchOffset: number; // funnel compression curve variance
  t: number; // 0..1 progress along cubic bezier
  speed: number;
  targetId: TargetNodeId | "center";
  size: number;
  alpha: number;
  trailLen: number;
}

interface PulseRing {
  x: number;
  y: number;
  targetId: TargetNodeId;
  radius: number;
  maxRadius: number;
  alpha: number;
  lineWidth: number;
}

interface ConduitBead {
  from: TargetNodeId;
  to: TargetNodeId;
  t: number;
  speed: number;
  size: number;
}

interface RectPoint {
  id: TargetNodeId;
  group: "brain" | "phase";
  x: number;
  y: number;
  w: number;
  h: number;
}

const MESH_NODE_COUNT = 46;
const MESH_PULSE_COUNT = 18;
const MESH_LINK_DIST = 190;
const FUNNEL_PARTICLE_COUNT = 175;

const CONDUIT_PAIRS: Array<[TargetNodeId, TargetNodeId]> = [
  ["prg", "pim"],
  ["pim", "dsl"],
  ["dsl", "aic"],
  ["aic", "prg"],
  ["phase-1", "phase-2"],
  ["phase-2", "phase-3"],
  ["phase-3", "phase-4"],
  ["phase-4", "phase-5"],
];

function cubicBezier(
  t: number,
  p0: number,
  p1: number,
  p2: number,
  p3: number
): number {
  const u = 1 - t;
  return (
    u * u * u * p0 +
    3 * u * u * t * p1 +
    3 * u * t * t * p2 +
    t * t * t * p3
  );
}

export function NeuralFunnelCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { getTargetsMap, effectiveFocusId, isSimulating } = useNodeTargets();

  const focusRef = useRef<TargetNodeId | null>(effectiveFocusId);
  const simulatingRef = useRef<boolean>(isSimulating);
  const prevFocusRef = useRef<TargetNodeId | null>(null);
  const pulseRingsRef = useRef<PulseRing[]>([]);

  focusRef.current = effectiveFocusId;
  simulatingRef.current = isSimulating;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: true });
    if (!ctx) return;

    let animationFrameId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    // Layer 1: Ambient Neural Mesh nodes
    const meshNodes: MeshNode[] = Array.from({ length: MESH_NODE_COUNT }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 14,
      vy: (Math.random() - 0.5) * 14,
      radius: 1 + Math.random() * 1.4,
    }));

    const meshPulses: MeshPulse[] = Array.from({ length: MESH_PULSE_COUNT }, (_, i) => ({
      fromIdx: i % MESH_NODE_COUNT,
      toIdx: (i + 3) % MESH_NODE_COUNT,
      t: Math.random(),
      speed: 0.28 + Math.random() * 0.35,
    }));

    // Layer 2: Node-Targeted Particle Funnel pool
    const funnelParticles: FunnelParticle[] = Array.from(
      { length: FUNNEL_PARTICLE_COUNT },
      () => ({
        side: Math.random() < 0.5 ? -1 : 1,
        startYFrac: 0.04 + Math.random() * 0.92,
        pinchOffset: (Math.random() - 0.5) * 210,
        t: Math.random(),
        speed: 0.24 + Math.random() * 0.34,
        targetId: "center",
        size: 0.75 + Math.random() * 1.35,
        alpha: 0.26 + Math.random() * 0.56,
        trailLen: 0.045 + Math.random() * 0.065,
      })
    );

    // Inter-node conduit beads
    const conduitBeads: ConduitBead[] = CONDUIT_PAIRS.flatMap(([from, to]) => [
      { from, to, t: Math.random(), speed: 0.42, size: 2.3 },
      { from, to, t: (Math.random() + 0.5) % 1, speed: 0.42, size: 1.6 },
    ]);

    const spawnPulseRing = (x: number, y: number, targetId: TargetNodeId, strong: boolean) => {
      pulseRingsRef.current.push({
        x,
        y,
        targetId,
        radius: 14,
        maxRadius: strong ? 128 : 92,
        alpha: strong ? 0.62 : 0.42,
        lineWidth: strong ? 1.5 : 1.0,
      });
    };

    const pickTargetForParticle = (
      visible: RectPoint[],
      focusId: TargetNodeId | null
    ): TargetNodeId | "center" => {
      if (visible.length === 0) return "center";
      if (focusId && visible.some((v) => v.id === focusId)) {
        // Gravity Shift: pull ~74% of funnel stream into the focused/simulated node
        if (Math.random() < 0.74) return focusId;
      }
      return visible[Math.floor(Math.random() * visible.length)].id;
    };

    let lastTime = performance.now();
    let periodicRingTimer = 0;

    const render = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      ctx.clearRect(0, 0, width, height);

      // Sample real DOM coordinates of registered brain & phase nodes
      const targetsMap = getTargetsMap();
      const visibleMap = new Map<TargetNodeId, RectPoint>();
      const visibleList: RectPoint[] = [];

      targetsMap.forEach((entry) => {
        const rect = entry.element.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) return;
        if (rect.bottom < -120 || rect.top > height + 120) return;
        const point: RectPoint = {
          id: entry.id,
          group: entry.group,
          x: rect.left + rect.width * 0.5,
          y: rect.top + rect.height * 0.5,
          w: rect.width,
          h: rect.height,
        };
        visibleMap.set(entry.id, point);
        visibleList.push(point);
      });

      const currentFocus = focusRef.current;
      const simulating = simulatingRef.current;

      // Trigger burst Pulse Rings whenever focus shifts to a new node
      if (currentFocus && currentFocus !== prevFocusRef.current) {
        const focusedPt = visibleMap.get(currentFocus);
        if (focusedPt) {
          spawnPulseRing(focusedPt.x, focusedPt.y, currentFocus, simulating);
        }
      }
      prevFocusRef.current = currentFocus;

      // Periodic subtle pulse ring while hovering or simulating a node
      if (currentFocus) {
        periodicRingTimer += dt;
        const ringCadence = simulating ? 0.42 : 0.95;
        if (periodicRingTimer >= ringCadence) {
          periodicRingTimer = 0;
          const focusedPt = visibleMap.get(currentFocus);
          if (focusedPt) {
            spawnPulseRing(focusedPt.x, focusedPt.y, currentFocus, simulating);
          }
        }
      } else {
        periodicRingTimer = 0;
      }

      // =========================================================
      // LAYER 1 — Faint Ambient Neural Mesh (#71717A, 0.12 - 0.16)
      // =========================================================
      for (let i = 0; i < meshNodes.length; i++) {
        const n = meshNodes[i];
        n.x += n.vx * dt;
        n.y += n.vy * dt;
        if (n.x < -30) n.x = width + 30;
        if (n.x > width + 30) n.x = -30;
        if (n.y < -30) n.y = height + 30;
        if (n.y > height + 30) n.y = -30;
      }

      // Draw faint silver-gray neural fibers (#71717A = rgb(113, 113, 122))
      ctx.lineWidth = 0.75;
      for (let i = 0; i < meshNodes.length; i++) {
        const a = meshNodes[i];
        for (let j = i + 1; j < meshNodes.length; j++) {
          const b = meshNodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < MESH_LINK_DIST * MESH_LINK_DIST) {
            const dist = Math.sqrt(distSq);
            const factor = 1 - dist / MESH_LINK_DIST;
            // Opacity strictly in subtle ambient band (0.12 - 0.16 peak)
            const opacity = 0.04 + factor * 0.12;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.strokeStyle = `rgba(113, 113, 122, ${opacity.toFixed(3)})`;
            ctx.stroke();
          }
        }
      }

      // Draw faint mesh vertices
      ctx.fillStyle = "rgba(113, 113, 122, 0.16)";
      for (let i = 0; i < meshNodes.length; i++) {
        const n = meshNodes[i];
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Small faint luminous points traveling along neural fibers
      for (let i = 0; i < meshPulses.length; i++) {
        const p = meshPulses[i];
        p.t += p.speed * dt;
        const a = meshNodes[p.fromIdx];
        const b = meshNodes[p.toIdx];
        const dist = Math.hypot(a.x - b.x, a.y - b.y);

        if (p.t >= 1 || dist > MESH_LINK_DIST * 1.25) {
          // Pick a nearby neighbor edge
          p.fromIdx = Math.floor(Math.random() * meshNodes.length);
          let bestIdx = (p.fromIdx + 1) % meshNodes.length;
          let bestDist = Infinity;
          for (let k = 0; k < meshNodes.length; k++) {
            if (k === p.fromIdx) continue;
            const d = Math.hypot(
              meshNodes[k].x - meshNodes[p.fromIdx].x,
              meshNodes[k].y - meshNodes[p.fromIdx].y
            );
            if (d < MESH_LINK_DIST && d < bestDist) {
              bestDist = d;
              bestIdx = k;
            }
          }
          p.toIdx = bestIdx;
          p.t = 0;
          continue;
        }

        const px = a.x + (b.x - a.x) * p.t;
        const py = a.y + (b.y - a.y) * p.t;
        const pulseAlpha = Math.sin(p.t * Math.PI) * 0.34;
        ctx.beginPath();
        ctx.arc(px, py, 1.35, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(228, 228, 231, ${pulseAlpha.toFixed(3)})`;
        ctx.fill();
      }

      // =========================================================
      // LAYER 2 — Node-Targeted Particle Funnel & Conduits
      // =========================================================
      if (visibleList.length > 0) {
        // 2A. Inter-node curved conduits linking real DOM nodes
        for (let i = 0; i < CONDUIT_PAIRS.length; i++) {
          const [fromId, toId] = CONDUIT_PAIRS[i];
          const fromPt = visibleMap.get(fromId);
          const toPt = visibleMap.get(toId);
          if (!fromPt || !toPt) continue;

          const isHot = currentFocus === fromId || currentFocus === toId;
          const mx = (fromPt.x + toPt.x) * 0.5;
          const my = (fromPt.y + toPt.y) * 0.5 + (fromId === "aic" ? 65 : -24);

          ctx.beginPath();
          ctx.moveTo(fromPt.x, fromPt.y);
          ctx.quadraticCurveTo(mx, my, toPt.x, toPt.y);
          ctx.strokeStyle = isHot
            ? "rgba(255, 255, 255, 0.22)"
            : "rgba(161, 161, 170, 0.09)";
          ctx.lineWidth = isHot ? 1.2 : 0.75;
          ctx.stroke();
        }

        // Animated data pulse beads traveling along inter-node conduits
        for (let i = 0; i < conduitBeads.length; i++) {
          const bead = conduitBeads[i];
          const fromPt = visibleMap.get(bead.from);
          const toPt = visibleMap.get(bead.to);
          if (!fromPt || !toPt) continue;

          const isHot = currentFocus === bead.from || currentFocus === bead.to;
          const mult = simulating && isHot ? 2.1 : isHot ? 1.45 : 1;
          bead.t = (bead.t + bead.speed * mult * dt) % 1;

          const mx = (fromPt.x + toPt.x) * 0.5;
          const my = (fromPt.y + toPt.y) * 0.5 + (bead.from === "aic" ? 65 : -24);
          const u = 1 - bead.t;
          const bx = u * u * fromPt.x + 2 * u * bead.t * mx + bead.t * bead.t * toPt.x;
          const by = u * u * fromPt.y + 2 * u * bead.t * my + bead.t * bead.t * toPt.y;

          ctx.beginPath();
          ctx.arc(bx, by, isHot ? bead.size * 1.25 : bead.size, 0, Math.PI * 2);
          ctx.fillStyle = isHot
            ? "rgba(255, 255, 255, 0.9)"
            : "rgba(212, 212, 216, 0.45)";
          ctx.fill();
        }

        // 2B. Hundreds of curved white-silver light streaks funneling from left/right edges into DOM nodes
        for (let i = 0; i < funnelParticles.length; i++) {
          const p = funnelParticles[i];

          // Resolve target coordinates (reassign if target scrolled out of view)
          let targetPt =
            p.targetId !== "center" ? visibleMap.get(p.targetId) : undefined;

          // If focus shifted, smoothly redirect a portion of particles toward focused node
          if (
            currentFocus &&
            p.targetId !== currentFocus &&
            visibleMap.has(currentFocus) &&
            Math.random() < dt * 1.9
          ) {
            p.targetId = currentFocus;
            targetPt = visibleMap.get(currentFocus);
          }

          if (!targetPt) {
            p.targetId = pickTargetForParticle(visibleList, currentFocus);
            targetPt = p.targetId !== "center" ? visibleMap.get(p.targetId) : undefined;
          }

          const tx = targetPt ? targetPt.x : width * 0.5;
          const ty = targetPt ? targetPt.y : height * 0.5;

          const isTargeted = currentFocus !== null && p.targetId === currentFocus;
          const speedBoost = isTargeted ? (simulating ? 2.25 : 1.65) : 0.85;

          p.t += p.speed * speedBoost * dt;

          if (p.t >= 1) {
            p.t = 0;
            p.side = Math.random() < 0.5 ? -1 : 1;
            p.startYFrac = 0.03 + Math.random() * 0.94;
            p.pinchOffset = (Math.random() - 0.5) * 200;
            p.targetId = pickTargetForParticle(visibleList, currentFocus);
            continue;
          }

          const x0 = p.side === -1 ? -18 : width + 18;
          const y0 = p.startYFrac * height;

          // Funnel pinch control points: wide at screen edge, compressed tightly approaching target node
          const x1 = x0 + (tx - x0) * 0.36;
          const y1 = y0 + (ty - y0) * 0.16 + p.pinchOffset * 0.45;
          const x2 = x0 + (tx - x0) * 0.78;
          const y2 = ty + (y0 - ty) * 0.08 + p.pinchOffset * 0.08;

          const tNow = p.t;
          const tTail = Math.max(0, tNow - p.trailLen * (isTargeted ? 1.5 : 1));

          const xNow = cubicBezier(tNow, x0, x1, x2, tx);
          const yNow = cubicBezier(tNow, y0, y1, y2, ty);
          const xTail = cubicBezier(tTail, x0, x1, x2, tx);
          const yTail = cubicBezier(tTail, y0, y1, y2, ty);

          const fadeIn = Math.min(1, tNow * 4.5);
          const fadeOut = Math.min(1, (1 - tNow) * 5.2);
          const intensityBoost = isTargeted ? (simulating ? 1.45 : 1.2) : 0.58;
          const finalAlpha = Math.min(0.92, fadeIn * fadeOut * p.alpha * intensityBoost);

          if (finalAlpha < 0.015) continue;

          const grad = ctx.createLinearGradient(xTail, yTail, xNow, yNow);
          grad.addColorStop(0, "rgba(255, 255, 255, 0)");
          grad.addColorStop(
            1,
            isTargeted
              ? `rgba(255, 255, 255, ${finalAlpha.toFixed(3)})`
              : `rgba(212, 212, 216, ${finalAlpha.toFixed(3)})`
          );

          ctx.beginPath();
          ctx.moveTo(xTail, yTail);
          ctx.lineTo(xNow, yNow);
          ctx.strokeStyle = grad;
          ctx.lineWidth = isTargeted ? p.size * 1.15 : p.size * 0.8;
          ctx.stroke();

          // Leading white photon head
          if (finalAlpha > 0.22) {
            ctx.beginPath();
            ctx.arc(xNow, yNow, isTargeted ? p.size * 0.95 : p.size * 0.65, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, finalAlpha * 1.2).toFixed(3)})`;
            ctx.fill();
          }
        }
      }

      // 2C. Expanding Monochrome Pulse Rings around focused / simulated DOM nodes
      const rings = pulseRingsRef.current;
      for (let i = rings.length - 1; i >= 0; i--) {
        const ring = rings[i];
        const livePt = visibleMap.get(ring.targetId);
        if (livePt) {
          ring.x = livePt.x;
          ring.y = livePt.y;
        }
        ring.radius += (simulating ? 135 : 88) * dt;
        const progress = ring.radius / ring.maxRadius;
        const alpha = ring.alpha * (1 - progress);

        if (progress >= 1 || alpha <= 0.01) {
          rings.splice(i, 1);
          continue;
        }

        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
        ctx.lineWidth = ring.lineWidth;
        ctx.stroke();
      }

      animationFrameId = window.requestAnimationFrame(render);
    };

    animationFrameId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(animationFrameId);
      window.removeEventListener("resize", resize);
    };
  }, [getTargetsMap]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[15] h-full w-full"
    />
  );
}
