import { getWorkspaceToken, handleExpiredWorkspace, SESSION_HEADER } from "@/lib/session-client";
import type { ChatHistoryMessage, ChatResponse, DocumentRecord } from "@/lib/types";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function getErrorMessage(payload: unknown, fallback: string): string {
  if (
    payload &&
    typeof payload === "object" &&
    "error" in payload &&
    typeof payload.error === "string" &&
    payload.error.trim()
  ) {
    return payload.error;
  }

  return fallback;
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();

  if (!text) {
    return null;
  }

  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new ApiError("The server returned an invalid response.", response.status);
  }
}

async function requestJson(
  input: string,
  init: RequestInit,
  fallbackError: string,
): Promise<unknown> {
  const token = await getWorkspaceToken();
  const headers = new Headers(init.headers);
  headers.set(SESSION_HEADER, token);
  let response: Response;

  try {
    response = await fetch(input, { ...init, headers, cache: "no-store" });
  } catch {
    throw new ApiError("Could not reach the server. Check your connection and try again.", 0);
  }

  if (response.status === 401) {
    handleExpiredWorkspace(token);
    throw new ApiError("Workspace session expired. Please reopen your workspace.", 401);
  }

  const payload = await readJson(response);

  if (!response.ok) {
    throw new ApiError(getErrorMessage(payload, fallbackError), response.status);
  }

  return payload;
}

function isDocumentRecord(value: unknown): value is DocumentRecord {
  if (!value || typeof value !== "object") {
    return false;
  }

  const record = value as Record<string, unknown>;

  return (
    typeof record.id === "string" &&
    typeof record.filename === "string" &&
    typeof record.file_type === "string"
  );
}

function isChatResponse(value: unknown): value is ChatResponse {
  if (!value || typeof value !== "object") {
    return false;
  }

  const record = value as Record<string, unknown>;

  return (
    typeof record.answer === "string" &&
    typeof record.answerFound === "boolean" &&
    Array.isArray(record.sources)
  );
}

export async function getDocuments(): Promise<DocumentRecord[]> {
  const payload = await requestJson(
    "/api/documents",
    { method: "GET" },
    "Failed to load documents",
  );

  if (!Array.isArray(payload) || !payload.every(isDocumentRecord)) {
    throw new ApiError("The documents API returned an unexpected response.", 500);
  }

  return payload;
}

export async function uploadDocument(file: File): Promise<{
  documentId: string;
  filename: string;
  chunkCount: number;
}> {
  const formData = new FormData();
  formData.append("file", file);

  const payload = await requestJson(
    "/api/ingest",
    {
      method: "POST",
      body: formData,
    },
    "Document upload failed",
  );

  if (
    !payload ||
    typeof payload !== "object" ||
    typeof (payload as { documentId?: unknown }).documentId !== "string" ||
    typeof (payload as { filename?: unknown }).filename !== "string" ||
    typeof (payload as { chunkCount?: unknown }).chunkCount !== "number"
  ) {
    throw new ApiError("The ingest API returned an unexpected response.", 500);
  }

  return payload as {
    documentId: string;
    filename: string;
    chunkCount: number;
  };
}

export async function deleteDocument(id: string): Promise<void> {
  await requestJson(
    `/api/documents/${encodeURIComponent(id)}`,
    { method: "DELETE" },
    "Failed to delete document",
  );
}

export async function askQuestion(
  question: string,
  history: ChatHistoryMessage[],
  documentId?: string,
): Promise<ChatResponse> {
  const payload = await requestJson(
    "/api/chat",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        question,
        history,
        ...(documentId ? { documentId } : {}),
      }),
    },
    "Failed to generate answer",
  );

  if (!isChatResponse(payload)) {
    throw new ApiError("The chat API returned an unexpected response.", 500);
  }

  return payload;
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) {
    return error.message;
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}
