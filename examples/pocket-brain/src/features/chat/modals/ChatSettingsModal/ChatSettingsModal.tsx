import React from "react";
import * as Dialog from "@radix-ui/react-dialog";
import type { MLCModelIdLike } from "runinbrowser-ai";
import { builtinTools } from "../../tools/builtinTools";
import { ModelSelect } from "../../../shared/components/ModelSelect";
import { ThemeSwitch } from "../../../shared/components/ThemeSwitch";
import styles from "./ChatSettingsModal.module.css";

/** One-click starting points for the system prompt. */
const PERSONA_PRESETS = [
  {
    label: "Concise",
    prompt: "You are a helpful assistant. Answer in as few words as possible. No preamble.",
  },
  {
    label: "Tutor",
    prompt:
      "You are a patient tutor. Explain step by step in plain language, use a small example, and end by checking the learner understood.",
  },
  {
    label: "Coder",
    prompt:
      "You are a senior software engineer. Give working code first, in a fenced code block with the language named, then a short explanation.",
  },
  {
    label: "Editor",
    prompt:
      "You are a careful copy editor. Improve clarity and grammar while keeping the author's voice. Return the revised text, then list what you changed.",
  },
];

export interface ChatSettingsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedModel: MLCModelIdLike;
  onModelChange: (model: MLCModelIdLike) => void;
  toolsSupported: boolean;
  toolsEnabled: boolean;
  onToolsChange: (enabled: boolean) => void;
  thinkingSupported: boolean;
  thinkingEnabled: boolean;
  onThinkingChange: (enabled: boolean) => void;
  systemPrompt: string;
  onSystemPromptChange: (value: string) => void;
  defaultSystemPrompt: string;
  useWebWorker: boolean;
  onWebWorkerChange: (enabled: boolean) => void;
  temperature: number;
  onTemperatureChange: (value: number) => void;
  hierarchicalGroups: ReturnType<
    typeof import("../../../../config/models").buildGroupedModelsFromMLC
  >["groups"];
  modelIdMap: Record<string, string>;
  cachedModelIds: Set<string>;
  loadingCachedModels: boolean;
  getCachedModels: () => Promise<string[]>;
  onClearCache: () => Promise<void>;
  onClearAllData: () => Promise<void>;
  clearingCache: boolean;
}

