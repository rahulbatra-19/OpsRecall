"use client";

import type { WorkspaceMode } from "@/lib/types";

interface WorkspaceModeTabsProps {
  workspaceMode: WorkspaceMode;
  onWorkspaceModeChange: (workspaceMode: WorkspaceMode) => void;
}

const WORKSPACE_MODES: {
  value: WorkspaceMode;
  label: string;
  description: string;
}[] = [
  { value: "chat", label: "Chat", description: "Conversational answers" },
  { value: "search", label: "Search", description: "One-shot lookup" },
];

export function WorkspaceModeTabs({
  workspaceMode,
  onWorkspaceModeChange,
}: WorkspaceModeTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Workspace mode"
      className="inline-flex rounded-xl border border-border bg-surface-muted p-1"
    >
      {WORKSPACE_MODES.map((workspaceModeOption) => {
        const isSelected = workspaceMode === workspaceModeOption.value;

        return (
          <button
            key={workspaceModeOption.value}
            type="button"
            role="tab"
            aria-selected={isSelected}
            onClick={() => onWorkspaceModeChange(workspaceModeOption.value)}
            className={`rounded-lg px-3 py-2 text-left sm:px-4 ${
              isSelected
                ? "bg-surface text-foreground shadow-panel"
                : "text-muted hover:text-foreground"
            }`}
          >
            <span className="block text-sm font-medium">
              {workspaceModeOption.label}
            </span>
            <span className="hidden text-xs text-muted sm:block">
              {workspaceModeOption.description}
            </span>
          </button>
        );
      })}
    </div>
  );
}