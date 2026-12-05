"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowLeft, Compass, PanelRightClose, PanelRightOpen } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import {
  useCortexEngine,
  type DataStreamId,
  type SpatialNodeId,
} from "@/components/cortex/useCortexEngine";
import type { StreamAnchorScreenPos } from "@/components/cortex/SpatialWhiteboard3D";
import { LivePacketInspector } from "@/components/cortex/LivePacketInspector";
import { SpatialCommandBar } from "@/components/cortex/SpatialCommandBar";

const SpatialWhiteboard3D = dynamic(
  () => import("@/components/cortex/SpatialWhiteboard3D").then((m) => m.SpatialWhiteboard3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#050505] font-mono text-[10px] uppercase tracking-[0.24em] text-[#71717A]">
        INITIALIZING CARDINAL SPATIAL WHITEBOARD...
      </div>
    ),
  }
);

const CortexDeepDiveDrawer = dynamic(
  () => import("@/components/cortex/CortexDeepDiveDrawer").then((m) => m.CortexDeepDiveDrawer),
  { ssr: false }
);

export default function UnifiedSpatialCortexPage() {
  const { locale, setLocale } = useLanguage();
  const isTh = locale === "th";

  const {
    state,
    submitPrompt,
    runPreset,
    updateTuners,
    selectNode,
    selectStream,
    resetMemory,
  } = useCortexEngine();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [fps, setFps] = useState(60);
  const [cameraResetSeq, setCameraResetSeq] = useState(0);
  const [streamAnchor, setStreamAnchor] = useState<StreamAnchorScreenPos | null>(null);

  const handleSelectNode = useCallback(
    (id: SpatialNodeId | null) => {
      selectNode(id);
      if (id) setDrawerOpen(true);
    },
    [selectNode]
  );

  const handleSelectStream = useCallback(
    (id: DataStreamId | null) => {
      selectStream(id);
    },
    [selectStream]
  );

  const handleResetView = useCallback(() => {
    selectNode(null);
    selectStream(null);
    setStreamAnchor(null);
    setCameraResetSeq((n) => n + 1);
  }, [selectNode, selectStream]);

  const activePacket = streamAnchor ? state.streamPackets[streamAnchor.streamId] ?? null : null;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#050505] font-mono text-white select-none">
      {/* Unified Infinite 3D Spatial Cognitive Whiteboard */}
      <SpatialWhiteboard3D
        state={state}
        isTh={isTh}
        cameraResetSeq={cameraResetSeq}
        onSelectNode={handleSelectNode}
        onSelectStream={handleSelectStream}
        onStreamAnchorChange={setStreamAnchor}
        onFps={setFps}
      />

      {/* Top Floating Tactical HUD Bar */}
      <header className="pointer-events-none fixed inset-x-3 top-3 z-30 flex flex-wrap items-center justify-between gap-2">
        {/* Left: Home Return + Live Link Badge */}
        <div className="pointer-events-auto flex items-center gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 border border-white/[0.14] bg-[#0A0A0C]/85 px-2.5 py-1.5 text-[10px] tracking-[0.16em] text-[#D4D4D8] backdrop-blur-md transition-colors hover:border-white/50 hover:text-white"
          >
            <ArrowLeft className="h-3 w-3" />
            <span>CARDINAL // RC-1</span>
          </Link>

          <div
            className={`inline-flex items-center gap-1.5 border px-2 py-1.5 text-[9px] tracking-[0.16em] backdrop-blur-md ${
              state.backendOnline
                ? "border-amber-500/45 bg-amber-950/35 text-[#FBBF24]"
                : "border-white/[0.10] bg-[#0A0A0C]/80 text-[#A1A1AA]"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                state.isRunning
                  ? "bg-[#F59E0B] animate-pulse"
                  : state.backendOnline
                  ? "bg-[#F59E0B]"
                  : "bg-white/60"
              }`}
            />
            <span>{state.backendOnline ? (state.rc1CoreLoaded ? "LIVE RC-1" : "BRIDGE") : "SIM CORE"}</span>
          </div>
        </div>

        {/* Center Live Telemetry Readout Pill (Desktop) */}
        <div className="pointer-events-auto hidden items-center gap-3 border border-white/[0.10] bg-[#0A0A0C]/82 px-3 py-1.5 text-[9.5px] tracking-[0.14em] text-[#A1A1AA] backdrop-blur-md tabular-nums lg:flex">
          <span>
            RES <strong className="font-normal text-white">{state.resonanceScore.toFixed(1)}%</strong>
          </span>
          <span>
            SURPRISE{" "}
            <strong
              className={`font-normal ${
                state.surpriseEntropy > state.tuners.surpriseLockThreshold
                  ? "text-[#FBBF24]"
                  : "text-white"
              }`}
            >
              {state.surpriseEntropy.toFixed(2)}
            </strong>
          </span>
          <span>
            PIM α <strong className="font-normal text-white">{state.pimAlpha.toFixed(4)}</strong>
          </span>
          <span>
            E{" "}
            <strong
              className={`font-normal ${
                state.logicEnergy < state.tuners.gateThreshold ? "text-[#FBBF24]" : "text-white"
              }`}
            >
              {state.logicEnergy.toFixed(3)}
            </strong>
            <span className="text-[#71717A]">/&lt;{state.tuners.gateThreshold.toFixed(2)}</span>
          </span>
          <span>
            DSL{" "}
            <strong className="font-normal text-white">
              {state.dslCompleted}/{state.tuners.maxDslIterations}
            </strong>
          </span>
          <span className="border-l border-white/[0.08] pl-2.5 text-[#71717A]">{fps} FPS</span>
        </div>

        {/* Right: Reset View + EN/TH + Deep-Dive Inspector Toggle */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleResetView}
            className="inline-flex items-center gap-1.5 border border-white/[0.12] bg-[#0A0A0C]/85 px-2.5 py-1.5 text-[9.5px] tracking-[0.14em] text-[#D4D4D8] backdrop-blur-md transition-colors hover:border-white/50 hover:text-white cursor-pointer"
          >
            <Compass className="h-3 w-3" />
            <span className="hidden sm:inline">{isTh ? "รีเซ็ตมุมมอง" : "RESET VIEW"}</span>
          </button>

          <div
            className="flex items-center border border-white/[0.12] bg-[#0A0A0C]/85 p-0.5 text-[9.5px] backdrop-blur-md"
            role="group"
            aria-label="Language Switcher"
          >
            <button
              type="button"
              onClick={() => setLocale("en")}
              className={`px-2 py-1 transition-colors cursor-pointer ${
                locale === "en" ? "bg-white text-[#050505] font-semibold" : "text-[#71717A] hover:text-white"
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLocale("th")}
              className={`px-2 py-1 transition-colors cursor-pointer ${
                locale === "th" ? "bg-white text-[#050505] font-semibold" : "text-[#71717A] hover:text-white"
              }`}
            >
              TH
            </button>
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-[9.5px] tracking-[0.14em] backdrop-blur-md transition-colors cursor-pointer ${
              drawerOpen
                ? "border-amber-500/60 bg-amber-500/15 text-[#FBBF24]"
                : "border-white/[0.14] bg-[#0A0A0C]/85 text-white hover:border-white/50"
            }`}
          >
            {drawerOpen ? <PanelRightClose className="h-3.5 w-3.5" /> : <PanelRightOpen className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">INSPECTOR</span>
          </button>
        </div>
      </header>

      {/* Live Packet Inspector Popover (when hovering/clicking a 3D data stream) */}
      <LivePacketInspector
        anchor={streamAnchor}
        packet={activePacket}
        isTh={isTh}
        onClose={() => {
          selectStream(null);
          setStreamAnchor(null);
        }}
      />

      {/* Contextual Deep-Dive Glass Inspector Drawer */}
      <CortexDeepDiveDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        isTh={isTh}
        state={state}
        onSelectNode={handleSelectNode}
        onUpdateTuners={updateTuners}
        onResetMemory={() => void resetMemory()}
      />

      {/* Bottom Spatial Command Bar */}
      <SpatialCommandBar
        state={state}
        isTh={isTh}
        onSubmitPrompt={(text) => void submitPrompt(text)}
        onRunPreset={runPreset}
      />
    </div>
  );
}
