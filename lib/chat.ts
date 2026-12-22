import "server-only";

import { rewriteQuery } from "./query-rewriting";
import { retrieveChunks } from "./retrieval";
import { generateAnswer } from "./generation";

import type { ChatRequest, ChatResponse } from "./schemas/chat";

const UNKNOWN_ANSWER = "I couldn't find a supported answer in your documents.";

export async function askQuestion({
  question,
  history,
  documentId,
}: ChatRequest, workspaceId: string): Promise<ChatResponse> {
  // 1. Resolve conversational references.
  const standaloneQuestion = await rewriteQuery(question, history);

  // 2. Retrieve relevant documents.
  const chunks = await retrieveChunks(standaloneQuestion, workspaceId, 5, documentId);

  const sources = chunks.map((chunk, index) => ({
    ...chunk,
    citationId: index + 1,
  }));

  // 3. Handle empty retrieval.
  if (chunks.length === 0) {
    return {
      answer: UNKNOWN_ANSWER,
      answerFound: false,
      sources: [],
    };
  }

  // 4. Generate a grounded answer.
  const result = await generateAnswer(standaloneQuestion, chunks);
console.log("result", result);
  // 5. Validate citations.
const citations = [
  ...result.answer.matchAll(/\[(\d+(?:\s*,\s*\d+)*)\]/g),
].flatMap((match) => match[1].split(",").map((id) => Number(id.trim())));

  const validCitations =
    citations.length > 0 &&
    citations.every((id) => sources.some((source) => source.citationId === id));

  console.log("RAG Debug:", {
    retrievedChunkCount: chunks.length,
    answerFound: result.answerFound,
    answerLength: result.answer.length,
    citations,
    validCitations,
  });

  if (!result.answerFound || !result.answer.trim() || !validCitations) {
    return {
      answer: UNKNOWN_ANSWER,
      answerFound: false,
      sources,
    };
  }
  const cleanAnswer = result.answer
    .replace(/\s*\[\d+(?:\s*,\s*\d+)*\]/g, "")
    .trim();

  return {
    answer: cleanAnswer,
    answerFound: true,
    sources,
  };

  // 6. Return final response.
  return {
    answer: result.answer,
    answerFound: true,
    sources,
  };
}
