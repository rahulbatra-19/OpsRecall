"use client";

import { useState } from "react";
import { ChatPanel } from "@/components/chat-panel";
import { DocumentUpload } from "@/components/document-upload";
import { MemberCard } from "@/components/member-card";
import { SearchPanel } from "@/components/search-panel";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { WorkspaceModeTabs } from "@/components/workspace-mode-tabs";
import {
  buildAssistantChatMessage,
  buildAssistantErrorMessage,
  buildUserChatMessage,
} from "@/lib/chat-message-builders";
import {
  buildPendingDocumentFromFile,
  formatUnsupportedFileMessage,
  markPendingDocumentsAsReady,
  partitionFilesBySupportedType,
} from "@/lib/document-upload-helpers";
import {
  SUGGESTED_MEMBER_QUESTIONS,
  STARTER_CHAT_MESSAGES,
} from "@/lib/mock-chat";
import {
  canAnswerQuestionFromDocuments,
  lookupMockAnswerForQuestion,
  MOCK_DOCUMENTS,
} from "@/lib/mock-data";
import { pauseMilliseconds } from "@/lib/pause";
import type {
  ChatMessage,
  KnowledgeDocument,
  SearchResult,
  SearchStatus,
  WorkspaceMode,
} from "@/lib/types";

const MOCK_UPLOAD_DELAY_MS = 500;
const MOCK_CHAT_RESPONSE_DELAY_MS = 900;
const MOCK_SEARCH_RESPONSE_DELAY_MS = 700;

const NO_DOCUMENTS_CHAT_REPLY =
  "I do not have any documents yet. Ask your admin to upload company knowledge before we continue.";

const NO_MATCHING_DOCUMENTS_REPLY =
  "I could not find a strong match in the uploaded documents. Try rephrasing your question or ask your admin to add the relevant policy or guide.";

export function OpsRecallApp() {
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>("chat");
  const [memberDocuments, setMemberDocuments] =
    useState<KnowledgeDocument[]>(MOCK_DOCUMENTS);
  const [uploadErrorMessage, setUploadErrorMessage] = useState<string | null>(
    null,
  );
  const [isUploadInProgress, setIsUploadInProgress] = useState(false);
  const [chatMessages, setChatMessages] =
    useState<ChatMessage[]>(STARTER_CHAT_MESSAGES);
  const [composerMessage, setComposerMessage] = useState("");
  const [isChatRequestInFlight, setIsChatRequestInFlight] = useState(false);
  const [isAssistantTyping, setIsAssistantTyping] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchStatus, setSearchStatus] = useState<SearchStatus>("idle");
  const [searchResult, setSearchResult] = useState<SearchResult | null>(null);
  const [searchErrorMessage, setSearchErrorMessage] = useState<string | null>(
    null,
  );

  const readyMemberDocuments = memberDocuments.filter(
    (document) => document.status === "ready",
  );
  const memberHasReadyDocuments = readyMemberDocuments.length > 0;

  async function handleFilesSelected(fileList: FileList | File[]) {
    const selectedFiles = Array.from(fileList);

    if (selectedFiles.length === 0 || isUploadInProgress) {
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
    const pendingDocumentIds = pendingDocuments.map((document) => document.id);

    setMemberDocuments((existingDocuments) => [
      ...pendingDocuments,
      ...existingDocuments,
    ]);

    await pauseMilliseconds(MOCK_UPLOAD_DELAY_MS);

    setMemberDocuments((existingDocuments) =>
      markPendingDocumentsAsReady(existingDocuments, pendingDocumentIds),
    );
    setIsUploadInProgress(false);
  }

  function handleRemoveDocument(documentId: string) {
    setMemberDocuments((existingDocuments) =>
      existingDocuments.filter((document) => document.id !== documentId),
    );
  }

  async function handleSendChatMessage(messageOverride?: string) {
    const question = (messageOverride ?? composerMessage).trim();

    if (!question || isChatRequestInFlight) {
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

    setChatMessages((existingMessages) => [
      ...existingMessages,
      buildUserChatMessage(question),
    ]);
    setComposerMessage("");
    setIsChatRequestInFlight(true);
    setIsAssistantTyping(true);

    await pauseMilliseconds(MOCK_CHAT_RESPONSE_DELAY_MS);

    if (!canAnswerQuestionFromDocuments(question)) {
      setChatMessages((existingMessages) => [
        ...existingMessages,
        buildAssistantChatMessage(NO_MATCHING_DOCUMENTS_REPLY),
      ]);
      setIsAssistantTyping(false);
      setIsChatRequestInFlight(false);
      return;
    }

    const groundedAnswer = lookupMockAnswerForQuestion(question);

    setChatMessages((existingMessages) => [
      ...existingMessages,
      buildAssistantChatMessage(
        groundedAnswer.answer,
        groundedAnswer.sources,
      ),
    ]);
    setIsAssistantTyping(false);
    setIsChatRequestInFlight(false);
  }

  async function handleDirectSearch() {
    const trimmedSearchQuery = searchQuery.trim();

    if (!trimmedSearchQuery) {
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

    await pauseMilliseconds(MOCK_SEARCH_RESPONSE_DELAY_MS);

    if (!canAnswerQuestionFromDocuments(trimmedSearchQuery)) {
      setSearchStatus("empty");
      return;
    }

    setSearchResult(lookupMockAnswerForQuestion(trimmedSearchQuery));
    setSearchStatus("success");
  }

  function handleSuggestedQuestionSelect(suggestedQuestion: string) {
    setComposerMessage(suggestedQuestion);
    void handleSendChatMessage(suggestedQuestion);
  }

  return (
    <div className="relative flex min-h-full flex-col">
      <SiteHeader subtitle="Member workspace" />

      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:gap-5 lg:py-5">
        <aside className="flex flex-col gap-4 lg:w-96 lg:shrink-0">
          <MemberCard documentCount={readyMemberDocuments.length} />
          <div className="rounded-2xl border border-border/80 bg-surface/90 p-4 shadow-panel backdrop-blur lg:p-5">
            <DocumentUpload
              documents={memberDocuments}
              isUploading={isUploadInProgress}
              errorMessage={uploadErrorMessage}
              onFilesSelected={handleFilesSelected}
              onRemoveDocument={handleRemoveDocument}
              onDismissError={() => setUploadErrorMessage(null)}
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
              suggestedQuestions={SUGGESTED_MEMBER_QUESTIONS}
              onComposerMessageChange={setComposerMessage}
              onSendMessage={() => handleSendChatMessage()}
              onSuggestedQuestionSelect={handleSuggestedQuestionSelect}
            />
          ) : (
            <SearchPanel
              searchQuery={searchQuery}
              searchStatus={searchStatus}
              searchResult={searchResult}
              searchErrorMessage={searchErrorMessage}
              onSearchQueryChange={setSearchQuery}
              onSearch={handleDirectSearch}
            />
          )}
        </main>
      </div>

      <SiteFooter tagline="OpsRecall member workspace" />
    </div>
  );
}