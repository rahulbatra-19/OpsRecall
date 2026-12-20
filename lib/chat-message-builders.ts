import type { ChatMessage, SourcePassage } from "@/lib/types";

function createMessageId(prefix: "user" | "assistant" | "error"): string {
  return `chat-${prefix}-${crypto.randomUUID()}`;
}

export function buildUserChatMessage(question: string): ChatMessage {
  return {
    id: createMessageId("user"),
    role: "user",
    content: question,
    createdAt: new Date().toISOString(),
  };
}

export function buildAssistantChatMessage(
  answer: string,
  sources?: SourcePassage[],
): ChatMessage {
  return {
    id: createMessageId("assistant"),
    role: "assistant",
    content: answer,
    createdAt: new Date().toISOString(),
    sources,
    status: "complete",
  };
}

export function buildAssistantErrorMessage(message: string): ChatMessage {
  return {
    id: createMessageId("error"),
    role: "assistant",
    content: message,
    createdAt: new Date().toISOString(),
    status: "error",
  };
}