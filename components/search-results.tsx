"use client";

import { useState } from "react";
import { CitationAnswer } from "@/components/citation-answer";
import { SourceList } from "@/components/source-list";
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
  const [activeCitationId, setActiveCitationId] = useState<number | null>(null);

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

  if (searchStatus === "empty" || !searchResult) {
    return (
      <EmptySearchState
        title="No matching passages"
        description="Try a more specific question, or upload additional documents."
      />
    );
  }

  function handleCitationClick(citationId: number) {
    setActiveCitationId(citationId);
    document
      .getElementById(`citation-search-${citationId}`)
      ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-border bg-surface-muted p-4 sm:p-5">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-muted">
          Answer
        </h2>
        <div className="mt-3 text-sm leading-6 text-foreground">
          <CitationAnswer
            text={searchResult.answer}
            onCitationClick={handleCitationClick}
          />
        </div>
      </section>

      {searchResult.sources.length > 0 ? (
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
          <SourceList
            sources={searchResult.sources}
            activeCitationId={activeCitationId}
            idPrefix="search"
          />
        </section>
      ) : null}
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
