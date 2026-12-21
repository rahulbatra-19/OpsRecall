"use client";

interface CitationAnswerProps {
  text: string;
  onCitationClick?: (citationId: number) => void;
}

export function CitationAnswer({ text, onCitationClick }: CitationAnswerProps) {
  const parts = text.split(/(\[\d+\])/g);

  return (
    <p className="whitespace-pre-wrap">
      {parts.map((part, index) => {
        const match = part.match(/^\[(\d+)\]$/);

        if (!match) {
          return <span key={`${part}-${index}`}>{part}</span>;
        }

        const citationId = Number(match[1]);

        return (
          <button
            key={`${part}-${index}`}
            type="button"
            onClick={() => onCitationClick?.(citationId)}
            className="mx-0.5 inline-flex rounded bg-accent-soft px-1 text-xs font-semibold text-accent hover:underline"
            aria-label={`Jump to citation ${citationId}`}
          >
            [{citationId}]
          </button>
        );
      })}
    </p>
  );
}
