import { useMemo, useState } from "react";
import type { MouseEvent } from "react";
import { ChevronRightIcon, LightbulbIcon } from "~assets/icons";
import { renderMarkdown } from "../../utils/markdown";
import { parseContent } from "./parseContent";
import styles from "./MessageContent.module.css";

interface MessageContentProps {
  content: string;
  /** True while this message is still being generated. */
  isStreaming?: boolean;
}

/** Copy buttons inside rendered code blocks are plain HTML, so clicks are handled here. */
function handleMarkdownClick(event: MouseEvent<HTMLDivElement>) {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-copy-code]");
  if (!button) return;
  const code = button.closest(".pb-code")?.querySelector("code")?.textContent ?? "";
  void navigator.clipboard.writeText(code).then(() => {
    button.textContent = "Copied";
    window.setTimeout(() => {
      button.textContent = "Copy";
    }, 1500);
  });
}

export function Markdown({ text }: { text: string }) {
  const html = useMemo(() => renderMarkdown(text), [text]);
  return (
    <div
      className={`markdownContent ${styles.markdownContent}`}
      onClick={handleMarkdownClick}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export function MessageContent({ content, isStreaming = false }: MessageContentProps) {
  const [isThinkingVisible, setIsThinkingVisible] = useState(false);
  const { thinking, response, isThinking } = parseContent(content);
  const isThinkingNow = isThinking && isStreaming;

  return (
    <>
      {thinking && (
        <div className={styles.thinking}>
          <button
            type="button"
            className={`${styles.thinkingHeader} ${isThinkingNow ? styles.thinkingActive : ""}`}
            onClick={() => setIsThinkingVisible(!isThinkingVisible)}
            aria-expanded={isThinkingVisible}
          >
            <LightbulbIcon />
            <span>{isThinkingNow ? "Thinking…" : "Thought process"}</span>
            <ChevronRightIcon
              className={`${styles.chevron} ${isThinkingVisible ? styles.chevronOpen : ""}`}
            />
          </button>
          {isThinkingVisible && (
            <div className={styles.thinkingContent}>
              <Markdown text={thinking} />
            </div>
          )}
        </div>
      )}
      {response && (
        <div className={styles.response}>
          <Markdown text={response} />
        </div>
      )}
    </>
  );
}
