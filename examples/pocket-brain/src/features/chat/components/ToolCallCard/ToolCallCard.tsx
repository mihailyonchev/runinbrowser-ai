import { useState } from "react";
import type { ToolCall, ToolResult } from "runinbrowser-ai";
import { builtinTools } from "../../tools/builtinTools";
import { ChevronRightIcon } from "~assets/icons";
import styles from "./ToolCallCard.module.css";

export interface ToolCallCardProps {
  call: ToolCall;
  /** Missing while the tool is still running. */
  result?: ToolResult | undefined;
}

function prettyPrint(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

/** Compact one-line preview of the arguments, e.g. `expression: "2 + 2"`. */
function summarizeArguments(args: Record<string, unknown>): string {
  return Object.entries(args)
    .map(([key, value]) => `${key}: ${typeof value === "string" ? value : JSON.stringify(value)}`)
    .join(", ");
}

export function ToolCallCard({ call, result }: ToolCallCardProps) {
  const [isOpen, setIsOpen] = useState(false);
  const tool = builtinTools.find((t) => t.name === call.name);
  const summary = summarizeArguments(call.arguments);
  const status = !result ? "running" : result.isError ? "error" : "done";

  return (
    <div className={`${styles.card} ${styles[status]}`}>
      <button
        type="button"
        className={styles.header}
        onClick={() => setIsOpen((open) => !open)}
        aria-expanded={isOpen}
      >
        <span className={styles.icon} aria-hidden="true">
          {tool?.icon ?? "🛠️"}
        </span>
        <span className={styles.name}>{tool?.label ?? call.name}</span>
        {summary && <span className={styles.summary}>{summary}</span>}
        <span className={styles.status}>
          {status === "running" ? "Running…" : status === "error" ? "Failed" : "Done"}
        </span>
        <ChevronRightIcon className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ""}`} />
      </button>
      {isOpen && (
        <div className={styles.details}>
          <div className={styles.detailLabel}>Call</div>
          <pre className={styles.code}>
            {call.name}({JSON.stringify(call.arguments, null, 2)})
          </pre>
          {result && (
            <>
              <div className={styles.detailLabel}>Result</div>
              <pre className={styles.code}>{prettyPrint(result.output)}</pre>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default ToolCallCard;
