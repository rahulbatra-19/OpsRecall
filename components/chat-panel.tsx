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
  const conversationListRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const conversationList = conversationListRef.current;

    if (!conversationList) {
      return;
    }

    conversationList.scrollTo({
      top: conversationList.scrollHeight,
      behavior: "smooth",
    });
  }, [chatMessages, isAssistantTyping]);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
      <div className="shrink-0 border-b border-border px-4 py-2.5 sm:px-5 sm:py-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent-soft text-xs font-semibold text-accent sm:h-9 sm:w-9">
              AI
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                Company knowledge assistant
              </p>
              <p className="truncate text-xs text-muted">
                Chatting with {WORKSPACE_MEMBER.name} · grounded in uploaded docs
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onExportConversation}
              disabled={!canExportConversation || isSendingMessage}
              className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-60 sm:px-3"
            >
              Export PDF
            </button>
            <button
              type="button"
              onClick={onNewChat}
              disabled={isSendingMessage}
              className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-60 sm:px-3"
            >
              New Chat
            </button>
          </div>
        </div>
      </div>

      <div
        ref={conversationListRef}
        className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5"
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
      </div>

      <div className="shrink-0">
        <ChatComposer
          composerMessage={composerMessage}
          isSendingMessage={isSendingMessage}
          disabled={!memberHasDocuments || documentsAreLoading}
          suggestedQuestions={
            chatMessages.some((message) => message.role === "user")
              ? []
              : suggestedQuestions
          }
          onComposerMessageChange={onComposerMessageChange}
          onSendMessage={onSendMessage}
          onSuggestedQuestionSelect={onSuggestedQuestionSelect}
        />
      </div>
    </div>
  );
}
