import "server-only";

import { z } from "zod";
import { getGeminiClient } from "./gemini";
import type { RetrievedChunk } from "./schemas/chat";

const AnswerSchema = z.object({
  answer: z.string(),
  answerFound: z.boolean(),
});

export async function generateAnswer(
  question: string,
  chunks: RetrievedChunk[],
) {
  const ai = getGeminiClient();

  const context = chunks.map((chunk, index) => ({
    sourceId: index + 1,
    filename: chunk.filename,
    page: chunk.metadata?.page,
    section: chunk.metadata?.section,
    content: chunk.content,
  }));

  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash-lite",

    contents: JSON.stringify({
      question,
      context,
    }),

    config: {
      systemInstruction: `
You are a business knowledge assistant that answers
questions using the supplied document context.

Support both factual questions and document
summarization requests.

For questions asking what a document is about,
provide a grounded overview of its subject,
purpose, and major topics using the available
context.

If the supplied passages cover only part of the
document, clearly state that limitation.

You may synthesize information across multiple
passages.

Return answerFound as false only when the context
does not provide sufficient evidence to answer
the question.

Cite supporting passages using their supplied
source IDs, for example [1] or [2].

Never invent facts or citations.
      `,

      maxOutputTokens: 4096,
      responseMimeType: "application/json",

      responseJsonSchema: {
        type: "object",
        properties: {
          answer: { type: "string" },
          answerFound: { type: "boolean" },
        },
        required: ["answer", "answerFound"],
      },
    },
  });

  if (!response.text) {
    throw new Error("Answer generation failed");
  }

  return AnswerSchema.parse(JSON.parse(response.text));
}
