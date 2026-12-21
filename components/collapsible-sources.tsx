"use client";

import { useEffect, useId } from "react";
import { SourceList } from "@/components/source-list";
import type { SourcePassage } from "@/lib/types";

interface CollapsibleSourcesProps {
  sources: SourcePassage[];
  activeCitationId?: number | null;
  idPrefix: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
}

export function CollapsibleSources({
  sources,
  activeCitationId,
  idPrefix,
  isOpen,
  onOpenChange,
}: CollapsibleSourcesProps) {
  const panelId = useId();
  const passageLabel = sources.length === 1 ? "passage" : "passages";

  useEffect(() => {
    if (!isOpen || activeCitationId == null) {
      return;
    }

    document
      .getElementById(`citation-${idPrefix}-${activeCitationId}`)
      ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [activeCitationId, idPrefix, isOpen]);

  if (sources.length === 0) {
    return null;
  }

  return (
    <div>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => onOpenChange(!isOpen)}
        className="flex w-full items-center justify-between gap-3 rounded-lg text-left hover:opacity-80"
      >
        <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">
          Sources
        </span>
        <span className="flex items-center gap-2 text-xs text-muted-soft">
          <span>
            {sources.length} {passageLabel}
          </span>
          <span className="font-medium text-accent">{isOpen ? "Hide" : "Show"}</span>
        </span>
      </button>

      {isOpen ? (
        <div id={panelId} className="mt-2">
          <SourceList
            sources={sources}
            activeCitationId={activeCitationId}
            idPrefix={idPrefix}
          />
        </div>
      ) : null}
    </div>
  );
}
