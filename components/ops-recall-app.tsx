"use client";

import { useEffect, useState } from "react";
import { endWorkspace, renewWorkspace } from "@/lib/session-client";
import { ChatPanel } from "@/components/chat-panel";
import { ConversationPrintReport } from "@/components/conversation-print-report";
import { DocumentUpload } from "@/components/document-upload";
import { SearchPanel } from "@/components/search-panel";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { WorkspaceModeTabs } from "@/components/workspace-mode-tabs";
import {
  askQuestion,
  deleteDocument,
  getApiErrorMessage,
  getDocuments,
  uploadDocument,
} from "@/lib/api";
import {
  buildAssistantChatMessage,
  buildAssistantErrorMessage,
  buildUserChatMessage,
} from "@/lib/chat-message-builders";
import { mapChatSources, mapDocumentRecord } from "@/lib/document-mappers";
import { formatExportDate } from "@/lib/format";
import {
  buildPendingDocumentFromFile,
  formatUnsupportedFileMessage,
  partitionFilesBySupportedType,
} from "@/lib/document-upload-helpers";
import { SUGGESTED_MEMBER_QUESTIONS } from "@/lib/suggested-questions";
import type {
  ChatHistoryMessage,
  ChatMessage,
  DocumentsStatus,
  KnowledgeDocument,
  SearchResult,
  SearchStatus,
  WorkspaceMode,
} from "@/lib/types";
import { WORKSPACE_MEMBER } from "@/lib/workspace-member";

const WELCOME_MESSAGE_ID = "chat-welcome";

const NO_DOCUMENTS_CHAT_REPLY =
  "I do not have any documents yet. Ask your admin to upload company knowledge before we continue.";

function buildWelcomeMessage(): ChatMessage {
  const memberFirstName = WORKSPACE_MEMBER.name.split(" ")[0];

  return {
    id: WELCOME_MESSAGE_ID,
    role: "assistant",
    createdAt: "2026-12-20T10:05:00.000Z",
    content: `Hi ${memberFirstName} — I'm your OpsRecall assistant. I answer questions using the documents your team has shared with you. Ask about policies, SOPs, API guides, or anything else in your knowledge library.`,
    status: "complete",
  };
}

function buildChatHistory(messages: ChatMessage[]): ChatHistoryMessage[] {
  return messages
    .filter(
      (message) =>
        message.id !== WELCOME_MESSAGE_ID && message.status !== "error",
    )
    .map((message) => ({
      role: message.role,
      content: message.content,
    }));
}

