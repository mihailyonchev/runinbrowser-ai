import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import type { ChatMessage, ToolResult } from "runinbrowser-ai";
import { MessageContent, parseContent } from "../MessageContent";
import { ToolCallCard } from "../ToolCallCard";
import { PassagesCard } from "../PassagesCard/PassagesCard";
import { getQuestion } from "../../documents/prompt";
import type { PassageSet } from "../../documents/types";
import {
  CheckmarkIcon,
  CopyIcon,
  PencilIcon,
  RetryIcon,
  SpeakerIcon,
  StopIcon,
} from "~assets/icons";
import styles from "./Message.module.css";

function useCopy() {
  const [copied, setCopied] = useState(false);
  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch (err) {
      console.error("Failed to copy message", err);
    }
  };
  return { copied, copy };
}

// --- User message ------------------------------------------------------------------------------

export interface UserMessageProps {
  message: ChatMessage;
  /** Replace this message with new text and regenerate from here. Omit to disable editing. */
  onEdit?: ((text: string) => void) | undefined;
}

export function UserMessage({ message, onEdit }: UserMessageProps) {
  const { copied, copy } = useCopy();
  const [isEditing, setIsEditing] = useState(false);
  const text = getQuestion(message.content);
  const [draft, setDraft] = useState(text);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!isEditing) return;
    const el = textareaRef.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, [isEditing]);

  const submit = () => {
    const edited = draft.trim();
    if (!edited || !onEdit) return;
    setIsEditing(false);
    onEdit(edited);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      submit();
    } else if (event.key === "Escape") {
      event.stopPropagation();
      setIsEditing(false);
    }
  };

  if (isEditing) {
    return (
      <div className={`${styles.row} ${styles.rowUser}`}>
        <div className={styles.editBox}>
          <textarea
            ref={textareaRef}
            className={styles.editInput}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={Math.min(8, Math.max(2, draft.split("\n").length))}
            aria-label="Edit message"
          />
          <div className={styles.editActions}>
            <span className={styles.editHint}>Later messages will be replaced</span>
            <button type="button" className={styles.editCancel} onClick={() => setIsEditing(false)}>
              Cancel
            </button>
            <button
              type="button"
              className={styles.editSend}
              onClick={submit}
              disabled={!draft.trim()}
            >
              Send
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`${styles.row} ${styles.rowUser}`}>
      <div className={styles.userBubble}>{text}</div>
      <div className={`${styles.actions} ${styles.actionsUser}`}>
        <button
          type="button"
          className={styles.actionButton}
          onClick={() => void copy(text)}
          aria-label="Copy message"
          title={copied ? "Copied" : "Copy"}
        >
          {copied ? <CheckmarkIcon /> : <CopyIcon />}
        </button>
        {onEdit && (
          <button
            type="button"
            className={styles.actionButton}
            onClick={() => {
              setDraft(text);
              setIsEditing(true);
            }}
            aria-label="Edit message"
            title="Edit and resend"
          >
            <PencilIcon />
          </button>
        )}
      </div>
    </div>
  );
}

// --- Assistant turn ----------------------------------------------------------------------------

/** One model generation. A turn has several when the model called tools along the way. */
export interface AssistantStep {
  message: ChatMessage;
  /** Results for this step's tool calls, once they have run. */
  toolResults?: ToolResult[] | undefined;
}

export interface AssistantTurnProps {
  steps: AssistantStep[];
  /** The message being answered, and what was read from attached files to answer it. */
  question?: string | undefined;
  passages?: PassageSet | undefined;
  /** True while the last step is being generated. */
  isStreaming?: boolean;
  /** Shown on the latest turn when generation is idle. */
  onRegenerate?: (() => void) | undefined;
}

interface UsageLike {
  completion_tokens?: number;
  extra?: { decode_tokens_per_s?: number; time_to_first_token_s?: number };
}

