import { formatExportDate } from "@/lib/format";
import type { ChatMessage } from "@/lib/types";

interface ConversationPrintReportProps {
  messages: ChatMessage[];
  exportedAt: string;
}

function formatMessageStamp(isoDate: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(isoDate));
}

export function ConversationPrintReport({
  messages,
  exportedAt,
}: ConversationPrintReportProps) {
  return (
    <article className="conversation-print-report">
      <header className="conversation-print-header">
        <div className="conversation-print-brand">
          {/* Native img is more reliable than next/image in print layouts. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/opsrecall-icon.png"
            alt=""
            width={40}
            height={40}
          />
          <div>
            <p className="conversation-print-kicker">OpsRecall</p>
            <h1>Conversation report</h1>
          </div>
        </div>
        <p className="conversation-print-date">
          Exported {formatExportDate(exportedAt)}
        </p>
      </header>

      <ol className="conversation-print-messages">
        {messages.map((message) => {
          const isUser = message.role === "user";

          return (
            <li
              key={message.id}
              className={`conversation-print-message ${
                isUser ? "is-user" : "is-assistant"
              }`}
            >
              <div className="conversation-print-message-meta">
                <strong>{isUser ? "Question" : "Answer"}</strong>
                <span>{formatMessageStamp(message.createdAt)}</span>
              </div>
              <p className="conversation-print-message-body">{message.content}</p>

              {!isUser && message.sources && message.sources.length > 0 ? (
                <div className="conversation-print-sources">
                  <p>Sources</p>
                  <ol>
                    {message.sources.map((source) => (
                      <li key={source.id}>
                        <p className="conversation-print-source-title">
                          [{source.citationId ?? "–"}] {source.filename}
                          {source.pageNumber !== undefined
                            ? ` · Page ${source.pageNumber}`
                            : ""}
                          {source.sectionHeading
                            ? ` · ${source.sectionHeading}`
                            : ""}
                        </p>
                        <p className="conversation-print-source-excerpt">
                          {source.excerpt}
                        </p>
                      </li>
                    ))}
                  </ol>
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
    </article>
  );
}
