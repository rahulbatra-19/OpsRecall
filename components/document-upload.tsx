"use client";

import { useId, useRef, useState, type DragEvent } from "react";
import {
  formatFileSize,
  formatUploadedAt,
  getDocumentKindLabel,
} from "@/lib/format";
import { ACCEPTED_FILE_EXTENSIONS } from "@/lib/document-upload-helpers";
import type { DocumentsStatus, KnowledgeDocument } from "@/lib/types";

interface DocumentUploadProps {
  documents: KnowledgeDocument[];
  documentsStatus: DocumentsStatus;
  documentsErrorMessage: string | null;
  isUploading: boolean;
  errorMessage: string | null;
  removingDocumentId: string | null;
  onFilesSelected: (files: FileList | File[]) => void;
  onRemoveDocument: (id: string) => void;
  onDismissError: () => void;
  onRetryLoad: () => void;
}

export function DocumentUpload({
  documents,
  documentsStatus,
  documentsErrorMessage,
  isUploading,
  errorMessage,
  removingDocumentId,
  onFilesSelected,
  onRemoveDocument,
  onDismissError,
  onRetryLoad,
}: DocumentUploadProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const readyDocumentCount = documents.filter(
    (document) => document.status === "ready",
  ).length;

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(true);
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);

    if (event.dataTransfer.files.length > 0) {
      onFilesSelected(event.dataTransfer.files);
    }
  }

  return (
    <section className="flex h-full flex-col gap-5">
      <div>
        <h2 className="text-sm font-semibold tracking-tight text-foreground">
          Your documents
        </h2>
        <p className="mt-1 text-sm leading-6 text-muted">
          Upload PDF, TXT, or Markdown files to chat with in this workspace.
        </p>
      </div>

      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`rounded-2xl border border-dashed px-4 py-6 text-center ${
          isDragging
            ? "border-accent bg-accent-soft"
            : "border-border-strong bg-surface-muted"
        }`}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={ACCEPTED_FILE_EXTENSIONS.join(",")}
          multiple
          className="sr-only"
          onChange={(event) => {
            if (event.target.files && event.target.files.length > 0) {
              onFilesSelected(event.target.files);
              event.target.value = "";
            }
          }}
        />
        <p className="text-sm font-medium text-foreground">
          Drop files here, or choose from your computer
        </p>
        <p className="mt-1 text-xs text-muted">PDF, TXT, and Markdown</p>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={isUploading}
          className="mt-4 inline-flex items-center justify-center rounded-lg border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground hover:bg-surface-hover disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isUploading ? "Uploading…" : "Choose files"}
        </button>
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-lg border border-danger-border bg-danger-bg px-3 py-2 text-sm text-danger-text "
        >
          <p className="min-w-0  flex-1  wrap-break-word">{errorMessage}</p>
          <button
            type="button"
            onClick={onDismissError}
            className="shrink-0 text-xs font-medium text-danger-text hover:opacity-80"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      <div className="min-h-0 flex-1">
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
            Uploaded files
          </h3>
          <span className="text-xs text-muted-soft">
            {readyDocumentCount} {readyDocumentCount === 1 ? "file" : "files"}
          </span>
        </div>

        {documentsStatus === "loading" ? (
          <div className="rounded-xl border border-border bg-surface-muted px-3 py-6 text-center">
            <p className="text-sm font-medium text-foreground">
              Loading documents…
            </p>
            <p className="mt-1 text-xs text-muted">
              Fetching the current knowledge library.
            </p>
          </div>
        ) : documentsStatus === "error" ? (
          <div
            role="alert"
            className="rounded-xl border border-danger-border bg-danger-bg px-3 py-6 text-center"
          >
            <p className="text-sm font-medium text-danger-text">
              Could not load documents
            </p>
            <p className="mt-1 text-xs text-danger-text">
              {documentsErrorMessage ?? "Try again in a moment."}
            </p>
            <button
              type="button"
              onClick={onRetryLoad}
              className="mt-3 rounded-lg border border-danger-border bg-surface px-3 py-1.5 text-xs font-medium text-danger-text hover:opacity-80"
            >
              Retry
            </button>
          </div>
        ) : documents.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface-muted px-3 py-6 text-center">
            <p className="text-sm font-medium text-foreground">
              No documents yet
            </p>
            <p className="mt-1 text-xs text-muted">
              Uploaded files will appear here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface-muted">
            {documents.map((document) => (
              <li key={document.id} className="px-3 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-accent-soft px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-accent">
                        {getDocumentKindLabel(document.kind)}
                      </span>
                      <p className="truncate text-sm font-medium text-foreground">
                        {document.name}
                      </p>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {document.sizeBytes !== undefined
                        ? `${formatFileSize(document.sizeBytes)} · `
                        : null}
                      <span className="whitespace-nowrap">
                        {formatUploadedAt(document.uploadedAt)}
                      </span>
                    </p>
                    {document.status === "error" && document.errorMessage ? (
                      <p className="mt-1 text-xs text-danger-text">
                        {document.errorMessage}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
                        document.status === "ready"
                          ? "bg-surface text-muted"
                          : document.status === "uploading"
                            ? "bg-surface text-muted-soft"
                            : "bg-danger-bg text-danger-text"
                      }`}
                    >
                      {document.status === "ready"
                        ? "Ready"
                        : document.status === "uploading"
                          ? "Uploading"
                          : "Failed"}
                    </span>
                    {document.status !== "uploading" ? (
                      <button
                        type="button"
                        onClick={() => onRemoveDocument(document.id)}
                        disabled={removingDocumentId === document.id}
                        className="text-xs font-medium text-muted-soft hover:text-foreground disabled:cursor-not-allowed disabled:opacity-60"
                        aria-label={`Remove ${document.name}`}
                      >
                        {removingDocumentId === document.id
                          ? "Removing…"
                          : "Remove"}
                      </button>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
