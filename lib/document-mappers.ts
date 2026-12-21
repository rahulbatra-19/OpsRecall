import { getDocumentKind } from "@/lib/format";
import type {
  ChatSource,
  DocumentRecord,
  KnowledgeDocument,
  SourcePassage,
} from "@/lib/types";

export function mapDocumentRecord(
  record: DocumentRecord,
): KnowledgeDocument | null {
  const kind = getDocumentKind(record.filename) ?? getDocumentKind(`file.${record.file_type}`);

  if (!kind) {
    return null;
  }

  return {
    id: record.id,
    name: record.filename,
    kind,
    uploadedAt: record.created_at ?? new Date().toISOString(),
    status: "ready",
  };
}

export function mapChatSources(sources: ChatSource[]): SourcePassage[] {
  return sources.map((source) => ({
    id: source.id,
    citationId: source.citationId,
    filename: source.filename,
    excerpt: source.content,
    pageNumber: source.metadata?.page,
    sectionHeading: source.metadata?.section,
    relevanceScore: source.similarity,
  }));
}
