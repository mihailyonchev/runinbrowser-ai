import { useMemo, useRef } from "react";
import type { RefObject } from "react";
import type { ChatMessage, MLCModelIdLike } from "runinbrowser-ai";
import { AssistantTurn, UserMessage } from "../Message";
import type { AssistantStep } from "../Message";
import { ChatBox } from "../ChatBox/ChatBox";
import { Composer } from "../Composer/Composer";
import { ToolsPopover } from "../ToolsPopover/ToolsPopover";
import { TimerBar } from "../TimerBar/TimerBar";
import { ModelSelect } from "../../../shared/components/ModelSelect";
import { LoadingState } from "../LoadingState";
import { DocumentShelf } from "../DocumentShelf/DocumentShelf";
import type { ModelUpgrade } from "../DocumentShelf/DocumentShelf";
import { DropZone } from "../DropZone/DropZone";
import { getPassages, getQuestion } from "../../documents/prompt";
import type { StoredDocument } from "../../documents/types";
import { LightbulbIcon, PaperclipIcon } from "~assets/icons";
import type { BuiltinTool, Suggestion } from "../../tools/builtinTools";
import chipStyles from "../ToolsPopover/ToolsPopover.module.css";
import styles from "./ChatArea.module.css";

type GroupedModels = ReturnType<
  typeof import("../../../../config/models").buildGroupedModelsFromMLC
>;

export interface ContextUsage {
  used: number;
  limit: number;
}

export interface ChatAreaProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  chatError?: Error | null | undefined;
  input: string;
  onInputChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  onRegenerate: () => void;
  /** Replace the user message with this id and regenerate from there. */
  onEditMessage: (messageId: string, text: string) => void;
  composerRef: RefObject<HTMLTextAreaElement | null>;
  selectedModel: MLCModelIdLike;
  onModelChange: (model: MLCModelIdLike) => void;
  hierarchicalGroups: GroupedModels["groups"];
  modelIdMap: GroupedModels["modelIdMap"];
  cachedModelIds: Set<string>;
  getCachedModels: () => Promise<string[]>;
  loading: boolean;
  loadingProgress?: number | null | undefined;
  loadingText?: string | undefined;
  loadError?: Error | null | undefined;
  currentModelName: string;
  onRetryLoad?: (() => void) | undefined;
  onSuggestionSelect: (text: string) => void;
  suggestions: Suggestion[];
  /** Tool calling: whether the selected model supports it, and what the user switched on. */
  toolsSupported: boolean;
  toolsEnabled: boolean;
  onToolsToggle: (enabled: boolean) => void;
  tools: BuiltinTool[];
  disabledTools: ReadonlySet<string>;
  onToggleTool: (name: string) => void;
  /** Reasoning toggle, for models that can skip their thinking phase. */
  thinkingSupported: boolean;
  thinkingEnabled: boolean;
  onThinkingToggle: (enabled: boolean) => void;
  /** Estimated tokens the conversation occupies in the model's context window. */
  contextUsage: ContextUsage | null;
  /** Files attached to this chat. */
  documents: StoredDocument[];
  readingDocuments: { id: string; name: string }[];
  onAddFiles: (files: File[]) => void;
  onRemoveDocument: (id: string) => void;
  onTrySample: () => void;
  modelUpgrade: ModelUpgrade | null;
  /** Tools are switched on, but not used while files are attached. */
  toolsPaused: boolean;
}

type Turn =
  | { kind: "user"; message: ChatMessage }
  | { kind: "assistant"; id: string; steps: AssistantStep[] };

/**
 * Group raw messages into what a person perceives as turns: one user message, then everything
 * the model did in response (tool calls and their results included).
 */
function buildTurns(messages: ChatMessage[]): Turn[] {
  const turns: Turn[] = [];
  let current: Extract<Turn, { kind: "assistant" }> | null = null;
  for (const message of messages) {
    if (message.role === "system") continue;
    if (message.role === "user") {
      current = null;
      turns.push({ kind: "user", message });
    } else if (message.role === "tool") {
      const lastStep = current?.steps[current.steps.length - 1];
      if (lastStep) lastStep.toolResults = message.toolResults;
    } else {
      if (!current) {
        current = { kind: "assistant", id: message.id, steps: [] };
        turns.push(current);
      }
      current.steps.push({ message });
    }
  }
  return turns;
}

