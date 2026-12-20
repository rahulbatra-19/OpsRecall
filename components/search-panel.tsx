"use client";

import { SearchInput } from "@/components/search-input";
import { SearchResults } from "@/components/search-results";
import type { SearchResult, SearchStatus } from "@/lib/types";

interface SearchPanelProps {
  query: string;
  searchStatus: SearchStatus;
  searchResult: SearchResult | null;
  searchError: string | null;
  onQueryChange: (value: string) => void;
  onSearch: () => void;
}

export function SearchPanel({
  query,
  searchStatus,
  searchResult,
  searchError,
  onQueryChange,
  onSearch,
}: SearchPanelProps) {
  return (
    <div className="flex flex-1 flex-col gap-5 p-4 sm:p-6">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
          Direct search
        </p>
        <h2 className="mt-2 text-xl font-semibold tracking-tight text-foreground">
          Look up an answer fast
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">
          Use search when you want a single grounded response without keeping
          the conversation thread.
        </p>
      </div>

      <SearchInput
        query={query}
        isSearching={searchStatus === "loading"}
        onQueryChange={onQueryChange}
        onSearch={onSearch}
      />

      <SearchResults
        status={searchStatus}
        result={searchResult}
        errorMessage={searchError}
      />
    </div>
  );
}