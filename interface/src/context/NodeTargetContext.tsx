"use client";

import React, { createContext, useCallback, useContext, useRef, useState } from "react";

export type TargetNodeId =
  | "prg"
  | "pim"
  | "dsl"
  | "aic"
  | "phase-1"
  | "phase-2"
  | "phase-3"
  | "phase-4"
  | "phase-5";

export interface RegisteredTarget {
  id: TargetNodeId;
  group: "brain" | "phase";
  element: Element;
}

interface NodeTargetContextValue {
  registerTarget: (
    id: TargetNodeId,
    group: "brain" | "phase",
    element: Element | null
  ) => void;
  getTargetsMap: () => Map<TargetNodeId, RegisteredTarget>;
  hoveredTarget: TargetNodeId | null;
  setHoveredTarget: (id: TargetNodeId | null) => void;
  selectedTarget: TargetNodeId | null;
  setSelectedTarget: (id: TargetNodeId | null) => void;
  simulatingTarget: TargetNodeId | null;
  setSimulatingTarget: (id: TargetNodeId | null) => void;
  isSimulating: boolean;
  setIsSimulating: (active: boolean) => void;
  effectiveFocusId: TargetNodeId | null;
}

const NodeTargetContext = createContext<NodeTargetContextValue | null>(null);

export function NodeTargetProvider({ children }: { children: React.ReactNode }) {
  const targetsRef = useRef<Map<TargetNodeId, RegisteredTarget>>(new Map());
  const [hoveredTarget, setHoveredTarget] = useState<TargetNodeId | null>(null);
  const [selectedTarget, setSelectedTarget] = useState<TargetNodeId | null>(null);
  const [simulatingTarget, setSimulatingTarget] = useState<TargetNodeId | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);

  const registerTarget = useCallback(
    (id: TargetNodeId, group: "brain" | "phase", element: Element | null) => {
      if (element) {
        targetsRef.current.set(id, { id, group, element });
      } else {
        targetsRef.current.delete(id);
      }
    },
    []
  );

  const getTargetsMap = useCallback(() => targetsRef.current, []);

  // Priority: active simulation target > hovered node > clicked/selected node
  const effectiveFocusId = simulatingTarget ?? hoveredTarget ?? selectedTarget;

  return (
    <NodeTargetContext.Provider
      value={{
        registerTarget,
        getTargetsMap,
        hoveredTarget,
        setHoveredTarget,
        selectedTarget,
        setSelectedTarget,
        simulatingTarget,
        setSimulatingTarget,
        isSimulating,
        setIsSimulating,
        effectiveFocusId,
      }}
    >
      {children}
    </NodeTargetContext.Provider>
  );
}

export function useNodeTargets() {
  const ctx = useContext(NodeTargetContext);
  if (!ctx) {
    throw new Error("useNodeTargets must be used within NodeTargetProvider");
  }
  return ctx;
}
