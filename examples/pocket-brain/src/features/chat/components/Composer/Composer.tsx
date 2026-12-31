import { useLayoutEffect } from "react";
import type { KeyboardEvent, ReactNode, RefObject } from "react";
import { ArrowUpIcon, StopIcon } from "~assets/icons";
import styles from "./Composer.module.css";

export interface ComposerProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  isStreaming: boolean;
  disabled?: boolean;
  sendDisabled?: boolean;
  placeholder?: string;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  /** Files pasted into the text field. */
  onPasteFiles?: (files: File[]) => void;
  /** Shown above the text field: attached files. */
  header?: ReactNode;
  /** Controls on the left of the toolbar: model picker, toggles. */
  leftActions?: ReactNode;
  /** Controls next to the send button. */
  rightActions?: ReactNode;
}

const MAX_HEIGHT_PX = 220;

export function Composer({
  value,
  onChange,
  onSend,
  onStop,
  isStreaming,
  disabled = false,
  sendDisabled = false,
  placeholder,
  textareaRef,
  onPasteFiles,
  header,
  leftActions,
  rightActions,
}: ComposerProps) {
  // Grow with the text, and shrink back when it is cleared after sending
  useLayoutEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, MAX_HEIGHT_PX)}px`;
  }, [value, textareaRef]);

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // isComposing: Enter confirms an IME candidate, it must not send
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (!isStreaming && !sendDisabled) onSend();
  };

  return (
    <div className={`${styles.composer} ${disabled ? styles.composerDisabled : ""}`}>
      {header}
      <textarea
        ref={textareaRef}
        className={styles.textarea}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={handleKeyDown}
        onPaste={(e) => {
          // Copied text can carry a rendered image along: the text is what people mean
          if (!onPasteFiles || !e.clipboardData.files.length || e.clipboardData.getData("text")) {
            return;
          }
          e.preventDefault();
          onPasteFiles([...e.clipboardData.files]);
        }}
        placeholder={placeholder}
        disabled={disabled}
        rows={1}
        aria-label="Message"
      />
      <div className={styles.toolbar}>
        <div className={styles.left}>{leftActions}</div>
        <div className={styles.right}>
          {rightActions}
          {isStreaming ? (
            <button
              type="button"
              className={`${styles.sendButton} ${styles.stopButton}`}
              onClick={onStop}
              aria-label="Stop generating"
              title="Stop (Esc)"
            >
              <StopIcon />
            </button>
          ) : (
            <button
              type="button"
              className={styles.sendButton}
              onClick={onSend}
              disabled={sendDisabled}
              aria-label="Send message"
              title="Send (Enter)"
            >
              <ArrowUpIcon />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default Composer;
