import type { ReactNode } from "react";
import type { ChatMessage, MLCModelIdLike } from "runinbrowser-ai";
import { Message } from "../Message";
import { ChatBox } from "../ChatBox/ChatBox";
import { Input } from "../Input/Input";
import { InputContainer } from "../InputContainer/InputContainer";
import { SuggestedActions } from "../SuggestedActions/SuggestedActions";
import { ModelSelect } from "../../../shared/components/ModelSelect";
import { LoadingState } from "../LoadingState";
import { LightbulbIcon, WrenchIcon } from "~assets/icons";
import styles from "./ChatArea.module.css";

export interface ChatAreaProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  chatError?: Error | null | undefined;
  input: string;
  onInputChange: (value: string) => void;
  onSend: () => Promise<void>;
  onStop: () => void;
  onRegenerate: () => void;
  selectedModel: MLCModelIdLike;
  onModelChange: (model: MLCModelIdLike) => void;
  hierarchicalGroups: ReturnType<
    typeof import("../../../../config/models").buildGroupedModelsFromMLC
  >["groups"];
  modelIdMap: ReturnType<
    typeof import("../../../../config/models").buildGroupedModelsFromMLC
  >["modelIdMap"];
  cachedModelIds: Set<string>;
  loadingCachedModels: boolean;
  getCachedModels: () => Promise<string[]>;
  isWebGPUSupported: boolean;
  onWebGPUModalOpen: () => void;
  loading: boolean;
  loadingProgress?: number | null | undefined;
  loadingText?: string | undefined;
  loadError?: Error | null | undefined;
  currentModelName?: string | undefined;
  onRetryLoad?: (() => void) | undefined;
  onSuggestedActionSelect?: ((text: string) => Promise<void>) | undefined;
  suggestions?: string[] | undefined;
  /** Tool calling: whether the selected model supports it, and whether the user turned it on. */
  toolsSupported: boolean;
  toolsEnabled: boolean;
  onToolsToggle: (enabled: boolean) => void;
  /** Reasoning toggle, for models that can skip their thinking phase. */
  thinkingSupported: boolean;
  thinkingEnabled: boolean;
  onThinkingToggle: (enabled: boolean) => void;
}

function ToggleChip({
  active,
  disabled = false,
  onClick,
  title,
  icon,
  label,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  title: string;
  icon: ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      className={`${styles.chip} ${active ? styles.chipActive : ""}`}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      title={title}
    >
      {icon}
      <span className={styles.chipLabel}>{label}</span>
    </button>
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
  selectedModel,
  onModelChange,
  hierarchicalGroups,
  modelIdMap,
  cachedModelIds,
  loadingCachedModels,
  getCachedModels,
  isWebGPUSupported,
  onWebGPUModalOpen,
  loading,
  loadingProgress = null,
  loadingText = "",
  loadError,
  currentModelName = "",
  onRetryLoad,
  onSuggestedActionSelect,
  suggestions,
  toolsSupported,
  toolsEnabled,
  onToolsToggle,
  thinkingSupported,
  thinkingEnabled,
  onThinkingToggle,
}: ChatAreaProps) {
  const handleSuggestedActionSelect = async (text: string) => {
    if (!isWebGPUSupported) {
      onWebGPUModalOpen();
      return;
    }
    if (onSuggestedActionSelect) {
      await onSuggestedActionSelect(text);
    }
  };

  const isEmpty = messages.length === 0;
  const showLoadingState = loading || loadError;
  const toolsActive = toolsSupported && toolsEnabled;
  const lastIndex = messages.length - 1;

  return (
    <>
      <ChatBox className={styles.chatBox} isEmpty={isEmpty && !showLoadingState}>
        {showLoadingState ? (
          <div className={styles.loadingStateContainer}>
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
            <div className={styles.emptyStateIcon}>{toolsActive ? "🛠️" : "💬"}</div>
            <h2 className={styles.emptyStateTitle}>
              {toolsActive ? "Ask me to do something" : "Start a conversation"}
            </h2>
            <p className={styles.emptyStateSubtitle}>
              {toolsActive
                ? "Tools are on: I can calculate, check the date and your device, and keep notes. Everything runs in your browser."
                : "Ask me anything. I run entirely in your browser—no data leaves your device."}
            </p>
          </div>
        ) : (
          <>
            {messages.map((message, index) => {
              // Tool results are rendered inside the assistant message that requested them
              if (message.role === "tool" || message.role === "system") return null;
              const next = messages[index + 1];
              const isLast = index === lastIndex;
              return (
                <Message
                  key={message.id}
                  message={message}
                  toolResults={next?.role === "tool" ? next.toolResults : undefined}
                  isStreaming={isStreaming && isLast && message.role === "assistant"}
                  onRegenerate={
                    isLast && message.role === "assistant" && !isStreaming
                      ? onRegenerate
                      : undefined
                  }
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

      {/* Input area */}
      <div className={styles.inputArea}>
        {messages.length === 0 && !isStreaming && !showLoadingState && onSuggestedActionSelect && (
          <div className={styles.suggestedActionsWrapper}>
            <SuggestedActions
              onSelect={handleSuggestedActionSelect}
              disabled={loadingCachedModels}
              actions={suggestions}
            />
          </div>
        )}
        <div className={styles.inputWrapper}>
          <InputContainer>
            <Input
              value={input}
              onChange={(e) => onInputChange(e.target.value)}
              placeholder={
                loadingCachedModels
                  ? "Initializing..."
                  : loading
                    ? "Model is loading..."
                    : loadError
                      ? "Model failed to load"
                      : "Message Pocket Brain..."
              }
              disabled={loadingCachedModels || loading || !!loadError}
              onSend={onSend}
              sendDisabled={!input.trim() || loadingCachedModels || loading || !!loadError}
              isStreaming={isStreaming}
              onStop={onStop}
              leftActions={
                <>
                  <ModelSelect
                    hierarchicalGroups={hierarchicalGroups}
                    modelIdMap={modelIdMap}
                    value={selectedModel}
                    onChange={onModelChange}
                    cachedModelIds={cachedModelIds}
                    loadingCachedModels={loadingCachedModels}
                    compact={true}
                    variant="ghost"
                    disabled={loadingCachedModels || isStreaming || loading}
                    getCachedModels={getCachedModels}
                  />
                  <ToggleChip
                    active={toolsActive}
                    disabled={!toolsSupported || isStreaming}
                    onClick={() => onToolsToggle(!toolsEnabled)}
                    title={
                      toolsSupported
                        ? toolsEnabled
                          ? "Tools are on: calculator, date & time, notes, device status"
                          : "Let the model use tools"
                        : "This model was not trained for tool calling. Pick one tagged “tools”, like BotPsy."
                    }
                    icon={<WrenchIcon />}
                    label="Tools"
                  />
                  {thinkingSupported && (
                    <ToggleChip
                      active={thinkingEnabled}
                      disabled={isStreaming}
                      onClick={() => onThinkingToggle(!thinkingEnabled)}
                      title={
                        thinkingEnabled
                          ? "Thinking is on: the model reasons before answering"
                          : "Thinking is off: faster, more direct answers"
                      }
                      icon={<LightbulbIcon />}
                      label="Think"
                    />
                  )}
                </>
              }
            />
          </InputContainer>
        </div>
      </div>
    </>
  );
}

export default ChatArea;
