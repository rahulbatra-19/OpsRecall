import "server-only";

import { getSupabaseClient } from "./supabase";
import { generateQueryEmbedding } from "./embeddings";
import type { RetrievedChunk } from "./schemas/chat";

export async function retrieveChunks(
  question: string,
  workspaceId: string,
  matchCount = 5,
  documentId?: string,
): Promise<RetrievedChunk[]> {
  const supabase = getSupabaseClient();

  const embedding = await generateQueryEmbedding(question);

  const args = {
    query_embedding: JSON.stringify(embedding),
    filter_workspace_id: workspaceId,
    match_count: matchCount,
    filter_document_id: documentId ?? null,
  };

  const hybrid = await supabase.rpc("hybrid_match_document_chunks", {
    ...args,
    query_text: question,
  });

  if (!hybrid.error) {
    return hybrid.data ?? [];
  }

  // Fall back only to the workspace-scoped vector RPC if hybrid is unavailable.
  // Surface other errors (including permission errors) rather than hiding them.
  if (hybrid.error.code !== "PGRST202") {
    throw hybrid.error;
  }

  console.warn(
    "Hybrid search RPC unavailable; falling back to workspace-scoped vector search. Apply the hybrid search migration.",
  );

  const { data, error } = await supabase.rpc("match_document_chunks", args);

  if (error) {
    throw error;
  }

  return data ?? [];
}