function ContextRing({ usage }: { usage: ContextUsage }) {
  const ratio = Math.min(1, usage.used / usage.limit);
  const radius = 8;
  const circumference = 2 * Math.PI * radius;
  const level = ratio > 0.9 ? "high" : ratio > 0.7 ? "medium" : "low";
  const label = `About ${usage.used.toLocaleString()} of ${usage.limit.toLocaleString()} tokens of context used${
    level === "high" ? ". Start a new chat soon: the model is close to its limit." : ""
  }`;
  return (
    <span className={styles.contextRing} data-level={level} title={label} aria-label={label}>
      <svg width="18" height="18" viewBox="0 0 22 22" aria-hidden="true">
        <circle cx="11" cy="11" r={radius} className={styles.contextTrack} />
        <circle
          cx="11"
          cy="11"
          r={radius}
          className={styles.contextValue}
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - ratio)}
        />
      </svg>
      <span className={styles.contextLabel}>{Math.round(ratio * 100)}%</span>
    </span>
  );
}

export function ChatArea({
  messages,
  isStreaming,
  chatError,
  input,
  onInputChange,
  onSend,
  onStop,
  onRegenerate,
  onEditMessage,
  composerRef,
  selectedModel,
  onModelChange,
  hierarchicalGroups,
  modelIdMap,
  cachedModelIds,
  getCachedModels,
  loading,
  loadingProgress = null,
  loadingText = "",
  loadError,
  currentModelName,
  onRetryLoad,
  onSuggestionSelect,
  suggestions,
  toolsSupported,
  toolsEnabled,
  onToolsToggle,
  tools,
  disabledTools,
  onToggleTool,
  thinkingSupported,
  thinkingEnabled,
  onThinkingToggle,
  contextUsage,
  documents,
  readingDocuments,
  onAddFiles,
  onRemoveDocument,
  onTrySample,
  modelUpgrade,
  toolsPaused,
}: ChatAreaProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const hasDocuments = documents.length > 0;
  const isReading = readingDocuments.length > 0;
  const turns = useMemo(() => buildTurns(messages), [messages]);
  const isEmpty = turns.length === 0;
  const showLoadingState = loading || !!loadError;
  const toolsActive = toolsSupported && toolsEnabled && !toolsPaused;
  const busy = isStreaming || loading;
  const lastTurnIndex = turns.length - 1;

  return (
    <DropZone className={styles.area} onFiles={onAddFiles}>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        hidden
        onChange={(e) => {
          onAddFiles([...(e.target.files ?? [])]);
          e.target.value = ""; // So the same file can be picked again
        }}
      />
      <ChatBox isEmpty={isEmpty || showLoadingState}>
        {showLoadingState ? (
          <div className={styles.centered}>
            <LoadingState
              modelName={currentModelName}
              progress={loadingProgress}
              text={loadingText}
              error={loadError}
              onRetry={onRetryLoad}
            />
          </div>
        ) : isEmpty ? (
          <div className={styles.emptyState}>
            <div className={styles.mark} aria-hidden="true" />
            <h2 className={styles.emptyTitle}>
              {hasDocuments
                ? "What do you want to know?"
                : toolsActive
                  ? "What should we get done?"
                  : "What's on your mind?"}
            </h2>
            <p className={styles.emptySubtitle}>
              <strong>{currentModelName}</strong> runs entirely on this device.
              {hasDocuments
                ? " Your file is not uploaded, and every answer shows the passages the model read."
                : toolsActive
                  ? " It can calculate, convert, keep notes and set timers for you."
                  : " Nothing you type leaves your browser."}
            </p>
            <div className={styles.suggestions}>
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion.prompt}
                  type="button"
                  className={`${styles.suggestion} ${suggestion.featured ? styles.suggestionFeatured : ""}`}
                  onClick={() => onSuggestionSelect(suggestion.prompt)}
                  disabled={isReading}
                >
                  <span className={styles.suggestionIcon} aria-hidden="true">
                    {suggestion.icon}
                  </span>
                  <span className={styles.suggestionText}>
                    <span className={styles.suggestionTitle}>{suggestion.title}</span>
                    <span className={styles.suggestionPrompt}>
                      {suggestion.featured
                        ? "A quick way to get a feel for this model"
                        : suggestion.prompt}
                    </span>
                  </span>
                </button>
              ))}
            </div>
            {!hasDocuments && (
              <p className={styles.documentHint}>
                <button type="button" onClick={() => fileInputRef.current?.click()}>
                  Add a PDF or text file
                </button>{" "}
                to ask about it privately, or{" "}
                <button type="button" onClick={onTrySample} disabled={isReading}>
                  try a sample lease
                </button>
                .
              </p>
            )}
          </div>
        ) : (
          <>
            {turns.map((turn, index) => {
              const isLast = index === lastTurnIndex;
              if (turn.kind === "user") {
                return (
                  <UserMessage
                    key={turn.message.id}
                    message={turn.message}
                    onEdit={
                      busy ? undefined : (text: string) => onEditMessage(turn.message.id, text)
                    }
                  />
                );
              }
              const previous = turns[index - 1];
              const asked = previous?.kind === "user" ? previous.message : undefined;
              return (
                <AssistantTurn
                  key={turn.id}
                  steps={turn.steps}
                  question={asked && getQuestion(asked.content)}
                  passages={asked && getPassages(asked)}
                  isStreaming={isStreaming && isLast}
                  onRegenerate={isLast && !busy ? onRegenerate : undefined}
                />
              );
            })}
            {chatError && !isStreaming && (
              <div className={styles.chatError} role="alert">
                <strong>Generation failed.</strong> {chatError.message}
              </div>
            )}
          </>
        )}
      </ChatBox>

      <div className={styles.dock}>
        <div className={styles.dockInner}>
          <TimerBar />
          <Composer
            value={input}
            onChange={onInputChange}
            onSend={onSend}
            onStop={onStop}
            isStreaming={isStreaming}
            textareaRef={composerRef}
            placeholder={
              loading
                ? "Loading the model…"
                : loadError
                  ? "The model failed to load"
                  : hasDocuments
                    ? documents.length === 1
                      ? "Ask about this file"
                      : "Ask about these files"
                    : toolsActive
                      ? "Ask anything, or give it a task"
                      : "Ask anything"
            }
            disabled={loading || !!loadError}
            sendDisabled={!input.trim() || loading || !!loadError || isReading}
            onPasteFiles={onAddFiles}
            header={
              <DocumentShelf
                documents={documents}
                reading={readingDocuments}
                onRemove={onRemoveDocument}
                upgrade={modelUpgrade}
                toolsPaused={toolsPaused}
                disabled={busy}
              />
            }
            leftActions={
              <>
                <button
                  type="button"
                  className={chipStyles.chip}
                  onClick={() => fileInputRef.current?.click()}
                  aria-label="Attach files"
                  title="Attach a PDF or text file. It stays on this device."
                >
                  <PaperclipIcon />
                </button>
                <ModelSelect
                  hierarchicalGroups={hierarchicalGroups}
                  modelIdMap={modelIdMap}
                  value={selectedModel}
                  onChange={onModelChange}
                  cachedModelIds={cachedModelIds}
                  compact={true}
                  variant="ghost"
                  disabled={busy}
                  getCachedModels={getCachedModels}
                />
                {!toolsPaused && (
                  <ToolsPopover
                    supported={toolsSupported}
                    enabled={toolsEnabled}
                    onEnabledChange={onToolsToggle}
                    tools={tools}
                    disabledTools={disabledTools}
                    onToggleTool={onToggleTool}
                    disabled={isStreaming}
                  />
                )}
                {thinkingSupported && (
                  <button
                    type="button"
                    className={`${chipStyles.chip} ${thinkingEnabled ? chipStyles.chipActive : ""}`}
                    onClick={() => onThinkingToggle(!thinkingEnabled)}
                    disabled={isStreaming}
                    aria-pressed={thinkingEnabled}
                    title={
                      thinkingEnabled
                        ? "Thinking is on: the model reasons before answering"
                        : "Thinking is off: faster, more direct answers"
                    }
                  >
                    <LightbulbIcon />
                    <span className={chipStyles.chipLabel}>Think</span>
                  </button>
                )}
              </>
            }
            rightActions={contextUsage && <ContextRing usage={contextUsage} />}
          />
          <p className={styles.footnote}>
            Runs on your device. Small models make mistakes, so check anything important.
          </p>
        </div>
      </div>
    </DropZone>
  );
}

export default ChatArea;
