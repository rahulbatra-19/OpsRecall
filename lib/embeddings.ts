import "server-only";
import { getGeminiClient } from "./gemini";
import type { Chunk } from "./chunking";

export const EMBEDDING_MODEL = "gemini-embedding-2";
export const EMBEDDING_DIMENSIONS = 768;

const BATCH_SIZE = 10;

async function embedTexts(texts: string[]): Promise<number[][]> {
  const ai = getGeminiClient();

  const embeddings: number[][] = [];

  for (let i = 0; i < texts.length; i += BATCH_SIZE) {
    const batch = texts.slice(i, i + BATCH_SIZE);

    const response = await ai.models.embedContent({
      model: EMBEDDING_MODEL,
      contents: batch.map((text) => ({
        parts: [{ text }],
      })),
      config: {
        outputDimensionality: EMBEDDING_DIMENSIONS,
      },
    });

    const results = response.embeddings ?? [];

    if (results.length !== batch.length) {
      throw new Error("Embedding count mismatch");
    }

    for (const result of results) {
      const values = result.values;

      if (
        !values ||
        values.length !== EMBEDDING_DIMENSIONS ||
        !values.every(Number.isFinite) ||
        !values.some((value) => value !== 0)
      ) {
        throw new Error("Invalid embedding received");
      }

      embeddings.push(values);
    }
  }

  return embeddings;
}

export async function generateDocumentEmbeddings(
  chunks: Chunk[],
  filename: string,
): Promise<number[][]> {
  const texts = chunks.map(
    (chunk) => `title: ${filename} | text: ${chunk.content}`,
  );

  return embedTexts(texts);
}

export async function generateQueryEmbedding(
  question: string,
): Promise<number[]> {
  const [embedding] = await embedTexts([
    `task: question answering | query: ${question}`,
  ]);

  return embedding;
}
