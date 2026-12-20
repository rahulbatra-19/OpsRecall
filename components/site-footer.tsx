import { CREATOR_GITHUB_URL, CREATOR_NAME } from "@/lib/site";

interface SiteFooterProps {
  tagline?: string;
}

export function SiteFooter({
  tagline = "OpsRecall · Lightweight RAG for business documentation",
}: SiteFooterProps) {
  return (
    <footer className="border-t border-border/80 py-6">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 text-sm text-muted sm:px-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <p>{tagline}</p>
          <p>Answers with citations, not guesswork.</p>
        </div>
        <p className="text-xs text-muted-soft">
          Made by{" "}
          <span className="text-muted">{CREATOR_NAME}</span>
          {" · "}
          <a
            href={CREATOR_GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-accent hover:text-accent-hover"
          >
            GitHub
          </a>
        </p>
      </div>
    </footer>
  );
}