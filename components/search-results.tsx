import { formatRelevanceScore } from "@/lib/format";
import type { SearchResult, SearchStatus } from "@/lib/types";

interface SearchResultsProps {
  searchStatus: SearchStatus;
  searchResult: SearchResult | null;
  errorMessage: string | null;
}

export function SearchResults({
  searchStatus,
  searchResult,
  errorMessage,
}: SearchResultsProps) {
  if (searchStatus === "idle") {
    return (
      <EmptySearchState
        title="Ask a question to get started"
        description="OpsRecall will generate an answer and show the source passages it used."
      />
    );
  }

  if (searchStatus === "loading") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-xl border border-border bg-surface-muted px-4 py-8 text-center"
      >
        <p className="text-sm font-medium text-foreground">Searching documents…</p>
        <p className="mt-1 text-sm text-muted">
          Retrieving relevant passages and generating an answer.
        </p>
      </div>
    );
  }

  if (searchStatus === "error") {
    return (
      <div
        role="alert"
        className="rounded-xl border border-danger-border bg-danger-bg px-4 py-6"
      >
        <p className="text-sm font-medium text-danger-text">Search failed</p>
        <p className="mt-1 text-sm text-danger-text">
          {errorMessage ?? "Something went wrong while searching. Try again."}
        </p>
      </div>
    );
  }

  if (searchStatus === "empty" || !searchResult || searchResult.sources.length === 0) {
    return (
      <EmptySearchState
        title="No matching passages"
        description="Try a more specific question, or upload additional documents."
      />
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-border/80 bg-surface-muted/90 p-4 ring-1 ring-border/40 sm:p-5">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">
          Answer
        </h2>
        <p className="mt-3 text-sm leading-6 text-foreground">{searchResult.answer}</p>
      </section>

      <section>
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">
            Sources
          </h2>
          <span className="text-xs text-muted-soft">
            {searchResult.sources.length}{" "}
            {searchResult.sources.length === 1 ? "passage" : "passages"}
          </span>
        </div>
        <ul className="flex flex-col gap-3">
          {searchResult.sources.map((sourcePassage) => (
            <li
              key={sourcePassage.id}
              className="rounded-2xl border border-border/80 bg-surface-muted/90 p-4 ring-1 ring-border/40"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <p className="text-sm font-medium text-foreground">
                  {sourcePassage.filename}
                </p>
                <div className="flex flex-wrap gap-2 text-xs text-muted">
                  {sourcePassage.pageNumber !== undefined ? (
                    <span className="rounded-md bg-surface px-1.5 py-0.5">
                      Page {sourcePassage.pageNumber}
                    </span>
                  ) : null}
                  {sourcePassage.relevanceScore !== undefined ? (
                    <span className="rounded-md bg-accent-soft px-1.5 py-0.5 text-accent">
                      {formatRelevanceScore(sourcePassage.relevanceScore)} relevant
                    </span>
                  ) : null}
                </div>
              </div>
              <p className="mt-2 text-sm leading-6 text-muted">
                {sourcePassage.excerpt}
              </p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function EmptySearchState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-xl border border-dashed border-border-strong bg-surface-muted px-4 py-10 text-center">
      <p className="text-sm font-medium text-foreground">{title}</p>
      <p className="mt-1 text-sm text-muted">{description}</p>
    </div>
  );
}