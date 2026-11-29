"use client";

import type { ReactNode } from "react";
import type { FamilyGraph } from "@/lib/family/graph";
import { ExpandableTree3D } from "@/views/dashboard/lineage/ExpandableTree3D";

export interface CanvasStageProps {
  graph: FamilyGraph;
  focusKey: string | null;
  inspector: ReactNode;
  onPick: (memberId: string, branchId?: string) => void;
}

/** Main family view: accessible, responsive card explorer. */
export function CanvasStage({ graph, focusKey, onPick, inspector }: CanvasStageProps) {
  return (
    <div className="lineage-card-stage" role="region" aria-label="Family card explorer">
      <ExpandableTree3D graph={graph} focusKey={focusKey} onPick={onPick} />
      {inspector}
    </div>
  );
}
