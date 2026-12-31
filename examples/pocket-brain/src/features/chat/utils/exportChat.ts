import type { ChatMessage } from "runinbrowser-ai";
import { stripToolCalls } from "runinbrowser-ai";
import { getPassages, getQuestion } from "../documents/prompt";

const THINK_BLOCK = /<think>[\s\S]*?(<\/think>|$)/g;

/** What a person would read: no reasoning, raw tool-call markup or passages from files. */
export function visibleText(content: string): string {
  return stripToolCalls(getQuestion(content)).replace(THINK_BLOCK, "").trim();
}

export function conversationToMarkdown(title: string, messages: ChatMessage[]): string {
  const lines: string[] = [`# ${title}`, ""];
  for (const message of messages) {
    if (message.role === "user") {
      lines.push("## You", "", getQuestion(message.content).trim(), "");
      const sources = new Map<string, Set<number>>();
      for (const { document, page } of getPassages(message)?.items ?? []) {
        const pages = sources.get(document) ?? new Set();
        if (page !== undefined) pages.add(page);
        sources.set(document, pages);
      }
      for (const [document, pages] of sources) {
        const where = pages.size > 0 ? ` (page ${[...pages].join(", ")})` : "";
        lines.push(`> Read from: ${document}${where}`, "");
      }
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