function formatStats(steps: AssistantStep[]): string | null {
  const usages = steps.map((s) => s.message.meta?.usage as UsageLike | undefined);
  const tokens = usages.reduce((sum, u) => sum + (u?.completion_tokens ?? 0), 0);
  if (!tokens) return null;
  const parts = [`${tokens} tokens`];
  const speed = usages[usages.length - 1]?.extra?.decode_tokens_per_s;
  if (speed) parts.push(`${speed.toFixed(1)} tok/s`);
  const firstToken = usages[0]?.extra?.time_to_first_token_s;
  if (firstToken) parts.push(`${firstToken.toFixed(2)}s to first token`);
  return parts.join(" · ");
}

function useSpeech(text: string) {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const supported = typeof window !== "undefined" && "speechSynthesis" in window;

  // Stop reading when the message goes away
  useEffect(() => () => window.speechSynthesis?.cancel(), []);

  const toggle = () => {
    if (!supported) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  return { supported, isSpeaking, toggle };
}

export function AssistantTurn({
  steps,
  question = "",
  passages,
  isStreaming = false,
  onRegenerate,
}: AssistantTurnProps) {
  const { copied, copy } = useCopy();
  const lastIndex = steps.length - 1;
  const answer = steps
    .map((s) => parseContent(s.message.content).response)
    .filter(Boolean)
    .join("\n\n");
  // Markdown markers read badly aloud
  const speech = useSpeech(
    answer.replace(/```[\s\S]*?```/g, " code block ").replace(/[*_#`>]/g, ""),
  );
  const stats = isStreaming ? null : formatStats(steps);

  return (
    <div className={`${styles.row} ${styles.rowAssistant}`}>
      <div className={styles.avatar} aria-hidden="true" data-active={isStreaming || undefined} />
      <div className={styles.assistantBody}>
        {passages && <PassagesCard passages={passages} question={question} />}
        {steps.map((step, index) => {
          const { message, toolResults } = step;
          const streaming = isStreaming && index === lastIndex;
          const parsed = parseContent(message.content);
          const toolCalls = message.toolCalls ?? [];
          const preparingTool = streaming && parsed.hasPendingToolCall && toolCalls.length === 0;
          const waiting =
            streaming &&
            !parsed.thinking &&
            !parsed.response &&
            !preparingTool &&
            !toolCalls.length;

          return (
            <div key={message.id} className={styles.step}>
              {waiting ? (
                <div className={styles.typing} aria-label="Generating">
                  <span />
                  <span />
                  <span />
                </div>
              ) : (
                <MessageContent content={message.content} isStreaming={streaming} />
              )}
              {preparingTool && <div className={styles.toolPending}>Preparing tool call…</div>}
              {toolCalls.length > 0 && (
                <div className={styles.toolCalls}>
                  {toolCalls.map((call) => (
                    <ToolCallCard
                      key={call.id}
                      call={call}
                      result={toolResults?.find((r) => r.id === call.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {!isStreaming && (answer || onRegenerate) && (
          <div className={styles.actions}>
            {answer && (
              <button
                type="button"
                className={styles.actionButton}
                onClick={() => void copy(answer)}
                aria-label="Copy response"
                title={copied ? "Copied" : "Copy"}
              >
                {copied ? <CheckmarkIcon /> : <CopyIcon />}
              </button>
            )}
            {answer && speech.supported && (
              <button
                type="button"
                className={styles.actionButton}
                onClick={speech.toggle}
                aria-label={speech.isSpeaking ? "Stop reading" : "Read aloud"}
                title={speech.isSpeaking ? "Stop reading" : "Read aloud"}
              >
                {speech.isSpeaking ? <StopIcon /> : <SpeakerIcon />}
              </button>
            )}
            {onRegenerate && (
              <button
                type="button"
                className={styles.actionButton}
                onClick={onRegenerate}
                aria-label="Regenerate response"
                title="Regenerate"
              >
                <RetryIcon />
              </button>
            )}
            {stats && <span className={styles.stats}>{stats}</span>}
          </div>
        )}
      </div>
    </div>
  );
}
