import { formatRelevanceScore } from "@/lib/format";
import type { SourcePassage } from "@/lib/types";

interface SourceListProps {
  sources: SourcePassage[];
  activeCitationId?: number | null;
  idPrefix: string;
}

export function SourceList({
  sources,
  activeCitationId,
  idPrefix,
}: SourceListProps) {
  if (sources.length === 0) {
    return null;
  }

  return (
    <ul className="space-y-2">
      {sources.map((source) => {
        const citationId = source.citationId;
        const isActive = citationId !== undefined && citationId === activeCitationId;

        return (
          <li
            key={source.id}
            id={
              citationId !== undefined
                ? `citation-${idPrefix}-${citationId}`
                : undefined
            }
            className={`rounded-lg border px-3 py-2 ${
              isActive
                ? "border-accent bg-accent-soft"
                : "border-border bg-surface-muted"
            }`}
          >
            <div className="flex flex-wrap items-center gap-2">
              {citationId !== undefined ? (
                <span className="rounded bg-accent px-1.5 py-0.5 text-[10px] font-semibold text-accent-foreground">
                  [{citationId}]
                </span>
              ) : null}
              <p className="text-xs font-medium text-foreground">{source.filename}</p>
              {source.pageNumber !== undefined ? (
                <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] text-muted">
                  Page {source.pageNumber}
                </span>
              ) : null}
              {source.sectionHeading ? (
                <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] text-muted">
                  {source.sectionHeading}
                </span>
              ) : null}
              {source.relevanceScore !== undefined ? (
                <span className="rounded bg-accent-soft px-1.5 py-0.5 text-[10px] text-accent">
                  {formatRelevanceScore(source.relevanceScore)}
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-xs leading-5 text-muted">{source.excerpt}</p>
          </li>
        );
      })}
    </ul>
  );
}
