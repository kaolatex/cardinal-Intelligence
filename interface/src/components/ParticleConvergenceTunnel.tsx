"use client";

import React, { useEffect, useRef } from "react";

interface Particle {
  angle: number;
  radialSpread: number;
  z: number;
  prevZ: number;
  speed: number;
  spin: number;
  size: number;
  brightness: number;
  streakFactor: number;
}

interface TunnelRing {
  z: number;
  rotation: number;
}

interface ParticleConvergenceTunnelProps {
  className?: string;
  intensity?: number;
}

const PARTICLE_COUNT = 240;
const RING_COUNT = 12;
const MAX_Z = 1600;
const MIN_Z = 40;
const FOCAL_LENGTH = 420;

export function ParticleConvergenceTunnel({
  className = "",
  intensity = 1,
}: ParticleConvergenceTunnelProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const intensityRef = useRef(intensity);
  intensityRef.current = intensity;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    let animationFrameId = 0;
    let width = 0;
    let height = 0;
    let dpr = 1;

    // Normalized mouse coordinates (-1 to 1) with smooth damping
    const mouse = {
      targetX: 0,
      targetY: 0,
      x: 0,
      y: 0,
      velocity: 0,
      lastClientX: 0,
      lastClientY: 0,
      active: false,
    };

    const spawnParticle = (p: Particle, randomDepth: boolean) => {
      p.angle = Math.random() * Math.PI * 2;
      // Distribute across an outer cylindrical shell so lines converge into the center
      p.radialSpread = 220 + Math.random() * 760;
      p.z = randomDepth
        ? MIN_Z + Math.random() * (MAX_Z - MIN_Z)
        : MIN_Z + Math.random() * 140;
      p.prevZ = p.z;
      p.speed = 240 + Math.random() * 440;
      p.spin = (Math.random() - 0.5) * 0.22;
      p.size = 0.7 + Math.random() * 1.4;
      p.brightness = 0.35 + Math.random() * 0.65;
      p.streakFactor = 1.6 + Math.random() * 2.4;
    };

    const particles: Particle[] = Array.from({ length: PARTICLE_COUNT }, () => {
      const p: Particle = {
        angle: 0,
        radialSpread: 0,
        z: 0,
        prevZ: 0,
        speed: 0,
        spin: 0,
        size: 1,
        brightness: 1,
        streakFactor: 2,
      };
      spawnParticle(p, true);
      return p;
    });

    const rings: TunnelRing[] = Array.from({ length: RING_COUNT }, (_, i) => ({
      z: MIN_Z + (i / RING_COUNT) * (MAX_Z - MIN_Z),
      rotation: i * 0.18,
    }));

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const resizeObserver = new ResizeObserver(resize);
    if (canvas.parentElement) {
      resizeObserver.observe(canvas.parentElement);
    }

    const handlePointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
      mouse.targetX = Math.max(-1, Math.min(1, nx));
      mouse.targetY = Math.max(-1, Math.min(1, ny));

      if (mouse.active) {
        const dx = e.clientX - mouse.lastClientX;
        const dy = e.clientY - mouse.lastClientY;
        const dist = Math.hypot(dx, dy);
        mouse.velocity = Math.min(1.8, mouse.velocity + dist * 0.008);
      }
      mouse.lastClientX = e.clientX;
      mouse.lastClientY = e.clientY;
      mouse.active = true;
    };

    const handlePointerLeave = () => {
      mouse.targetX = 0;
      mouse.targetY = 0;
      mouse.active = false;
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    window.addEventListener("pointerleave", handlePointerLeave);

    let lastTime = performance.now();
    let isVisible = true;

    const render = (now: number) => {
      if (!isVisible) {
        animationFrameId = 0;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      // Smooth mouse parallax & velocity decay
      mouse.x += (mouse.targetX - mouse.x) * Math.min(1, dt * 4.5);
      mouse.y += (mouse.targetY - mouse.y) * Math.min(1, dt * 4.5);
      mouse.velocity *= Math.pow(0.08, dt);

      const speedMult = intensityRef.current * (1 + mouse.velocity * 0.65);

      // Pure obsidian background clear (#050505)
      ctx.fillStyle = "#050505";
      ctx.fillRect(0, 0, width, height);

      // Singularity Core center shifts subtly in 3D response to mouse
      const cx = width * 0.5 + mouse.x * Math.min(width * 0.12, 110);
      const cy = height * 0.5 + mouse.y * Math.min(height * 0.12, 85);

      // Subtle atmospheric monochrome radial vignette around the Singularity Core
      const coreGlowRadius = Math.min(width, height) * 0.42;
      const bgGlow = ctx.createRadialGradient(cx, cy, 2, cx, cy, coreGlowRadius);
      bgGlow.addColorStop(0, "rgba(255, 255, 255, 0.13)");
      bgGlow.addColorStop(0.14, "rgba(255, 255, 255, 0.045)");
      bgGlow.addColorStop(0.45, "rgba(255, 255, 255, 0.012)");
      bgGlow.addColorStop(1, "rgba(5, 5, 5, 0)");
      ctx.fillStyle = bgGlow;
      ctx.fillRect(0, 0, width, height);

      // 1. Subtle receding 3D depth rings converging toward the singularity
      ctx.lineWidth = 0.75;
      for (let i = 0; i < rings.length; i++) {
        const ring = rings[i];
        ring.z += 155 * dt * speedMult;
        ring.rotation += 0.08 * dt;
        if (ring.z > MAX_Z) {
          ring.z = MIN_Z + (ring.z - MAX_Z);
        }

        const depthProgress = (ring.z - MIN_Z) / (MAX_Z - MIN_Z);
        const scale = FOCAL_LENGTH / (FOCAL_LENGTH + ring.z);
        const radius = 640 * scale;

        // Parallax shifts outer (near) rings more than deep (far) rings
        const parallax = (1 - depthProgress) * 1.1;
        const rx = cx - mouse.x * 55 * parallax;
        const ry = cy - mouse.y * 42 * parallax;

        const alpha =
          Math.sin(depthProgress * Math.PI) * 0.09 * (0.6 + 0.4 * (1 - depthProgress));

        if (alpha > 0.004 && radius > 6) {
          ctx.beginPath();
          ctx.arc(rx, ry, radius, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(255, 255, 255, ${alpha.toFixed(4)})`;
          ctx.stroke();

          // Tiny technical tick marks on every second ring
          if (i % 2 === 0 && radius > 26) {
            ctx.beginPath();
            for (let t = 0; t < 4; t++) {
              const a = ring.rotation + (t * Math.PI) / 2;
              const x1 = rx + Math.cos(a) * (radius - 4);
              const y1 = ry + Math.sin(a) * (radius - 4);
              const x2 = rx + Math.cos(a) * (radius + 4);
              const y2 = ry + Math.sin(a) * (radius + 4);
              ctx.moveTo(x1, y1);
              ctx.lineTo(x2, y2);
            }
            ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 1.9).toFixed(4)})`;
            ctx.stroke();
          }
        }
      }

      // 2. Converging 3D light streaks & particles rushing into the Singularity Core
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        p.prevZ = p.z;

        // Gravitational acceleration as particles approach the deep Singularity Core
        const depthNorm = (p.z - MIN_Z) / (MAX_Z - MIN_Z);
        const gravityAccel = 1 + depthNorm * 2.15;
        p.z += p.speed * gravityAccel * dt * speedMult;
        p.angle += p.spin * dt * (1 + depthNorm * 1.2);

        if (p.z >= MAX_Z) {
          spawnParticle(p, false);
          continue;
        }

        const scaleNow = FOCAL_LENGTH / (FOCAL_LENGTH + p.z);
        const tailZ = Math.max(
          MIN_Z,
          p.z - (p.z - p.prevZ) * p.streakFactor * (1.2 + mouse.velocity * 0.9)
        );
        const scaleTail = FOCAL_LENGTH / (FOCAL_LENGTH + tailZ);

        // Radial pull shrinks slightly faster near the core for crisp singularity funneling
        const funnelNow = Math.pow(1 - depthNorm * 0.88, 0.72);
        const tailDepthNorm = (tailZ - MIN_Z) / (MAX_Z - MIN_Z);
        const funnelTail = Math.pow(1 - tailDepthNorm * 0.88, 0.72);

        const parallaxNow = (1 - depthNorm) * 0.95;
        const parallaxTail = (1 - tailDepthNorm) * 0.95;

        const cosA = Math.cos(p.angle);
        const sinA = Math.sin(p.angle);

        const xNow =
          cx - mouse.x * 48 * parallaxNow + cosA * p.radialSpread * scaleNow * funnelNow;
        const yNow =
          cy - mouse.y * 36 * parallaxNow + sinA * p.radialSpread * scaleNow * funnelNow;

        const xTail =
          cx - mouse.x * 48 * parallaxTail + cosA * p.radialSpread * scaleTail * funnelTail;
        const yTail =
          cy - mouse.y * 36 * parallaxTail + sinA * p.radialSpread * scaleTail * funnelTail;

        // Smooth fade-in at outer rim and crisp brightness peak before entering singularity
        const fadeIn = Math.min(1, depthNorm * 5.2);
        const fadeOut = Math.min(1, (1 - depthNorm) * 4.5);
        const alpha = fadeIn * fadeOut * p.brightness * 0.88;

        if (alpha < 0.01) continue;

        // Tapered white light streak
        const grad = ctx.createLinearGradient(xTail, yTail, xNow, yNow);
        grad.addColorStop(0, "rgba(255, 255, 255, 0)");
        grad.addColorStop(1, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);

        ctx.beginPath();
        ctx.moveTo(xTail, yTail);
        ctx.lineTo(xNow, yNow);
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(0.55, p.size * (0.45 + scaleNow * 1.15));
        ctx.stroke();

        // Crisp leading photon head
        if (alpha > 0.22) {
          ctx.beginPath();
          ctx.arc(xNow, yNow, Math.max(0.65, p.size * 0.85 * scaleNow + 0.35), 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, alpha * 1.25).toFixed(3)})`;
          ctx.fill();
        }
      }

      // 3. Singularity Core (Event Horizon + Breathing White Aperture)
      const pulse = 1 + Math.sin(now * 0.0026) * 0.08 + mouse.velocity * 0.08;
      const coreRadius = 11 * pulse;

      // Outer precision hairline reticle around singularity
      ctx.beginPath();
      ctx.arc(cx, cy, coreRadius * 3.4, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
      ctx.lineWidth = 0.75;
      ctx.stroke();

      // Inner luminous ring
      ctx.beginPath();
      ctx.arc(cx, cy, coreRadius * 1.65, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
      ctx.lineWidth = 1;
      ctx.stroke();

      // Core singularity point with obsidian center and white corona
      const corona = ctx.createRadialGradient(cx, cy, coreRadius * 0.3, cx, cy, coreRadius * 2.8);
      corona.addColorStop(0, "rgba(255, 255, 255, 0.95)");
      corona.addColorStop(0.28, "rgba(255, 255, 255, 0.42)");
      corona.addColorStop(0.6, "rgba(255, 255, 255, 0.08)");
      corona.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = corona;
      ctx.beginPath();
      ctx.arc(cx, cy, coreRadius * 2.8, 0, Math.PI * 2);
      ctx.fill();

      // Crisp singularity dark aperture center
      ctx.beginPath();
      ctx.arc(cx, cy, coreRadius * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = "#050505";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
      ctx.lineWidth = 1.25;
      ctx.stroke();

      animationFrameId = window.requestAnimationFrame(render);
    };

    animationFrameId = window.requestAnimationFrame(render);

    // Pause 60fps canvas loop when Hero section is scrolled completely out of viewport
    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        isVisible = entry.isIntersecting;
        if (isVisible && animationFrameId === 0) {
          lastTime = performance.now();
          animationFrameId = window.requestAnimationFrame(render);
        }
      },
      { threshold: 0 }
    );
    intersectionObserver.observe(canvas);

    return () => {
      if (animationFrameId !== 0) {
        window.cancelAnimationFrame(animationFrameId);
      }
      intersectionObserver.disconnect();
      resizeObserver.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerleave", handlePointerLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-label="RC-1 Singularity Core 3D Particle Convergence Tunnel"
      className={`block h-full w-full ${className}`}
    />
  );
}
