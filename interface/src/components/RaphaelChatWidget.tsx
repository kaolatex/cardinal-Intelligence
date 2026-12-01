"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import {
  ChevronDown,
  ChevronRight,
  GripHorizontal,
  MessageSquare,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import {
  MAX_CHAT_HISTORY_ITEMS,
  MAX_CHAT_MESSAGE_LENGTH,
  RAPHAEL_CORTEX_PULSE_EVENT,
  RaphaelChatHistoryItem,
  RaphaelChatMode,
  RaphaelChatResponse,
  RaphaelChatTrace,
  RaphaelCortexPulseDetail,
} from "@/lib/raphaelChatTypes";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode?: RaphaelChatMode;
  trace?: RaphaelChatTrace;
  isError?: boolean;
}

interface WindowPosition {
  x: number;
  y: number;
}

interface DragState {
  pointerId: number;
  offsetX: number;
  offsetY: number;
  width: number;
  height: number;
}

const CLIENT_FETCH_TIMEOUT_MS = 12000;
const VIEWPORT_MARGIN = 8;

function clampToViewport(
  x: number,
  y: number,
  width: number,
  height: number
): WindowPosition {
  if (typeof window === "undefined") {
    return { x, y };
  }
  const maxX = Math.max(VIEWPORT_MARGIN, window.innerWidth - width - VIEWPORT_MARGIN);
  const maxY = Math.max(VIEWPORT_MARGIN, window.innerHeight - height - VIEWPORT_MARGIN);
  return {
    x: Math.min(Math.max(VIEWPORT_MARGIN, x), maxX),
    y: Math.min(Math.max(VIEWPORT_MARGIN, y), maxY),
  };
}

