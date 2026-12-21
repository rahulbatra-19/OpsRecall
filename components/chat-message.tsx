"use client";

import { useState } from "react";
import { CitationAnswer } from "@/components/citation-answer";
import { SourceList } from "@/components/source-list";
import { formatMessageTime } from "@/lib/format";
import type { ChatMessage } from "@/lib/types";

interface ChatMessageBubbleProps {
  message: ChatMessage;
}

export function ChatMessageBubble({ message }: ChatMessageBubbleProps) {
  const isUser = message.role === "user";
  const [activeCitationId, setActiveCitationId] = useState<number | null>(null);

  function handleCitationClick(citationId: number) {
    setActiveCitationId(citationId);
    document
      .getElementById(`citation-${message.id}-${citationId}`)
      ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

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
                : "rounded-bl-md border border-border bg-surface-muted text-foreground"
          }`}
        >
          {isUser || message.status === "error" ? (
            <p className="whitespace-pre-wrap">{message.content}</p>
          ) : (
            <CitationAnswer
              text={message.content}
              onCitationClick={handleCitationClick}
            />
          )}
        </div>

        {!isUser && message.sources && message.sources.length > 0 ? (
          <div className="w-full rounded-xl border border-border bg-surface p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
              Sources
            </p>
            <div className="mt-2">
              <SourceList
                sources={message.sources}
                activeCitationId={activeCitationId}
                idPrefix={message.id}
              />
            </div>
          </div>
        ) : null}

        <p className={`text-[11px] text-muted-soft ${isUser ? "text-right" : ""}`}>
          {formatMessageTime(message.createdAt)}
        </p>
      </div>
    </article>
  );
}
