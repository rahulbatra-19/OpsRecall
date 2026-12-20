export type DocumentKind = "pdf" | "txt" | "md";

export type DocumentStatus = "ready" | "uploading" | "error";

export interface KnowledgeDocument {
  id: string;
  name: string;
  kind: DocumentKind;
  sizeBytes: number;
  uploadedAt: string;
  status: DocumentStatus;
  errorMessage?: string;
}

export interface SourcePassage {
  id: string;
  filename: string;
  excerpt: string;
  pageNumber?: number;
  relevanceScore?: number;
}

export interface SearchResult {
  query: string;
  answer: string;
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