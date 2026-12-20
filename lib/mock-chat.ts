import type { ChatMessage } from "./types";
import { MOCK_MEMBER } from "./mock-member";

export const CHAT_SUGGESTIONS = [
  "How do we handle HubSpot API rate limits?",
  "What is our refund policy?",
  "Explain our authentication flow.",
  "What should I do when an API returns 429?",
] as const;

export const INITIAL_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: "msg-welcome",
    role: "assistant",
    createdAt: "2026-12-20T10:05:00.000Z",
    content: `Hi ${MOCK_MEMBER.name.split(" ")[0]} — I'm your OpsRecall assistant. I answer questions using the documents your team has shared with you. Ask about policies, SOPs, API guides, or anything else in your knowledge library.`,
    status: "complete",
  },
];