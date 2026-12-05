import type { ChatMessage } from "runinbrowser-ai";
import { stripToolCalls } from "runinbrowser-ai";

const THINK_BLOCK = /<think>[\s\S]*?(<\/think>|$)/g;

/** The answer a person would read: no reasoning and no raw tool-call markup. */
export function visibleText(content: string): string {
  return stripToolCalls(content).replace(THINK_BLOCK, "").trim();
}

export function conversationToMarkdown(title: string, messages: ChatMessage[]): string {
  const lines: string[] = [`# ${title}`, ""];
  for (const message of messages) {
    if (message.role === "user") {
      lines.push("## You", "", message.content.trim(), "");
    } else if (message.role === "assistant") {
      const text = visibleText(message.content);
      const calls = message.toolCalls ?? [];
      if (!text && calls.length === 0) continue;
      lines.push("## Pocket Brain", "");
      for (const call of calls) {
        lines.push(`> Tool call: \`${call.name}(${JSON.stringify(call.arguments)})\``, "");
      }
      if (text) lines.push(text, "");
    } else if (message.role === "tool") {
      for (const result of message.toolResults ?? []) {
        lines.push(`> Tool result (${result.name}): \`${result.output}\``, "");
      }
    }
  }
  lines.push("---", "", "Exported from Pocket Brain. Generated on-device.");
  return lines.join("\n");
}

export function downloadTextFile(filename: string, text: string, type = "text/markdown") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function toFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `${slug || "chat"}.md`;
}
