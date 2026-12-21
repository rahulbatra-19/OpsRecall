export type DocumentKind = "pdf" | "txt" | "md";

export type DocumentStatus = "ready" | "uploading" | "error";

export interface DocumentRecord {
  id: string;
  filename: string;
  file_type: string;
  content_hash?: string;
  created_at?: string;
}

export interface KnowledgeDocument {
  id: string;
  name: string;
  kind: DocumentKind;
  sizeBytes?: number;
  uploadedAt: string;
  status: DocumentStatus;
  errorMessage?: string;
}

export interface ChatHistoryMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatSource {
  id: string;
  document_id: string;
  filename: string;
  content: string;
  chunk_index: number;
  similarity: number;
  metadata?: {
    page?: number;
    section?: string;
  };
  citationId: number;
}

export interface ChatResponse {
  answer: string;
  answerFound: boolean;
  sources: ChatSource[];
}

export interface SourcePassage {
  id: string;
  citationId?: number;
  filename: string;
  excerpt: string;
  pageNumber?: number;
  sectionHeading?: string;
  relevanceScore?: number;
}

export interface SearchResult {
  query: string;
  answer: string;
  answerFound: boolean;
  sources: SourcePassage[];
}

export type SearchStatus = "idle" | "loading" | "success" | "empty" | "error";

export type ChatRole = "user" | "assistant";

export type ChatMessageStatus = "complete" | "error";

export interface ChatMessage {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
  sources?: SourcePassage[];
  status?: ChatMessageStatus;
}

export type WorkspaceMode = "chat" | "search";

export type DocumentsStatus = "loading" | "ready" | "error";
