"use client";

import type { WorkspaceMode } from "@/lib/types";

interface WorkspaceModeTabsProps {
  mode: WorkspaceMode;
  onChange: (mode: WorkspaceMode) => void;
}

const MODES: { value: WorkspaceMode; label: string; hint: string }[] = [
  { value: "chat", label: "Chat", hint: "Conversational answers" },
  { value: "search", label: "Search", hint: "One-shot lookup" },
];

export function WorkspaceModeTabs({ mode, onChange }: WorkspaceModeTabsProps) {
  return (
    <div
      role="tablist"
      aria-label="Workspace mode"
      className="inline-flex rounded-xl border border-border bg-surface-muted p-1"
    >
      {MODES.map((item) => {
        const selected = mode === item.value;

        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(item.value)}
            className={`rounded-lg px-3 py-2 text-left sm:px-4 ${
              selected
                ? "bg-surface text-foreground shadow-panel"
                : "text-muted hover:text-foreground"
            }`}
          >
            <span className="block text-sm font-medium">{item.label}</span>
            <span className="hidden text-xs text-muted sm:block">{item.hint}</span>
          </button>
        );
      })}
    </div>
  );
}