export function RaphaelChatWidget() {
  const pathname = usePathname();
  const { locale } = useLanguage();
  const isTh = locale === "th";

  const isVisibleRoute = pathname === "/" || pathname === "/cortex";

  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [connectionMode, setConnectionMode] =
    useState<RaphaelChatMode>("SANDBOX");
  const [expandedTraceIds, setExpandedTraceIds] = useState<
    Record<string, boolean>
  >({});

  // Draggable window position (null = default bottom-right anchor)
  const [position, setPosition] = useState<WindowPosition | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const hasCustomPosition = position !== null;

  // Synchronous double-submit lock + abort controller + refs
  const isSubmittingRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const scrollAnchorRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const panelRef = useRef<HTMLElement | null>(null);
  const dragRef = useRef<DragState | null>(null);
  const msgCounterRef = useRef(0);

  // Abort any in-flight request on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
      abortControllerRef.current = null;
      isSubmittingRef.current = false;
      dragRef.current = null;
    };
  }, []);

  // Reset active drag state whenever the panel collapses
  useEffect(() => {
    if (!isOpen) {
      dragRef.current = null;
      setIsDragging(false);
    }
  }, [isOpen]);

  // Re-clamp dragged window position on viewport resize / orientationchange & when re-opened
  useEffect(() => {
    if (!isOpen || !hasCustomPosition) return;

    const syncClamp = () => {
      const rect = panelRef.current?.getBoundingClientRect();
      const width = rect?.width ?? Math.min(window.innerWidth - 32, 370);
      const height = rect?.height ?? Math.min(window.innerHeight * 0.75, 460);
      setPosition((prev) => {
        if (!prev) return prev;
        const clamped = clampToViewport(prev.x, prev.y, width, height);
        if (clamped.x === prev.x && clamped.y === prev.y) return prev;
        return clamped;
      });
    };

    const rafId = window.requestAnimationFrame(syncClamp);
    window.addEventListener("resize", syncClamp);
    window.addEventListener("orientationchange", syncClamp);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", syncClamp);
      window.removeEventListener("orientationchange", syncClamp);
    };
  }, [isOpen, hasCustomPosition]);

  // Auto-scroll to latest message when open
  useEffect(() => {
    if (!isOpen) return;
    scrollAnchorRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isSending, isOpen]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    }
  }, [isOpen]);

  // Close with Escape key while open
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen]);

  const handleHeaderPointerDown = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      // Never hijack clicks on Clear / Close buttons inside the header
      if (e.target instanceof Element && e.target.closest("button")) return;
      if (e.pointerType === "mouse" && e.button !== 0) return;

      const panel = panelRef.current;
      if (!panel) return;
      const rect = panel.getBoundingClientRect();

      dragRef.current = {
        pointerId: e.pointerId,
        offsetX: e.clientX - rect.left,
        offsetY: e.clientY - rect.top,
        width: rect.width,
        height: rect.height,
      };
      setIsDragging(true);

      // Anchor explicit left/top at current rect so first move has zero jump
      setPosition(clampToViewport(rect.left, rect.top, rect.width, rect.height));

      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }
    },
    []
  );

  const handleHeaderPointerMove = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;

      const nextX = e.clientX - drag.offsetX;
      const nextY = e.clientY - drag.offsetY;
      setPosition(clampToViewport(nextX, nextY, drag.width, drag.height));
    },
    []
  );

  const finishHeaderDrag = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    dragRef.current = null;
    setIsDragging(false);
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore capture release errors
    }
  }, []);

  const toggleTrace = useCallback((id: string) => {
    setExpandedTraceIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  }, []);

  const handleClear = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    isSubmittingRef.current = false;
    setIsSending(false);
    setMessages([]);
    setExpandedTraceIds({});
  }, []);

  const handleSend = useCallback(
    async (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      if (isSubmittingRef.current) return;

      const trimmed = input.trim();
      if (!trimmed || trimmed.length > MAX_CHAT_MESSAGE_LENGTH) return;

      isSubmittingRef.current = true;
      setIsSending(true);
      setInput("");

      // Trigger 3D HDR Plasma Shockwave immediately when on /cortex
      if (pathname === "/cortex" && typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent<RaphaelCortexPulseDetail>(
            RAPHAEL_CORTEX_PULSE_EVENT,
            {
              detail: { message: trimmed },
            }
          )
        );
      }

      const userMsgId = `u-${++msgCounterRef.current}`;
      const userMsg: ChatMessage = {
        id: userMsgId,
        role: "user",
        content: trimmed,
      };

      const historyPayload: RaphaelChatHistoryItem[] = messages
        .filter((m) => !m.isError)
        .slice(-MAX_CHAT_HISTORY_ITEMS)
        .map((m) => ({ role: m.role, content: m.content }));

      setMessages((prev) => [...prev, userMsg]);

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      let timedOut = false;
      const timeoutId = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, CLIENT_FETCH_TIMEOUT_MS);

      try {
        const uiLang = isTh ? "TH" : "EN";
        const res = await fetch("/api/raphael/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: trimmed,
            history: historyPayload,
            lang: uiLang,
          }),
          signal: controller.signal,
        });

        const data = (await res
          .json()
          .catch(() => null)) as
          | (Partial<RaphaelChatResponse> & { error?: string })
          | null;

        if (!res.ok || !data || typeof data.reply !== "string") {
          const errText =
            data?.error ||
            (isTh
              ? "ไม่สามารถเชื่อมต่อช่องสัญญาณได้ในขณะนี้"
              : "Unable to reach RAPHAEL // LINK right now.");
          setMessages((prev) => [
            ...prev,
            {
              id: `e-${++msgCounterRef.current}`,
              role: "assistant",
              content: errText,
              isError: true,
            },
          ]);
          return;
        }

        const mode: RaphaelChatMode =
          data.mode === "LIVE" ? "LIVE" : "SANDBOX";
        setConnectionMode(mode);

        setMessages((prev) => [
          ...prev,
          {
            id: `a-${++msgCounterRef.current}`,
            role: "assistant",
            content: data.reply as string,
            mode,
            trace: data.trace,
          },
        ]);
      } catch (err) {
        // Ignore silent abort caused by clear/unmount (but report timeout)
        if (
          err instanceof DOMException &&
          err.name === "AbortError" &&
          !timedOut
        ) {
          return;
        }
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${++msgCounterRef.current}`,
            role: "assistant",
            content: isTh
              ? "การเชื่อมต่อหมดเวลาหรือขัดข้อง กรุณาลองใหม่อีกครั้ง"
              : "Connection timed out or failed. Please try again.",
            isError: true,
          },
        ]);
      } finally {
        window.clearTimeout(timeoutId);
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        isSubmittingRef.current = false;
        setIsSending(false);
      }
    },
    [input, isTh, messages, pathname]
  );

  if (!isVisibleRoute) {
    return null;
  }

  if (!isOpen) {
    return (
      <div className="fixed right-4 bottom-4 z-50 sm:right-5 sm:bottom-5">
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          aria-label="Open RAPHAEL // LINK"
          className="inline-flex items-center gap-2 border border-white/25 bg-[#050505]/95 px-3.5 py-2 font-mono text-[10.5px] uppercase tracking-[0.16em] text-[#F5F5F5] backdrop-blur-md transition-colors hover:border-white hover:bg-[#0A0A0A] cursor-pointer"
        >
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              connectionMode === "LIVE" ? "bg-white" : "bg-[#A1A1AA]"
            }`}
          />
          <MessageSquare className="h-3.5 w-3.5 text-[#A1A1AA]" />
          <span>RAPHAEL // LINK</span>
        </button>
      </div>
    );
  }

  return (
    <section
      ref={panelRef}
      aria-label="RAPHAEL // LINK Chat"
      style={position ? { left: position.x, top: position.y } : undefined}
      className={`fixed z-50 flex h-[460px] max-h-[75vh] w-[calc(100vw-2rem)] flex-col border border-white/20 bg-[#050505]/95 text-[#F5F5F5] shadow-[0_16px_48px_rgba(0,0,0,0.85)] backdrop-blur-md sm:w-[370px] ${
        position ? "" : "right-4 bottom-4 sm:right-5 sm:bottom-5"
      }`}
    >
      {/* Draggable Minimal Header */}
      <header
        onPointerDown={handleHeaderPointerDown}
        onPointerMove={handleHeaderPointerMove}
        onPointerUp={finishHeaderDrag}
        onPointerCancel={finishHeaderDrag}
        onLostPointerCapture={finishHeaderDrag}
        className={`flex items-center justify-between border-b border-[#1F1F1F] bg-[#0A0A0A] px-3.5 py-2.5 touch-none select-none ${
          isDragging ? "cursor-grabbing" : "cursor-grab"
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <GripHorizontal className="h-3.5 w-3.5 shrink-0 text-[#525252]" />
          <span
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
              connectionMode === "LIVE" ? "bg-white" : "bg-[#71717A]"
            }`}
          />
          <span className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-[#F5F5F5] truncate">
            RAPHAEL // LINK
          </span>
          <span className="shrink-0 border border-white/15 bg-[#050505] px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-[#A1A1AA]">
            {connectionMode === "LIVE" ? "LIVE NERVE" : "SANDBOX"}
          </span>
        </div>

        <div
          className="flex items-center gap-1 shrink-0"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={handleClear}
            disabled={messages.length === 0 && !isSending}
            title={isTh ? "ล้างประวัติแชท" : "Clear history"}
            aria-label={isTh ? "ล้างประวัติแชท" : "Clear history"}
            className="p-1.5 text-[#71717A] transition-colors hover:text-[#F5F5F5] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            title={isTh ? "พับหน้าต่าง" : "Minimize"}
            aria-label={isTh ? "พับหน้าต่าง" : "Minimize"}
            className="p-1.5 text-[#71717A] transition-colors hover:text-[#F5F5F5] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Message History */}
      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center px-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#71717A]">
              RC-1 // PHASE 03 BRIDGE
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[#A1A1AA]">
              {isTh
                ? "พิมพ์ข้อความเพื่อทดสอบการโต้ตอบกับราฟาเอล"
                : "Send a message to interact with Raphael."}
            </p>
            {pathname === "/cortex" && (
              <p className="mt-1.5 font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#525252]">
                {isTh ? "เชื่อมต่อคลื่นสมอง 3D แล้ว" : "3D CORTEX PULSE LINKED"}
              </p>
            )}
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === "user";
            const traceOpen = Boolean(expandedTraceIds[msg.id]);

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${
                  isUser ? "items-end" : "items-start"
                }`}
              >
                <span className="mb-1 font-mono text-[9px] uppercase tracking-[0.16em] text-[#525252]">
                  {isUser ? (isTh ? "คุณ" : "USER") : "RAPHAEL"}
                </span>
                <div
                  className={`max-w-[88%] border px-3 py-2 text-xs leading-relaxed whitespace-pre-wrap break-words ${
                    isUser
                      ? "border-white/25 bg-[#141414] text-[#F5F5F5]"
                      : msg.isError
                      ? "border-white/15 bg-[#0A0A0A] text-[#A1A1AA]"
                      : "border-[#1F1F1F] bg-[#0A0A0A] text-[#E4E4E7]"
                  }`}
                >
                  {msg.content}
                </div>

                {/* Collapsible Phase 3 Trace Metadata */}
                {!isUser && msg.trace && (
                  <div className="mt-1 w-full max-w-[88%]">
                    <button
                      type="button"
                      onClick={() => toggleTrace(msg.id)}
                      className="inline-flex items-center gap-1 font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#525252] transition-colors hover:text-[#A1A1AA] cursor-pointer"
                    >
                      {traceOpen ? (
                        <ChevronDown className="h-3 w-3" />
                      ) : (
                        <ChevronRight className="h-3 w-3" />
                      )}
                      <span>
                        {isTh ? "รายละเอียด Trace" : "TRACE"} ·{" "}
                        {msg.trace.latencyMs}ms
                      </span>
                    </button>

                    {traceOpen && (
                      <div className="mt-1 border border-[#1F1F1F] bg-[#070707] px-2.5 py-1.5 font-mono text-[10px] text-[#A1A1AA] space-y-1">
                        <div className="flex justify-between gap-2">
                          <span className="text-[#525252]">module</span>
                          <span className="truncate text-[#E4E4E7]">
                            {msg.trace.module}
                          </span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#525252]">latency_ms</span>
                          <span>{msg.trace.latencyMs} ms</span>
                        </div>
                        <div className="flex justify-between gap-2">
                          <span className="text-[#525252]">tone</span>
                          <span>{msg.trace.tone}</span>
                        </div>
                        {typeof msg.trace.resonance === "number" && (
                          <div className="flex justify-between gap-2">
                            <span className="text-[#525252]">resonance</span>
                            <span>{msg.trace.resonance}%</span>
                          </div>
                        )}
                        {msg.trace.proposerNote && (
                          <div className="border-t border-[#1F1F1F] pt-1">
                            <span className="text-[#525252]">proposer: </span>
                            <span className="text-[#D4D4D8]">
                              {msg.trace.proposerNote}
                            </span>
                          </div>
                        )}
                        {msg.trace.arbiterNote && (
                          <div>
                            <span className="text-[#525252]">arbiter: </span>
                            <span className="text-[#D4D4D8]">
                              {msg.trace.arbiterNote}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}

        {isSending && (
          <div className="flex flex-col items-start">
            <span className="mb-1 font-mono text-[9px] uppercase tracking-[0.16em] text-[#525252]">
              RAPHAEL
            </span>
            <div className="border border-[#1F1F1F] bg-[#0A0A0A] px-3 py-2 font-mono text-[10.5px] tracking-[0.14em] text-[#71717A]">
              {isTh ? "กำลังประมวลผล..." : "SYNTHESIZING..."}
            </div>
          </div>
        )}

        <div ref={scrollAnchorRef} />
      </div>

      {/* Input Bar */}
      <form
        onSubmit={handleSend}
        className="border-t border-[#1F1F1F] bg-[#0A0A0A] p-2"
      >
        <div className="flex items-center gap-1.5">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            maxLength={MAX_CHAT_MESSAGE_LENGTH}
            disabled={isSending}
            placeholder={
              isTh ? "พิมพ์ข้อความถึงราฟาเอล..." : "Message Raphael..."
            }
            className="w-full flex-1 border border-[#1F1F1F] bg-[#050505] px-2.5 py-2 text-xs text-[#F5F5F5] placeholder-[#525252] outline-none transition-colors focus:border-white/40 disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={isSending || !input.trim()}
            aria-label={isTh ? "ส่งข้อความ" : "Send message"}
            className="inline-flex shrink-0 items-center justify-center border border-white bg-white px-3 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#050505] transition-colors hover:bg-[#E4E4E7] disabled:border-[#1F1F1F] disabled:bg-[#141414] disabled:text-[#525252] cursor-pointer disabled:cursor-not-allowed"
          >
            <Send className="h-3.5 w-3.5" />
          </button>
        </div>
        {input.length > MAX_CHAT_MESSAGE_LENGTH * 0.85 && (
          <div className="mt-1 text-right font-mono text-[9.5px] text-[#71717A]">
            {input.length}/{MAX_CHAT_MESSAGE_LENGTH}
          </div>
        )}
      </form>
    </section>
  );
}
