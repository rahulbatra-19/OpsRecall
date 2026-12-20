import type { ChatMessage } from "./types";
import { MOCK_MEMBER } from "./mock-member";

export const SUGGESTED_MEMBER_QUESTIONS = [
  "How do we handle HubSpot API rate limits?",
  "What is our refund policy?",
  "Explain our authentication flow.",
  "What should I do when an API returns 429?",
] as const;

const memberFirstName = MOCK_MEMBER.name.split(" ")[0];

export const STARTER_CHAT_MESSAGES: ChatMessage[] = [
  {
    id: "chat-welcome",
    role: "assistant",
    createdAt: "2026-12-20T10:05:00.000Z",
    content: `Hi ${memberFirstName} — I'm your OpsRecall assistant. I answer questions using the documents your team has shared with you. Ask about policies, SOPs, API guides, or anything else in your knowledge library.`,
    status: "complete",
  },
];