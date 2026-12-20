"use client";

import { useState } from "react";
import { ChatPanel } from "@/components/chat-panel";
import { DocumentUpload } from "@/components/document-upload";
import { MemberCard } from "@/components/member-card";
import { PageBackdrop } from "@/components/page-backdrop";
import { SearchPanel } from "@/components/search-panel";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { WorkspaceModeTabs } from "@/components/workspace-mode-tabs";
import { getDocumentKind } from "@/lib/format";
import { CHAT_SUGGESTIONS, INITIAL_CHAT_MESSAGES } from "@/lib/mock-chat";
import {
  getMockSearchResult,
  MOCK_DOCUMENTS,
  queryHasMockMatches,
} from "@/lib/mock-data";
import type {
  ChatMessage,
  KnowledgeDocument,
  SearchResult,
  SearchStatus,
  WorkspaceMode,
} from "@/lib/types";

const SEARCH_DELAY_MS = 700;
const CHAT_DELAY_MS = 900;
const UPLOAD_DELAY_MS = 500;

export function OpsRecallApp() {
  const [mode, setMode] = useState<WorkspaceMode>("chat");
  const [documents, setDocuments] = useState<KnowledgeDocument[]>(MOCK_DOCUMENTS);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>(INITIAL_CHAT_MESSAGES);
  const [chatDraft, setChatDraft] = useState("");
  const [isChatSending, setIsChatSending] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [query, setQuery] = useState("");
  const [searchStatus, setSearchStatus] = useState<SearchStatus>("idle");
  const [searchResult, setSearchResult] = useState<SearchResult | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);

  const readyDocuments = documents.filter((document) => document.status === "ready");

  async function handleFilesSelected(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    if (files.length === 0 || isUploading) {
      return;
    }

    setUploadError(null);

    const invalidFiles = files.filter((file) => !getDocumentKind(file.name));
    const validFiles = files.filter((file) => getDocumentKind(file.name));

    if (invalidFiles.length > 0) {
      setUploadError(
        `Unsupported file type: ${invalidFiles.map((file) => file.name).join(", ")}. Use PDF, TXT, or Markdown.`,
      );
    }

    if (validFiles.length === 0) {
      return;
    }

    setIsUploading(true);

    const pendingDocuments: KnowledgeDocument[] = validFiles.map((file) => {
      const kind = getDocumentKind(file.name);

      return {
        id: `${file.name}-${file.size}-${file.lastModified}-${crypto.randomUUID()}`,
        name: file.name,
        kind: kind ?? "txt",
        sizeBytes: file.size,
        uploadedAt: new Date().toISOString(),
        status: "uploading",
      };
    });

    setDocuments((current) => [...pendingDocuments, ...current]);

    await wait(UPLOAD_DELAY_MS);

    setDocuments((current) =>
      current.map((document) =>
        pendingDocuments.some((pending) => pending.id === document.id)
          ? { ...document, status: "ready" }
          : document,
      ),
    );
    setIsUploading(false);
  }

  function handleRemoveDocument(id: string) {
    setDocuments((current) => current.filter((document) => document.id !== id));
  }

  async function handleSendChat(contentOverride?: string) {
    const trimmed = (contentOverride ?? chatDraft).trim();
    if (!trimmed || isChatSending) {
      return;
    }

    if (readyDocuments.length === 0) {
      setMessages((current) => [
        ...current,
        {
          id: `msg-user-${crypto.randomUUID()}`,
          role: "user",
          content: trimmed,
          createdAt: new Date().toISOString(),
        },
        {
          id: `msg-error-${crypto.randomUUID()}`,
          role: "assistant",
          content:
            "I do not have any documents yet. Ask your admin to upload company knowledge before we continue.",
          createdAt: new Date().toISOString(),
          status: "error",
        },
      ]);
      setChatDraft("");
      return;
    }

    const userMessage: ChatMessage = {
      id: `msg-user-${crypto.randomUUID()}`,
      role: "user",
      content: trimmed,
      createdAt: new Date().toISOString(),
    };

    setMessages((current) => [...current, userMessage]);
    setChatDraft("");
    setIsChatSending(true);
    setIsTyping(true);

    await wait(CHAT_DELAY_MS);

    if (!queryHasMockMatches(trimmed)) {
      setMessages((current) => [
        ...current,
        {
          id: `msg-assistant-${crypto.randomUUID()}`,
          role: "assistant",
          content:
            "I could not find a strong match in the uploaded documents. Try rephrasing your question or ask your admin to add the relevant policy or guide.",
          createdAt: new Date().toISOString(),
          status: "complete",
        },
      ]);
      setIsTyping(false);
      setIsChatSending(false);
      return;
    }

    const result = getMockSearchResult(trimmed);
    setMessages((current) => [
      ...current,
      {
        id: `msg-assistant-${crypto.randomUUID()}`,
        role: "assistant",
        content: result.answer,
        createdAt: new Date().toISOString(),
        sources: result.sources,
        status: "complete",
      },
    ]);
    setIsTyping(false);
    setIsChatSending(false);
  }

  async function handleSearch() {
    const trimmedQuery = query.trim();
    if (!trimmedQuery) {
      return;
    }

    if (readyDocuments.length === 0) {
      setSearchStatus("error");
      setSearchResult(null);
      setSearchError("Upload at least one document before searching.");
      return;
    }

    setSearchStatus("loading");
    setSearchResult(null);
    setSearchError(null);

    await wait(SEARCH_DELAY_MS);

    if (!queryHasMockMatches(trimmedQuery)) {
      setSearchStatus("empty");
      return;
    }

    setSearchResult(getMockSearchResult(trimmedQuery));
    setSearchStatus("success");
  }

  return (
    <div className="relative flex min-h-full flex-col">
      <PageBackdrop />
      <SiteHeader subtitle="Member workspace" />

      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:gap-5 lg:py-5">
        <aside className="flex flex-col gap-4 lg:w-96 lg:shrink-0">
          <MemberCard documentCount={readyDocuments.length} />
          <div className="rounded-2xl border border-border/80 bg-surface/90 p-4 shadow-panel backdrop-blur lg:p-5">
            <DocumentUpload
              documents={documents}
              isUploading={isUploading}
              errorMessage={uploadError}
              onFilesSelected={handleFilesSelected}
              onRemoveDocument={handleRemoveDocument}
              onDismissError={() => setUploadError(null)}
            />
          </div>
        </aside>

        <main className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border/80 bg-surface/90 shadow-panel backdrop-blur">
          <div className="flex flex-col gap-3 border-b border-border/80 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-accent">
                Knowledge workspace
              </p>
              <h1 className="mt-1 text-xl font-semibold tracking-tight text-foreground">
                Chat and search your company docs
              </h1>
            </div>
            <WorkspaceModeTabs mode={mode} onChange={setMode} />
          </div>

          {mode === "chat" ? (
            <ChatPanel
              messages={messages}
              draft={chatDraft}
              isSending={isChatSending}
              isTyping={isTyping}
              hasDocuments={readyDocuments.length > 0}
              suggestions={CHAT_SUGGESTIONS}
              onDraftChange={setChatDraft}
              onSend={() => handleSendChat()}
              onSuggestionSelect={(value) => {
                setChatDraft(value);
                void handleSendChat(value);
              }}
            />
          ) : (
            <SearchPanel
              query={query}
              searchStatus={searchStatus}
              searchResult={searchResult}
              searchError={searchError}
              onQueryChange={setQuery}
              onSearch={handleSearch}
            />
          )}
        </main>
      </div>

      <SiteFooter tagline="OpsRecall member workspace" />
    </div>
  );
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}