export function OpsRecallApp() {
  const [isEndingWorkspace, setIsEndingWorkspace] = useState(false);
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>("chat");
  const [memberDocuments, setMemberDocuments] = useState<KnowledgeDocument[]>(
    [],
  );
  const [documentsStatus, setDocumentsStatus] =
    useState<DocumentsStatus>("loading");
  const [documentsErrorMessage, setDocumentsErrorMessage] = useState<
    string | null
  >(null);
  const [uploadErrorMessage, setUploadErrorMessage] = useState<string | null>(
    null,
  );
  const [isUploadInProgress, setIsUploadInProgress] = useState(false);
  const [removingDocumentId, setRemovingDocumentId] = useState<string | null>(
    null,
  );
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    buildWelcomeMessage(),
  ]);
  const [composerMessage, setComposerMessage] = useState("");
  const [isChatRequestInFlight, setIsChatRequestInFlight] = useState(false);
  const [isAssistantTyping, setIsAssistantTyping] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchStatus, setSearchStatus] = useState<SearchStatus>("idle");
  const [searchResult, setSearchResult] = useState<SearchResult | null>(null);
  const [searchErrorMessage, setSearchErrorMessage] = useState<string | null>(
    null,
  );
  const [selectedSearchDocumentId, setSelectedSearchDocumentId] = useState("");
  const [exportedAt, setExportedAt] = useState("2026-12-20T10:05:00.000Z");

  const readyMemberDocuments = memberDocuments.filter(
    (document) => document.status === "ready",
  );
  const memberHasReadyDocuments = readyMemberDocuments.length > 0;
  const conversationIsEmpty = !chatMessages.some(
    (message) => message.role === "user",
  );

  async function refreshDocuments(showLoading = true) {
    if (showLoading) {
      setDocumentsStatus("loading");
    }
    setDocumentsErrorMessage(null);

    try {
      const records = await getDocuments();
      const mappedDocuments = records
        .map(mapDocumentRecord)
        .filter((document): document is KnowledgeDocument => document !== null);

      setMemberDocuments(mappedDocuments);
      setDocumentsStatus("ready");
    } catch (error) {
      setDocumentsStatus("error");
      setDocumentsErrorMessage(
        getApiErrorMessage(error, "Failed to load documents"),
      );
    }
  }

  useEffect(() => {
    void refreshDocuments();
    const heartbeat = window.setInterval(() => {
      void renewWorkspace().catch(() => {
        // Transient failures can recover on the next request/heartbeat.
      });
    }, 60_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") void renewWorkspace().catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(heartbeat);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  async function handleEndWorkspace() {
    if (isEndingWorkspace) return;
    if (!window.confirm("End this workspace and delete all documents and embeddings in this session?")) return;
    setIsEndingWorkspace(true);
    try {
      await endWorkspace();
    } catch (error) {
      setUploadErrorMessage(getApiErrorMessage(error, "Could not end your workspace"));
      setIsEndingWorkspace(false);
    }
  }

  async function handleFilesSelected(fileList: FileList | File[]) {
    const selectedFiles = Array.from(fileList);

    if (selectedFiles.length === 0 || isUploadInProgress || isEndingWorkspace) {
      return;
    }

    setUploadErrorMessage(null);

    const { supportedFiles, unsupportedFiles } =
      partitionFilesBySupportedType(selectedFiles);

    if (unsupportedFiles.length > 0) {
      setUploadErrorMessage(formatUnsupportedFileMessage(unsupportedFiles));
    }

    if (supportedFiles.length === 0) {
      return;
    }

    setIsUploadInProgress(true);

    const pendingDocuments = supportedFiles.map(buildPendingDocumentFromFile);
    setMemberDocuments((existingDocuments) => [
      ...pendingDocuments,
      ...existingDocuments,
    ]);

    const uploadErrors: string[] = [];

    for (const [index, file] of supportedFiles.entries()) {
      const pendingDocument = pendingDocuments[index];

      try {
        await uploadDocument(file);
      } catch (error) {
        const message = getApiErrorMessage(error, `Could not upload ${file.name}`);
        uploadErrors.push(`${file.name}: ${message}`);
        setMemberDocuments((existingDocuments) =>
          existingDocuments.map((document) =>
            document.id === pendingDocument.id
              ? { ...document, status: "error", errorMessage: message }
              : document,
          ),
        );
      }
    }

    try {
      const records = await getDocuments();
      const mappedDocuments = records
        .map(mapDocumentRecord)
        .filter((document): document is KnowledgeDocument => document !== null);
      const failedDocuments: KnowledgeDocument[] = [];

      pendingDocuments.forEach((pendingDocument, index) => {
        const file = supportedFiles[index];
        const matchingError = uploadErrors.find((error) =>
          error.startsWith(`${file.name}:`),
        );

        if (matchingError) {
          failedDocuments.push({
            ...pendingDocument,
            status: "error",
            errorMessage: matchingError,
          });
        }
      });

      setMemberDocuments([...failedDocuments, ...mappedDocuments]);
      setDocumentsStatus("ready");
    } catch (error) {
      setUploadErrorMessage(
        getApiErrorMessage(error, "Uploaded, but the document list could not be refreshed."),
      );
    }

    if (uploadErrors.length > 0) {
      setUploadErrorMessage(uploadErrors.join(" "));
    }

    setIsUploadInProgress(false);
  }

  async function handleRemoveDocument(documentId: string) {
    const documentToRemove = memberDocuments.find(
      (document) => document.id === documentId,
    );

    if (!documentToRemove || removingDocumentId || isEndingWorkspace) {
      return;
    }

    if (documentToRemove.status !== "ready") {
      setMemberDocuments((existingDocuments) =>
        existingDocuments.filter((document) => document.id !== documentId),
      );
      return;
    }

    setRemovingDocumentId(documentId);
    setUploadErrorMessage(null);

    try {
      await deleteDocument(documentId);
      await refreshDocuments(false);
      if (selectedSearchDocumentId === documentId) {
        setSelectedSearchDocumentId("");
      }
    } catch (error) {
      setUploadErrorMessage(
        getApiErrorMessage(error, `Could not remove ${documentToRemove.name}`),
      );
    } finally {
      setRemovingDocumentId(null);
    }
  }

  async function handleSendChatMessage(messageOverride?: string) {
    const question = (messageOverride ?? composerMessage).trim();

    if (!question || isChatRequestInFlight || isEndingWorkspace) {
      return;
    }

    if (!memberHasReadyDocuments) {
      setChatMessages((existingMessages) => [
        ...existingMessages,
        buildUserChatMessage(question),
        buildAssistantErrorMessage(NO_DOCUMENTS_CHAT_REPLY),
      ]);
      setComposerMessage("");
      return;
    }

    const history = buildChatHistory(chatMessages);

    setChatMessages((existingMessages) => [
      ...existingMessages,
      buildUserChatMessage(question),
    ]);
    setComposerMessage("");
    setIsChatRequestInFlight(true);
    setIsAssistantTyping(true);

    try {
      const response = await askQuestion(question, history);
      setChatMessages((existingMessages) => [
        ...existingMessages,
        buildAssistantChatMessage(
          response.answer,
          mapChatSources(response.sources),
        ),
      ]);
    } catch (error) {
      setChatMessages((existingMessages) => [
        ...existingMessages,
        buildAssistantErrorMessage(
          getApiErrorMessage(error, "Failed to generate answer"),
        ),
      ]);
    } finally {
      setIsAssistantTyping(false);
      setIsChatRequestInFlight(false);
    }
  }

  async function handleDirectSearch() {
    const trimmedSearchQuery = searchQuery.trim();

    if (!trimmedSearchQuery || searchStatus === "loading" || isEndingWorkspace) {
      return;
    }

    if (!memberHasReadyDocuments) {
      setSearchStatus("error");
      setSearchResult(null);
      setSearchErrorMessage("Upload at least one document before searching.");
      return;
    }

    setSearchStatus("loading");
    setSearchResult(null);
    setSearchErrorMessage(null);

    try {
      const response = await askQuestion(
        trimmedSearchQuery,
        [],
        selectedSearchDocumentId || undefined,
      );
      const sources = mapChatSources(response.sources);

      if (!response.answerFound && sources.length === 0) {
        setSearchStatus("empty");
        return;
      }

      setSearchResult({
        query: trimmedSearchQuery,
        answer: response.answer,
        answerFound: response.answerFound,
        sources,
      });
      setSearchStatus("success");
    } catch (error) {
      setSearchStatus("error");
      setSearchErrorMessage(
        getApiErrorMessage(error, "Something went wrong while searching. Try again."),
      );
    }
  }

  function handleSuggestedQuestionSelect(suggestedQuestion: string) {
    setComposerMessage(suggestedQuestion);
    void handleSendChatMessage(suggestedQuestion);
  }

  function handleNewChat() {
    if (isChatRequestInFlight) {
      return;
    }

    setChatMessages([buildWelcomeMessage()]);
    setComposerMessage("");
  }

  function handleExportConversation() {
    if (conversationIsEmpty || isChatRequestInFlight) {
      return;
    }

    const now = new Date().toISOString();
    setExportedAt(now);

    const exportDateNode = document.querySelector(".conversation-print-date");
    if (exportDateNode) {
      exportDateNode.textContent = `Exported ${formatExportDate(now)}`;
    }

    window.print();
  }

  return (
    <>
      <div className="workspace-screen relative flex h-dvh flex-col overflow-hidden">
        <SiteHeader subtitle="Member workspace" />

        <div className="mx-auto flex min-h-0 w-full max-w-7xl flex-1 flex-col gap-4 overflow-hidden px-4 py-4 sm:px-6 lg:flex-row lg:gap-5 lg:py-5">
          <aside className="flex max-h-[32%] shrink-0 flex-col gap-4 overflow-y-auto overscroll-contain lg:max-h-none lg:h-full lg:w-96 lg:overflow-y-auto">
            {/* <MemberCard documentCount={readyMemberDocuments.length} /> */}
            <div className="rounded-2xl border border-border bg-surface p-4 shadow-panel lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:p-5">
              <div className="mb-4 flex items-center justify-between gap-2 border-b border-border pb-3">
                <div>
                  <p className="text-xs font-medium text-foreground">Temporary workspace</p>
                  <p className="mt-1 text-xs text-muted">Refreshing starts a new workspace. Closed workspaces expire after 15 minutes.</p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleEndWorkspace()}
                  disabled={isEndingWorkspace || isUploadInProgress || isChatRequestInFlight || searchStatus === "loading" || Boolean(removingDocumentId) || documentsStatus === "loading"}
                  className="shrink-0 rounded-lg border border-border px-2 py-1.5 text-xs font-medium text-danger-text disabled:opacity-50"
                >
                  {isEndingWorkspace ? "Ending…" : "End workspace"}
                </button>
              </div>
              <DocumentUpload
                documents={memberDocuments}
                documentsStatus={documentsStatus}
                documentsErrorMessage={documentsErrorMessage}
                isUploading={isUploadInProgress}
                errorMessage={uploadErrorMessage}
                removingDocumentId={removingDocumentId}
                onFilesSelected={handleFilesSelected}
                onRemoveDocument={handleRemoveDocument}
                onDismissError={() => setUploadErrorMessage(null)}
                onRetryLoad={() => {
                  void refreshDocuments();
                }}
              />
            </div>
          </aside>

          <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-panel">
            <div className="flex shrink-0 flex-col gap-2 border-b border-border px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-5 sm:py-4">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent sm:text-xs">
                  Knowledge workspace
                </p>
                <h1 className="mt-0.5 truncate text-lg font-semibold tracking-tight text-foreground sm:mt-1 sm:text-xl">
                  Chat and search your company docs
                </h1>
              </div>
              <WorkspaceModeTabs
                workspaceMode={workspaceMode}
                onWorkspaceModeChange={setWorkspaceMode}
              />
            </div>

            {workspaceMode === "chat" ? (
              <ChatPanel
                chatMessages={chatMessages}
                composerMessage={composerMessage}
                isSendingMessage={isChatRequestInFlight}
                isAssistantTyping={isAssistantTyping}
                memberHasDocuments={memberHasReadyDocuments}
                documentsAreLoading={documentsStatus === "loading"}
                suggestedQuestions={SUGGESTED_MEMBER_QUESTIONS}
                onComposerMessageChange={setComposerMessage}
                onSendMessage={() => handleSendChatMessage()}
                onSuggestedQuestionSelect={handleSuggestedQuestionSelect}
                onNewChat={handleNewChat}
                canExportConversation={!conversationIsEmpty}
                onExportConversation={handleExportConversation}
              />
            ) : (
              <SearchPanel
                searchQuery={searchQuery}
                searchStatus={searchStatus}
                searchResult={searchResult}
                searchErrorMessage={searchErrorMessage}
                documents={memberDocuments}
                selectedDocumentId={selectedSearchDocumentId}
                onSearchQueryChange={setSearchQuery}
                onSelectedDocumentIdChange={setSelectedSearchDocumentId}
                onSearch={handleDirectSearch}
              />
            )}
          </main>
        </div>

        <SiteFooter compact tagline="OpsRecall member workspace" />
      </div>
      <ConversationPrintReport
        messages={chatMessages}
        exportedAt={exportedAt}
      />
    </>
  );
}
