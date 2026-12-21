import type { DocumentKind } from "./types";

export function formatFileSize(bytes?: number): string {
  if (bytes === undefined) {
    return "Size unavailable";
  }

  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function formatUploadedAt(isoDate: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(isoDate));
}

export function formatRelevanceScore(score: number): string {
  return `${Math.round(score * 100)}%`;
}

export function getDocumentKind(filename: string): DocumentKind | null {
  const lower = filename.toLowerCase();

  if (lower.endsWith(".pdf")) {
    return "pdf";
  }

  if (lower.endsWith(".txt")) {
    return "txt";
  }

  if (lower.endsWith(".md")) {
    return "md";
  }

  return null;
}

export function formatExportDate(isoDate: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(isoDate));
}

export function formatMessageTime(isoDate: string): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(isoDate));
}

export function formatOnboardedDate(isoDate: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(isoDate));
}

export function getDocumentKindLabel(kind: DocumentKind): string {
  switch (kind) {
    case "pdf":
      return "PDF";
    case "txt":
      return "TXT";
    case "md":
      return "MD";
  }
}
