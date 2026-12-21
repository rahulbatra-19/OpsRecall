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
    <div className="border-t border-border bg-surface p-2.5 sm:p-4">
      {suggestedQuestions.length > 0 ? (
        <div className="mb-2 flex gap-2 overflow-x-auto overscroll-contain pb-0.5 sm:mb-3">
          {suggestedQuestions.map((suggestedQuestion) => (
            <button
              key={suggestedQuestion}
              type="button"
              disabled={isSendingMessage || disabled}
              onClick={() => onSuggestedQuestionSelect(suggestedQuestion)}
              className="shrink-0 rounded-full border border-border bg-surface-muted px-3 py-1.5 text-left text-xs text-muted hover:border-accent hover:text-foreground disabled:opacity-50"
            >
              {suggestedQuestion}
            </button>
          ))}
        </div>
      ) : null}

      <form
        className="flex items-end gap-2 rounded-2xl border border-border bg-surface-muted p-2"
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
          rows={1}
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
          className="max-h-28 min-h-[40px] min-w-0 flex-1 resize-none rounded-xl border border-transparent bg-surface px-3 py-2 text-sm text-foreground outline-none placeholder:text-muted-soft focus:border-accent sm:min-h-[44px] sm:py-2.5"
        />
        <button
          type="submit"
          disabled={!hasMessageToSend}
          className="inline-flex shrink-0 items-center justify-center rounded-xl bg-accent px-3 py-2 text-sm font-medium text-accent-foreground hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50 sm:px-4 sm:py-2.5"
        >
          {isSendingMessage ? "Thinking…" : "Send"}
        </button>
      </form>
      <p className="mt-1.5 hidden text-[11px] text-muted-soft sm:mt-2 sm:block">
        Press Enter to send · Shift+Enter for a new line
      </p>
    </div>
  );
}