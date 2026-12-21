"use client";

import { SearchInput } from "@/components/search-input";
import { SearchResults } from "@/components/search-results";
import type { KnowledgeDocument, SearchResult, SearchStatus } from "@/lib/types";

interface SearchPanelProps {
  searchQuery: string;
  searchStatus: SearchStatus;
  searchResult: SearchResult | null;
  searchErrorMessage: string | null;
  documents: KnowledgeDocument[];
  selectedDocumentId: string;
  onSearchQueryChange: (query: string) => void;
  onSelectedDocumentIdChange: (documentId: string) => void;
  onSearch: () => void;
}

export function SearchPanel({
  searchQuery,
  searchStatus,
  searchResult,
  searchErrorMessage,
  documents,
  selectedDocumentId,
  onSearchQueryChange,
  onSelectedDocumentIdChange,
  onSearch,
}: SearchPanelProps) {
  const readyDocuments = documents.filter((document) => document.status === "ready");

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain p-4 sm:p-6">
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

      <div className="flex flex-col gap-3">
        <label className="text-xs font-medium text-muted" htmlFor="search-document-filter">
          Limit search to one document
        </label>
        <select
          id="search-document-filter"
          value={selectedDocumentId}
          onChange={(event) => onSelectedDocumentIdChange(event.target.value)}
          disabled={searchStatus === "loading"}
          className="rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-accent"
        >
          <option value="">All documents</option>
          {readyDocuments.map((document) => (
            <option key={document.id} value={document.id}>
              {document.name}
            </option>
          ))}
        </select>
      </div>

      <SearchInput
        searchQuery={searchQuery}
        isSearching={searchStatus === "loading"}
        disabled={readyDocuments.length === 0}
        onSearchQueryChange={onSearchQueryChange}
        onSearch={onSearch}
      />

      <SearchResults
        searchStatus={searchStatus}
        searchResult={searchResult}
        errorMessage={searchErrorMessage}
      />
    </div>
  );
}
