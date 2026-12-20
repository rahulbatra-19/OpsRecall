"use client";

interface ChatComposerProps {
  composerMessage: string;
  isSendingMessage: boolean;
  disabled?: boolean;
  suggestedQuestions: readonly string[];
  onComposerMessageChange: (message: string) => void;
  onSendMessage: () => void;
  onSuggestedQuestionSelect: (question: string) => void;
}

export function ChatComposer({
  composerMessage,
  isSendingMessage,
  disabled = false,
  suggestedQuestions,
  onComposerMessageChange,
  onSendMessage,
  onSuggestedQuestionSelect,
}: ChatComposerProps) {
  const hasMessageToSend =
    composerMessage.trim().length > 0 && !isSendingMessage && !disabled;

  return (
    <div className="border-t border-border/80 bg-surface/90 p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap gap-2">
        {suggestedQuestions.map((suggestedQuestion) => (
          <button
            key={suggestedQuestion}
            type="button"
            disabled={isSendingMessage || disabled}
            onClick={() => onSuggestedQuestionSelect(suggestedQuestion)}
            className="rounded-full border border-border bg-surface-muted px-3 py-1.5 text-left text-xs text-muted hover:border-accent hover:text-foreground disabled:opacity-50"
          >
            {suggestedQuestion}
          </button>
        ))}
      </div>

      <form
        className="flex flex-col gap-2 rounded-2xl border border-border/80 bg-surface-muted/90 p-2 ring-1 ring-border/40 sm:flex-row sm:items-end"
        onSubmit={(event) => {
          event.preventDefault();
          if (hasMessageToSend) {
            onSendMessage();
          }
        }}
      >
        <label className="sr-only" htmlFor="chat-message-input">
          Message OpsRecall
        </label>
        <textarea
          id="chat-message-input"
          rows={2}
          value={composerMessage}
          onChange={(event) => onComposerMessageChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              if (hasMessageToSend) {
                onSendMessage();
              }
            }
          }}
          disabled={isSendingMessage || disabled}
          placeholder="Ask about policies, SOPs, or internal docs…"
          className="min-h-[44px] min-w-0 flex-1 resize-none rounded-xl border border-transparent bg-surface px-3 py-2.5 text-sm text-foreground outline-none placeholder:text-muted-soft focus:border-accent"
        />
        <button
          type="submit"
          disabled={!hasMessageToSend}
          className="inline-flex items-center justify-center rounded-xl bg-accent px-4 py-2.5 text-sm font-medium text-accent-foreground hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isSendingMessage ? "Thinking…" : "Send"}
        </button>
      </form>
      <p className="mt-2 text-[11px] text-muted-soft">
        Press Enter to send · Shift+Enter for a new line
      </p>
    </div>
  );
}