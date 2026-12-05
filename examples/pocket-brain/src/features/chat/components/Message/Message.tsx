import { useState } from "react";
import type { ChatMessage, ToolResult } from "runinbrowser-ai";
import { MessageContent, parseContent } from "../MessageContent";
import { ToolCallCard } from "../ToolCallCard";
import { CheckmarkIcon, CopyIcon, RetryIcon } from "~assets/icons";
import styles from "../Message/Message.module.css";

export interface MessageProps {
  message: ChatMessage;
  /** Results for this message's tool calls, once they have run. */
  toolResults?: ToolResult[] | undefined;
  /** True while this message is being generated. */
  isStreaming?: boolean;
  /** Shown on the latest assistant message when generation is idle. */
  onRegenerate?: (() => void) | undefined;
  className?: string;
}

interface UsageLike {
  completion_tokens?: number;
  extra?: { decode_tokens_per_s?: number };
}

function formatStats(usage: unknown): string | null {
  const u = usage as UsageLike | undefined;
  if (!u?.completion_tokens) return null;
  const speed = u.extra?.decode_tokens_per_s;
  return speed
    ? `${u.completion_tokens} tokens · ${speed.toFixed(1)} tok/s`
    : `${u.completion_tokens} tokens`;
}

export function Message({
  message,
  toolResults,
  isStreaming = false,
  onRegenerate,
  className,
}: MessageProps) {
  const [copied, setCopied] = useState(false);
  const isUser = message.role === "user";
  const parsed = parseContent(message.content);
  const toolCalls = message.toolCalls ?? [];

  const containerClasses = [
    styles.messageContainer,
    isUser ? styles.isUser : styles.isAssistant,
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(isUser ? message.content : parsed.response);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch (err) {
      console.error("Failed to copy message", err);
    }
  };

  const isPreparingToolCall = isStreaming && parsed.hasPendingToolCall && toolCalls.length === 0;
  const isWaiting =
    isStreaming &&
    !parsed.thinking &&
    !parsed.response &&
    !isPreparingToolCall &&
    !toolCalls.length;
  const stats = isUser || isStreaming ? null : formatStats(message.meta?.usage);
  const canCopy = !isStreaming && (isUser ? message.content : parsed.response).length > 0;

  return (
    <div className={`${styles.messageRow} ${isUser ? styles.rowUser : styles.rowAssistant}`}>
      <div className={containerClasses}>
        <div className={styles.messageContent}>
          {isWaiting ? (
            <div className={styles.typing} aria-label="Generating">
              <span />
              <span />
              <span />
            </div>
          ) : (
            <MessageContent content={message.content} isStreaming={isStreaming} />
          )}
          {isPreparingToolCall && <div className={styles.toolPending}>🛠️ Preparing tool call…</div>}
          {toolCalls.map((call) => (
            <ToolCallCard
              key={call.id}
              call={call}
              result={toolResults?.find((r) => r.id === call.id)}
            />
          ))}
        </div>
      </div>
      {(canCopy || stats || onRegenerate) && (
        <div className={styles.actions}>
          {canCopy && (
            <button
              type="button"
              className={styles.actionButton}
              onClick={handleCopy}
              aria-label="Copy message"
              title={copied ? "Copied" : "Copy"}
            >
              {copied ? <CheckmarkIcon /> : <CopyIcon />}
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
  );
}

export default Message;
