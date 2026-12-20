"use client";

interface SearchInputProps {
  searchQuery: string;
  isSearching: boolean;
  disabled?: boolean;
  onSearchQueryChange: (query: string) => void;
  onSearch: () => void;
}

export function SearchInput({
  searchQuery,
  isSearching,
  disabled = false,
  onSearchQueryChange,
  onSearch,
}: SearchInputProps) {
  const canSubmitSearch =
    searchQuery.trim().length > 0 && !isSearching && !disabled;

  return (
    <form
      className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-surface-muted/80 p-2 ring-1 ring-border/50 sm:flex-row sm:items-center"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSubmitSearch) {
          onSearch();
        }
      }}
    >
      <label className="sr-only" htmlFor="knowledge-query">
        Ask a question about your documents
      </label>
      <input
        id="knowledge-query"
        type="search"
        value={searchQuery}
        onChange={(event) => onSearchQueryChange(event.target.value)}
        placeholder="How do we handle HubSpot API rate limits?"
        disabled={isSearching}
        className="min-w-0 flex-1 rounded-lg border border-transparent bg-surface px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-soft focus:border-accent"
      />
      <button
        type="submit"
        disabled={!canSubmitSearch}
        className="inline-flex items-center justify-center rounded-lg bg-accent px-4 py-2.5 text-sm font-medium text-accent-foreground hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isSearching ? "Searching…" : "Search"}
      </button>
    </form>
  );
}