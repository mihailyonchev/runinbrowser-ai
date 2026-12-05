import { useMemo, useState } from "react";
import MarkdownIt from "markdown-it";
import { LightbulbIcon } from "~assets/icons";
import { parseContent } from "./parseContent";
import styles from "./MessageContent.module.css";

// html stays disabled (markdown-it default), so model output is never injected as raw HTML
const md = new MarkdownIt({ linkify: true, breaks: true });

interface MessageContentProps {
  content: string;
  /** True while this message is still being generated. */
  isStreaming?: boolean;
}

function Markdown({ text }: { text: string }) {
  const html = useMemo(() => md.render(text), [text]);
  return <div className={styles.markdownContent} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function MessageContent({ content, isStreaming = false }: MessageContentProps) {
  const [isThinkingVisible, setIsThinkingVisible] = useState(false);
  const { thinking, response, isThinking } = parseContent(content);
  const isThinkingNow = isThinking && isStreaming;

  return (
    <div>
      {thinking && (
        <div className={styles.thinkingDropdown}>
          <button
            type="button"
            className={styles.thinkingHeader}
            onClick={() => setIsThinkingVisible(!isThinkingVisible)}
            aria-expanded={isThinkingVisible}
          >
            <span className={styles.thinkingLabel}>
              <LightbulbIcon />
              {isThinkingNow ? "Thinking…" : "Thought process"}
            </span>
            <span className={`${styles.icon} ${isThinkingVisible ? styles.open : ""}`}>▼</span>
          </button>
          {isThinkingVisible && (
            <div className={styles.thinkingContent}>
              <Markdown text={thinking} />
            </div>
          )}
        </div>
      )}
      {response && (
        <div className={styles.responseContent}>
          <Markdown text={response} />
        </div>
      )}
    </div>
  );
}