export const ChatSettingsModal: React.FC<ChatSettingsModalProps> = ({
  open,
  onOpenChange,
  selectedModel,
  onModelChange,
  useWebWorker,
  onWebWorkerChange,
  temperature,
  onTemperatureChange,
  toolsSupported,
  toolsEnabled,
  onToolsChange,
  thinkingSupported,
  thinkingEnabled,
  onThinkingChange,
  systemPrompt,
  onSystemPromptChange,
  defaultSystemPrompt,
  hierarchicalGroups,
  modelIdMap,
  cachedModelIds,
  loadingCachedModels,
  getCachedModels,
  onClearCache,
  onClearAllData,
  clearingCache,
}) => {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.dialogOverlay} />
        <Dialog.Content className={styles.dialogContent}>
          <Dialog.Title className={styles.dialogTitle}>Settings</Dialog.Title>
          <Dialog.Description className={styles.dialogDescription}>
            Configure how Pocket Brain runs locally.
          </Dialog.Description>

          <div className={styles.settingsList}>
            <div className={styles.settingsItem}>
              <div className={styles.settingsItemLabel}>
                <div className={styles.settingsItemTitle}>Model</div>
                <div className={styles.settingsItemDesc}>Choose which model to use</div>
              </div>
              <ModelSelect
                hierarchicalGroups={hierarchicalGroups}
                modelIdMap={modelIdMap}
                value={selectedModel}
                onChange={onModelChange}
                cachedModelIds={cachedModelIds}
                loadingCachedModels={loadingCachedModels}
                getCachedModels={getCachedModels}
                disabled={loadingCachedModels}
              />
            </div>

            <div className={styles.settingsItem}>
              <div className={styles.settingsItemLabel}>
                <div className={styles.settingsItemTitle}>Tools</div>
                <div className={styles.settingsItemDesc}>
                  {toolsSupported
                    ? `Let the model use ${builtinTools.map((t) => t.label.toLowerCase()).join(", ")}. All tools run on this device.`
                    : "The selected model was not trained for tool calling. Pick a model tagged “tools”, such as BotPsy or Qwen3.5."}
                </div>
              </div>
              <label className={styles.toggle}>
                <input
                  type="checkbox"
                  checked={toolsSupported && toolsEnabled}
                  disabled={!toolsSupported}
                  onChange={(e) => onToolsChange(e.target.checked)}
                />
                <span className={styles.toggleSlider} />
              </label>
            </div>

            {thinkingSupported && (
              <div className={styles.settingsItem}>
                <div className={styles.settingsItemLabel}>
                  <div className={styles.settingsItemTitle}>Thinking</div>
                  <div className={styles.settingsItemDesc}>
                    Reason step by step before answering. Turn off for faster replies.
                  </div>
                </div>
                <label className={styles.toggle}>
                  <input
                    type="checkbox"
                    checked={thinkingEnabled}
                    onChange={(e) => onThinkingChange(e.target.checked)}
                  />
                  <span className={styles.toggleSlider} />
                </label>
              </div>
            )}

            <div className={`${styles.settingsItem} ${styles.settingsItemStacked}`}>
              <div className={styles.settingsItemLabel}>
                <div className={styles.settingsItemTitle}>Custom instructions</div>
                <div className={styles.settingsItemDesc}>System prompt sent with every message</div>
              </div>
              <textarea
                className={styles.textarea}
                value={systemPrompt}
                onChange={(e) => onSystemPromptChange(e.target.value)}
                placeholder={defaultSystemPrompt}
                rows={3}
              />
              <div className={styles.presets} role="group" aria-label="Instruction presets">
                {[{ label: "Default", prompt: defaultSystemPrompt }, ...PERSONA_PRESETS].map(
                  (preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      className={`${styles.preset} ${systemPrompt === preset.prompt ? styles.presetActive : ""}`}
                      onClick={() => onSystemPromptChange(preset.prompt)}
                    >
                      {preset.label}
                    </button>
                  ),
                )}
              </div>
            </div>

            <div className={styles.settingsItem}>
              <div className={styles.settingsItemLabel}>
                <div className={styles.settingsItemTitle}>Appearance</div>
                <div className={styles.settingsItemDesc}>Toggle dark/light mode</div>
              </div>
              <ThemeSwitch variant="toggle" />
            </div>

            <div className={styles.settingsItem}>
              <div className={styles.settingsItemLabel}>
                <div className={styles.settingsItemTitle}>Temperature</div>
                <div className={styles.settingsItemDesc}>
                  Controls creativity vs. focus ({temperature.toFixed(1)})
                </div>
              </div>
              <input
                type="range"
                min={0}
                max={2}
                step={0.1}
                value={temperature}
                onChange={(e) => onTemperatureChange(parseFloat(e.target.value))}
                className={styles.rangeInput}
              />
            </div>

            <div className={styles.settingsItem}>
              <div className={styles.settingsItemLabel}>
                <div className={styles.settingsItemTitle}>Web Worker</div>
                <div className={styles.settingsItemDesc}>Run generation in background thread</div>
              </div>
              <label className={styles.toggle}>
                <input
                  type="checkbox"
                  checked={useWebWorker}
                  onChange={(e) => onWebWorkerChange(e.target.checked)}
                />
                <span className={styles.toggleSlider} />
              </label>
            </div>

            <div className={styles.settingsItem}>
              <div className={styles.settingsItemLabel}>
                <div className={styles.settingsItemTitle}>Clear Model Cache</div>
                <div className={styles.settingsItemDesc}>
                  Remove downloaded models from this device
                </div>
              </div>
              <button
                type="button"
                className={styles.buttonSecondary}
                onClick={onClearCache}
                disabled={clearingCache}
              >
                {clearingCache ? "Clearing..." : "Clear"}
              </button>
            </div>

            <div className={`${styles.settingsItem} ${styles.settingsItemDanger}`}>
              <div className={styles.settingsItemLabel}>
                <div className={styles.settingsItemTitle}>Reset All Data</div>
                <div className={styles.settingsItemDesc}>
                  Clear everything including chat history
                </div>
              </div>
              <button
                type="button"
                className={styles.buttonDanger}
                onClick={onClearAllData}
                disabled={clearingCache}
              >
                Reset
              </button>
            </div>
          </div>

          <div className={styles.dialogFooter}>
            Pocket Brain runs entirely in your browser. No data leaves your device.
          </div>
          <Dialog.Close className={styles.dialogClose} aria-label="Close">
            ×
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export default ChatSettingsModal;
