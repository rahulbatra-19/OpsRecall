import { z } from "zod";

export const MessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(6000),
});

export const ChatRequestSchema = z.object({
  question: z.string().trim().min(1).max(2000),
  history: z.array(MessageSchema).max(40).default([]),
  documentId: z.string().uuid().optional(),
});

export type ChatRequest = z.infer<typeof ChatRequestSchema>;

export type Message = z.infer<typeof MessageSchema>;

export type RetrievedChunk = {
  id: string;
  document_id: string;
  filename: string;
  content: string;
  chunk_index: number;
  similarity: number;
  metadata: {
    page?: number;
    section?: string;
  };
};

export type Source = RetrievedChunk & {
  citationId: number;
};

export type ChatResponse = {
  answer: string;
  answerFound: boolean;
  sources: Source[];
};
