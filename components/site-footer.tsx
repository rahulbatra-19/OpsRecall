import { CREATOR_GITHUB_URL, CREATOR_NAME } from "@/lib/site";

interface SiteFooterProps {
  tagline?: string;
  compact?: boolean;
}

export function SiteFooter({
  tagline = "OpsRecall · Lightweight RAG for business documentation",
  compact = false,
}: SiteFooterProps) {
  return (
    <footer
      className={`shrink-0 border-t border-border ${compact ? "py-3" : "py-6"}`}
    >
      <div
        className={`mx-auto flex max-w-7xl px-4 text-sm text-muted sm:px-6 ${
          compact
            ? "flex-col gap-1 sm:flex-row sm:items-center sm:justify-between"
            : "flex-col gap-3"
        }`}
      >
        {compact ? (
          <>
            <p className="truncate">{tagline}</p>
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
          </>
        ) : (
          <>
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
          </>
        )}
      </div>
    </footer>
  );
}