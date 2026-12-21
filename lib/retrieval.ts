import "server-only";

import { getSupabaseClient } from "./supabase";
import { generateQueryEmbedding } from "./embeddings";
import type { RetrievedChunk } from "./schemas/chat";

export async function retrieveChunks(
  question: string,
  matchCount = 5,
  documentId?: string,
): Promise<RetrievedChunk[]> {
  const supabase = getSupabaseClient();

  const embedding = await generateQueryEmbedding(question);

  const { data, error } = await supabase.rpc("match_document_chunks", {
    query_embedding: JSON.stringify(embedding),
    match_count: matchCount,
    filter_document_id: documentId ?? null,
  });

  if (error) {
    throw error;
  }

  return data ?? [];
}