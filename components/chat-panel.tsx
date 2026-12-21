"use client";

import { useEffect, useRef } from "react";
import { ChatComposer } from "@/components/chat-composer";
import { ChatMessageBubble } from "@/components/chat-message";
import { WORKSPACE_MEMBER } from "@/lib/workspace-member";
import type { ChatMessage } from "@/lib/types";

interface ChatPanelProps {
  chatMessages: ChatMessage[];
  composerMessage: string;
  isSendingMessage: boolean;
  isAssistantTyping: boolean;
  memberHasDocuments: boolean;
  documentsAreLoading: boolean;
  suggestedQuestions: readonly string[];
  onComposerMessageChange: (message: string) => void;
  onSendMessage: () => void;
  onSuggestedQuestionSelect: (question: string) => void;
  onNewChat: () => void;
  canExportConversation: boolean;
  onExportConversation: () => void;
}

export function ChatPanel({
  chatMessages,
  composerMessage,
  isSendingMessage,
  isAssistantTyping,
  memberHasDocuments,
  documentsAreLoading,
  suggestedQuestions,
  onComposerMessageChange,
  onSendMessage,
  onSuggestedQuestionSelect,
  onNewChat,
  canExportConversation,
  onExportConversation,
}: ChatPanelProps) {
  const conversationEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    conversationEndRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "end",
    });
  }, [chatMessages, isAssistantTyping]);

  return (
    <div className="flex min-h-[32rem] flex-1 flex-col overflow-hidden md:min-h-[calc(100vh-13rem)]">
      <div className="border-b border-border px-4 py-3 sm:px-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent">
              AI
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">
                Company knowledge assistant
              </p>
              <p className="text-xs text-muted">
                Chatting with {WORKSPACE_MEMBER.name} · grounded in uploaded docs
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExportConversation}
              disabled={!canExportConversation || isSendingMessage}
              className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              Export PDF
            </button>
            <button
              type="button"
              onClick={onNewChat}
              disabled={isSendingMessage}
              className="rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-60"
            >
              New Chat
            </button>
          </div>
        </div>
      </div>

      <div
        className="flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5"
        role="log"
        aria-live="polite"
        aria-relevant="additions"
      >
        {documentsAreLoading ? (
          <div className="rounded-xl border border-border bg-surface-muted px-4 py-6 text-center">
            <p className="text-sm font-medium text-foreground">Loading documents…</p>
            <p className="mt-1 text-sm text-muted">
              Checking which files are available for chat.
            </p>
          </div>
        ) : null}

        {!documentsAreLoading && !memberHasDocuments ? (
          <div className="rounded-xl border border-dashed border-border-strong bg-surface-muted px-4 py-6 text-center">
            <p className="text-sm font-medium text-foreground">No documents yet</p>
            <p className="mt-1 text-sm text-muted">
              Upload knowledge for this member before starting the chat.
            </p>
          </div>
        ) : null}

        {chatMessages.map((chatMessage) => (
          <ChatMessageBubble key={chatMessage.id} message={chatMessage} />
        ))}

        {isAssistantTyping ? (
          <div aria-live="polite" className="flex justify-start">
            <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md border border-border bg-surface-muted px-4 py-3 text-sm text-muted">
              <span className="flex gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-muted-soft" />
                <span className="h-1.5 w-1.5 rounded-full bg-muted-soft" />
                <span className="h-1.5 w-1.5 rounded-full bg-muted-soft" />
              </span>
              Reviewing documents…
            </div>
          </div>
        ) : null}
        <div ref={conversationEndRef} />
      </div>

      <ChatComposer
        composerMessage={composerMessage}
        isSendingMessage={isSendingMessage}
        disabled={!memberHasDocuments || documentsAreLoading}
        suggestedQuestions={suggestedQuestions}
        onComposerMessageChange={onComposerMessageChange}
        onSendMessage={onSendMessage}
        onSuggestedQuestionSelect={onSuggestedQuestionSelect}
      />
    </div>
  );
}
