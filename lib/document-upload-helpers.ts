import { getDocumentKind } from "@/lib/format";
import type { KnowledgeDocument } from "@/lib/types";

export const ACCEPTED_FILE_EXTENSIONS = [".pdf", ".txt", ".md"] as const;

export function partitionFilesBySupportedType(selectedFiles: File[]) {
  const supportedFiles: File[] = [];
  const unsupportedFiles: File[] = [];

  for (const file of selectedFiles) {
    if (getDocumentKind(file.name)) {
      supportedFiles.push(file);
    } else {
      unsupportedFiles.push(file);
    }
  }

  return { supportedFiles, unsupportedFiles };
}

export function buildPendingDocumentFromFile(file: File): KnowledgeDocument {
  const fileKind = getDocumentKind(file.name);

  return {
    id: `${file.name}-${file.size}-${file.lastModified}-${crypto.randomUUID()}`,
    name: file.name,
    kind: fileKind ?? "txt",
    sizeBytes: file.size,
    uploadedAt: new Date().toISOString(),
    status: "uploading",
  };
}

export function markPendingDocumentsAsReady(
  documents: KnowledgeDocument[],
  pendingDocumentIds: string[],
): KnowledgeDocument[] {
  return documents.map((document) => {
    const isPending = pendingDocumentIds.includes(document.id);

    if (!isPending) {
      return document;
    }

    return { ...document, status: "ready" };
  });
}

export function formatUnsupportedFileMessage(unsupportedFiles: File[]): string {
  const fileNames = unsupportedFiles.map((file) => file.name).join(", ");

  return `Unsupported file type: ${fileNames}. Use PDF, TXT, or Markdown.`;
}