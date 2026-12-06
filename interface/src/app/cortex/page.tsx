"use client";

import React, { useCallback, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowLeft, BarChart3, Compass, PanelRightClose, PanelRightOpen, RefreshCw } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import {
  useCortexEngine,
  type DataStreamId,
  type SpatialNodeId,
} from "@/components/cortex/useCortexEngine";
import type {
  RenderTelemetryStats,
  StreamAnchorScreenPos,
} from "@/components/cortex/SpatialWhiteboard3D";
import { CortexTelemetryDeck } from "@/components/cortex/CortexTelemetryDeck";
import { LivePacketInspector } from "@/components/cortex/LivePacketInspector";
import { LiveSignalStrip } from "@/components/cortex/LiveSignalStrip";
import { SpatialCommandBar } from "@/components/cortex/SpatialCommandBar";

const SpatialWhiteboard3D = dynamic(
  () => import("@/components/cortex/SpatialWhiteboard3D").then((m) => m.SpatialWhiteboard3D),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-[#000000] font-mono text-[13px] tracking-[0.14em] text-[#CBD5E1]">
        INITIALIZING CARDINAL RC-1 NEURAL COMMAND CENTER...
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
    liveBridgeRef,
    submitPrompt,
    runPreset,
    updateTuners,
    selectNode,
    selectStream,
    resetMemory,
    startNewSession,
    refreshConnection,
  } = useCortexEngine();

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [analyticsOpen, setAnalyticsOpen] = useState(false);
  const [renderStats, setRenderStats] = useState<RenderTelemetryStats>({
    fps: 60,
    drawCalls: 22,
    strands: 2304,
  });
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

  const isLive = state.connectionStatus === "LIVE";
  const isOffline = state.connectionStatus === "OFFLINE";

  const statusBadgeClass = isLive
    ? "border-white/20 bg-[#050506]/92 text-white"
    : isOffline
      ? "border-rose-500/65 bg-rose-950/65 text-rose-300"
      : "border-white/25 bg-white/[0.06] text-[#D4D4D8]";

  const statusLabel = isLive
    ? isTh
      ? "เชื่อมต่อแกน RC-1 สด"
      : "LIVE RC-1 CORE"
    : isOffline
      ? isTh
        ? "RC-1 Backend ออฟไลน์"
        : "RC-1 BACKEND OFFLINE"
      : state.connectionStatus === "CONNECTING"
        ? isTh
          ? "กำลังเชื่อมต่อ RC-1..."
          : "CONNECTING RC-1..."
        : isTh
          ? "โหมดไม่สมบูรณ์ (DEGRADED)"
          : "RC-1 DEGRADED";

  return (
    <div
      data-lang={locale}
      className="cortex-root relative h-screen w-screen overflow-hidden bg-[#000000] font-mono text-white select-none"
    >
      {/* Unified Pitch-Black 3D Second Brain / Neural Command Center */}
      <SpatialWhiteboard3D
        state={state}
        liveBridgeRef={liveBridgeRef}
        isTh={isTh}
        cameraResetSeq={cameraResetSeq}
        onSelectNode={handleSelectNode}
        onSelectStream={handleSelectStream}
        onStreamAnchorChange={setStreamAnchor}
        onRenderStats={setRenderStats}
      />

      {/* Top Floating Tactical HUD Bar */}
      <header className="pointer-events-none fixed inset-x-3 top-3 z-30 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-2">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 border border-white/[0.14] bg-[#020203]/92 px-3 py-1.5 text-[12px] font-semibold text-[#F4F4F5] backdrop-blur-md transition-colors hover:border-white/60 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{isTh ? "หน้าหลัก // RC-1" : "CARDINAL // RC-1"}</span>
          </Link>

          <button
            type="button"
            onClick={() => void refreshConnection(true)}
            title={isTh ? "คลิกเพื่อตรวจสอบการเชื่อมต่อ RC-1 อีกครั้ง" : "Click to re-check RC-1 backend health"}
            className={`inline-flex items-center gap-2 border px-3 py-1.5 text-[11.5px] font-semibold backdrop-blur-md transition-colors cursor-pointer ${statusBadgeClass}`}
          >
            <span
              className={`h-2 w-2 rounded-full ${state.isRunning
                  ? "bg-[#93B9E8] animate-pulse"
                  : isLive
                    ? "bg-[#93B9E8]"
                    : isOffline
                      ? "bg-rose-400"
                      : "bg-white/50 animate-pulse"
                }`}
            />
            <span>{statusLabel}</span>
            {isOffline && <RefreshCw className="h-3 w-3" />}
          </button>
        </div>

        {/* Center Live Telemetry Readout Pill (Desktop) */}
        <div className="pointer-events-auto hidden items-center gap-3.5 border border-white/[0.10] bg-[#020203]/92 px-3.5 py-1.5 text-[11.5px] text-[#CBD5E1] backdrop-blur-md tabular-nums xl:flex">
          <span>
            {isTh ? "สอดคล้อง" : "RES"}{" "}
            <strong className="font-semibold text-white">
              {state.hasTelemetry ? `${state.resonanceScore.toFixed(1)}%` : "—"}
            </strong>
          </span>
          <span>
            {isTh ? "ความประหลาดใจ" : "SURPRISE"}{" "}
            <strong
              className={`font-semibold ${state.hasTelemetry && state.surpriseEntropy > state.tuners.surpriseLockThreshold
                  ? "text-[#93B9E8]"
                  : "text-white"
                }`}
            >
              {state.hasTelemetry ? state.surpriseEntropy.toFixed(3) : "—"}
            </strong>
          </span>
          <span>
            PIM α{" "}
            <strong className="font-semibold text-white">
              {state.hasTelemetry ? state.pimAlpha.toFixed(4) : "—"}
            </strong>
          </span>
          <span>
            E{" "}
            <strong className="font-semibold text-white">
              {state.hasTelemetry ? state.logicEnergy.toFixed(3) : "—"}
            </strong>
            <span className="text-[#71717A]">/&lt;{state.tuners.gateThreshold.toFixed(2)}</span>
          </span>
          <span>
            DSL{" "}
            <strong className="font-semibold text-white">
              {state.dslCompleted}/{state.tuners.maxDslIterations}
            </strong>
          </span>
          <span className="border-l border-white/[0.12] pl-3 text-[#A1A1AA]">
            {renderStats.fps} FPS · {renderStats.strands.toLocaleString()} {isTh ? "เส้น" : "FIBERS"}
          </span>
        </div>

        {/* Right: Telemetry Toggle + Reset View + EN/TH + Node Inspector Toggle */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={() => setAnalyticsOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[11.5px] font-semibold backdrop-blur-md transition-colors cursor-pointer ${analyticsOpen
                ? "border-[#93B9E8]/75 bg-white/[0.08] text-white"
                : "border-white/[0.14] bg-[#020203]/92 text-[#E4E4E7] hover:border-white/55 hover:text-white"
              }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {isTh ? "แผงข้อมูลสด" : "Telemetry"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleResetView}
            className="inline-flex items-center gap-1.5 border border-white/[0.14] bg-[#020203]/92 px-3 py-1.5 text-[11.5px] font-medium text-[#E4E4E7] backdrop-blur-md transition-colors hover:border-white/55 hover:text-white cursor-pointer"
          >
            <Compass className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{isTh ? "รีเซ็ตมุมมอง" : "RESET VIEW"}</span>
          </button>

          <div
            className="flex items-center border border-white/[0.14] bg-[#020203]/92 p-0.5 text-[11.5px] backdrop-blur-md"
            role="group"
            aria-label={isTh ? "สลับภาษา" : "Language Switcher"}
          >
            <button
              type="button"
              onClick={() => setLocale("en")}
              className={`px-2.5 py-1 transition-colors cursor-pointer ${locale === "en" ? "bg-white text-[#000000] font-semibold" : "text-[#A1A1AA] hover:text-white"
                }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLocale("th")}
              className={`px-2.5 py-1 transition-colors cursor-pointer ${locale === "th" ? "bg-white text-[#000000] font-semibold" : "text-[#A1A1AA] hover:text-white"
                }`}
            >
              TH
            </button>
          </div>

          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 border px-3 py-1.5 text-[11.5px] font-semibold backdrop-blur-md transition-colors cursor-pointer ${drawerOpen
                ? "border-[#93B9E8]/75 bg-white/[0.08] text-white"
                : "border-white/[0.14] bg-[#020203]/92 text-white hover:border-white/55"
              }`}
          >
            {drawerOpen ? <PanelRightClose className="h-4 w-4" /> : <PanelRightOpen className="h-4 w-4" />}
            <span className="hidden sm:inline">{isTh ? "เจาะลึกโหนด" : "Node Inspector"}</span>
          </button>
        </div>
      </header>

      {/* Optional Ultra-Wide Top-Left Top-8 Strip */}
      <LiveSignalStrip state={state} isTh={isTh} />

      {/* Live Stream Inspector / Hover Tooltip */}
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

      {/* Dedicated Toggleable 4-Channel Analytics & Telemetry Panel (Top Bar Toggle) */}
      <CortexTelemetryDeck
        open={analyticsOpen}
        onClose={() => setAnalyticsOpen(false)}
        state={state}
        isTh={isTh}
        onOpenInspector={() => {
          setAnalyticsOpen(false);
          setDrawerOpen(true);
        }}
      />

      {/* Clean Main Output Console (Chat History + Click-to-Inspect Thought Trace + Input) */}
      <SpatialCommandBar
        state={state}
        isTh={isTh}
        onSubmitPrompt={(text) => void submitPrompt(text)}
        onRunPreset={runPreset}
        onReconnect={() => void refreshConnection(true)}
        onNewSession={() => void startNewSession()}
      />
    </div>
  );
}
