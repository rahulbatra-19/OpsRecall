import "server-only";
import { createHash } from "node:crypto";
import { getSupabaseClient } from "@/lib/supabase";
import { extractText, type FileType } from "@/lib/extractions";
import { chunkText } from "./chunking";
import { generateDocumentEmbeddings } from "./embeddings";

export class IngestionError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
    this.name = "IngestionError";
  }
}

export async function ingestDocument(file: File, workspaceId: string) {
  const supabase = getSupabaseClient();
  const fileType = file.name.split(".").pop()?.toLowerCase();

  if (fileType !== "pdf" && fileType !== "txt" && fileType !== "md") {
    throw new IngestionError("Unsupported file type", 415);
  }

  // Read once and reuse the same buffer.
  const buffer = Buffer.from(await file.arrayBuffer());

  // Generate a hash for exact duplicate detection.
  const contentHash = createHash("sha256").update(buffer).digest("hex");

  const { data: existing, error: lookupError } = await supabase
    .from("documents")
    .select("id")
    .eq("workspace_id", workspaceId)
    .eq("content_hash", contentHash)
    .maybeSingle();

  if (lookupError) {
    throw lookupError;
  }

  if (existing) {
    throw new IngestionError("Document already exists", 409);
  }

  // Extraction and chunking.
  let sections;

 try {
   sections = await extractText(buffer, fileType as FileType);
 } catch (error) {
   console.error("Text extraction failed:", {
     filename: file.name,
     error,
   });

   throw new IngestionError("Could not extract text from the file", 422);
 }

  const chunks = chunkText(sections);

  if (chunks.length === 0) {
    throw new IngestionError("No extractable text found", 422);
  }

  // MVP limit to control API usage.
  if (chunks.length > 100) {
    throw new IngestionError("Document exceeds the 100-chunk limit", 422);
  }

  const embeddings = await generateDocumentEmbeddings(chunks, file.name);

  // Insert document metadata.
  const { data: document, error: documentError } = await supabase
    .from("documents")
    .insert({
      workspace_id: workspaceId,
      filename: file.name,
      file_type: fileType,
      content_hash: contentHash,
    })
    .select("id")
    .single();

  if (documentError) {
    if (documentError.code === "23505") {
      throw new IngestionError("Document already exists", 409);
    }

    throw documentError;
  }

  // Associate each chunk with its embedding.
  const rows = chunks.map((chunk, index) => ({
    document_id: document.id,
    content: chunk.content,
    chunk_index: chunk.chunkIndex,
    embedding: JSON.stringify(embeddings[index]),
    metadata: chunk.metadata,
  }));

  // Bulk insert rather than inserting individually.
  const { error: chunkError } = await supabase
    .from("document_chunks")
    .insert(rows);

  if (chunkError) {
    // Best-effort cleanup of incomplete ingestion.
    const { error: cleanupError } = await supabase
      .from("documents")
      .delete()
      .eq("id", document.id)
      .eq("workspace_id", workspaceId);

    if (cleanupError) {
      console.error("Ingestion cleanup failed", cleanupError);
    }

    throw chunkError;
  }

  return {
    documentId: document.id,
    filename: file.name,
    chunkCount: chunks.length,
  };
}
