"use client";

import { useEffect, useRef } from "react";
import { ChatComposer } from "@/components/chat-composer";
import { ChatMessageBubble } from "@/components/chat-message";
import { MOCK_MEMBER } from "@/lib/mock-member";
import type { ChatMessage } from "@/lib/types";

interface ChatPanelProps {
  messages: ChatMessage[];
  draft: string;
  isSending: boolean;
  isTyping: boolean;
  hasDocuments: boolean;
  suggestions: readonly string[];
  onDraftChange: (value: string) => void;
  onSend: () => void;
  onSuggestionSelect: (value: string) => void;
}

export function ChatPanel({
  messages,
  draft,
  isSending,
  isTyping,
  hasDocuments,
  suggestions,
  onDraftChange,
  onSend,
  onSuggestionSelect,
}: ChatPanelProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, isTyping]);

  return (
    <div className="flex min-h-[32rem] flex-1 flex-col overflow-hidden md:min-h-[calc(100vh-13rem)]">
      <div className="border-b border-border/80 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
            AI
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">
              Company knowledge assistant
            </p>
            <p className="text-xs text-muted">
              Chatting with {MOCK_MEMBER.name} · grounded in uploaded docs
            </p>
          </div>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5"
        role="log"
        aria-live="polite"
        aria-relevant="additions"
      >
        {!hasDocuments ? (
          <div className="rounded-xl border border-dashed border-border-strong bg-surface-muted px-4 py-6 text-center">
            <p className="text-sm font-medium text-foreground">No documents yet</p>
            <p className="mt-1 text-sm text-muted">
              Upload knowledge for this member before starting the chat.
            </p>
          </div>
        ) : null}

        {messages.map((message) => (
          <ChatMessageBubble key={message.id} message={message} />
        ))}

        {isTyping ? (
          <div aria-live="polite" className="flex justify-start">
            <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md border border-border/80 bg-surface-muted px-4 py-3 text-sm text-muted">
              <span className="flex gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-muted-soft" />
                <span className="h-1.5 w-1.5 rounded-full bg-muted-soft" />
                <span className="h-1.5 w-1.5 rounded-full bg-muted-soft" />
              </span>
              Reviewing documents…
            </div>
          </div>
        ) : null}
        <div ref={bottomRef} />
      </div>

      <ChatComposer
        draft={draft}
        isSending={isSending}
        disabled={!hasDocuments}
        suggestions={suggestions}
        onDraftChange={onDraftChange}
        onSend={onSend}
        onSuggestionSelect={onSuggestionSelect}
      />
    </div>
  );
}