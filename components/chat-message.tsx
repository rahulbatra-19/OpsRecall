import { formatMessageTime, formatRelevanceScore } from "@/lib/format";
import type { ChatMessage } from "@/lib/types";

interface ChatMessageBubbleProps {
  message: ChatMessage;
}

export function ChatMessageBubble({ message }: ChatMessageBubbleProps) {
  const isUser = message.role === "user";

  return (
    <article
      className={`flex ${isUser ? "justify-end" : "justify-start"}`}
      aria-label={isUser ? "Your message" : "Assistant message"}
    >
      <div
        className={`max-w-[92%] sm:max-w-[80%] ${
          isUser ? "items-end" : "items-start"
        } flex flex-col gap-2`}
      >
        <div
          className={`rounded-2xl px-4 py-3 text-sm leading-6 ${
            isUser
              ? "rounded-br-md bg-accent text-accent-foreground"
              : message.status === "error"
                ? "rounded-bl-md border border-danger-border bg-danger-bg text-danger-text"
                : "rounded-bl-md border border-border/80 bg-surface-muted text-foreground"
          }`}
        >
          <p>{message.content}</p>
        </div>

        {!isUser && message.sources && message.sources.length > 0 ? (
          <div className="w-full rounded-xl border border-border/80 bg-surface/80 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
              Sources
            </p>
            <ul className="mt-2 space-y-2">
              {message.sources.map((source) => (
                <li
                  key={source.id}
                  className="rounded-lg border border-border bg-surface-muted px-3 py-2"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-medium text-foreground">
                      {source.filename}
                    </p>
                    {source.pageNumber !== undefined ? (
                      <span className="rounded bg-surface px-1.5 py-0.5 text-[10px] text-muted">
                        Page {source.pageNumber}
                      </span>
                    ) : null}
                    {source.relevanceScore !== undefined ? (
                      <span className="rounded bg-accent-soft px-1.5 py-0.5 text-[10px] text-accent">
                        {formatRelevanceScore(source.relevanceScore)}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    {source.excerpt}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <p className={`text-[11px] text-muted-soft ${isUser ? "text-right" : ""}`}>
          {formatMessageTime(message.createdAt)}
        </p>
      </div>
    </article>
  );
}