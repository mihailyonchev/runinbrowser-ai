import { stripToolCalls } from "runinbrowser-ai";

export interface ParsedContent {
  thinking: string;
  response: string;
  /** The reasoning block is still open. */
  isThinking: boolean;
  /** A <tool_call> block has started streaming. */
  hasPendingToolCall: boolean;
}

/** Split raw model output into reasoning and the visible answer. */
export function parseContent(raw: string): ParsedContent {
  const hasPendingToolCall = raw.includes("<tool_call>");
  const text = stripToolCalls(raw);

  const open = text.indexOf("<think>");
  const close = text.indexOf("</think>");

  // Complete block. Some models omit the opening tag, so only the closing one is required.
  if (close !== -1) {
    const start = open !== -1 && open < close ? open + "<think>".length : 0;
    return {
      thinking: text.slice(start, close).trim(),
      response: text.slice(close + "</think>".length).trim(),
      isThinking: false,
      hasPendingToolCall,
    };
  }

  // Still reasoning
  if (open !== -1) {
    return {
      thinking: text.slice(open + "<think>".length).trim(),
      response: text.slice(0, open).trim(),
      isThinking: true,
      hasPendingToolCall,
    };
  }

  return { thinking: "", response: text.trim(), isThinking: false, hasPendingToolCall };
}
