import type { ChatMessage } from "runinbrowser-ai";
import { isOverviewQuestion } from "./search";
import type { Passage, PassageKind, PassageSet } from "./types";

/**
 * Passages travel inside the user message, because that is all the model sees. These helpers
 * write that format and read it back, so the UI can show the question and the passages apart.
 */

// Small models follow an instruction best when it sits right next to the question
const ANSWER =
  "If the passages above do not contain the answer to this question, say you could not find it. Otherwise answer it briefly from the passages, in your own words.";
const DESCRIBE =
  "The passages above are taken from my files. Cover all of them in your reply to this request.";
const OPEN = /^<passages kind="(full|search|overview)">\n/;
const CLOSE = "\n</passages>\n\n";
const ENDINGS = [ANSWER, DESCRIBE].map((instruction) => `${CLOSE}${instruction}\n\n`);

/** A chat message whose passages were moved out of `content` once they were answered. */
export type MessageWithPassages = ChatMessage & { passages?: PassageSet };

export function buildPrompt(question: string, { kind, items }: PassageSet): string {
  const body = items.map(({ document, page, text }, i) => {
    const name = document.replace(/\s+/g, " ");
    // Blank lines separate passages, so a passage must not contain any
    const safeText = text.replace(/<\/?passages/gi, "passages").replace(/\n{2,}/g, "\n");
    return `[${i + 1}] ${name}${page ? ` (page ${page})` : ""}\n${safeText}`;
  });
  const instruction = isOverviewQuestion(question) ? DESCRIBE : ANSWER;
  return `<passages kind="${kind}">\n${body.join("\n\n")}${CLOSE}${instruction}\n\n${question}`;
}

function parsePassage(block: string): Passage {
  const newline = block.indexOf("\n");
  const header = /^\[\d+\] (.*?)(?: \(page (\d+)\))?$/.exec(block.slice(0, newline));
  return {
    document: header?.[1] ?? "",
    text: block.slice(newline + 1),
    ...(header?.[2] && { page: Number(header[2]) }),
  };
}

function parsePrompt(content: string): { question: string; passages: PassageSet } | null {
  const open = OPEN.exec(content);
  if (!open) return null;
  const close = content.indexOf(CLOSE);
  const ending = ENDINGS.find((text) => content.startsWith(text, close));
  if (close === -1 || !ending) return null;
  return {
    question: content.slice(close + ending.length),
    passages: {
      kind: open[1] as PassageKind,
      items: content.slice(open[0].length, close).split("\n\n").map(parsePassage),
    },
  };
}

/** What the person typed, without any passages added for the model. */
export function getQuestion(content: string): string {
  return parsePrompt(content)?.question ?? content;
}

export function getPassages(message: MessageWithPassages): PassageSet | undefined {
  return message.passages ?? parsePrompt(message.content)?.passages;
}

/**
 * Move passages from answered questions out of the text the model sees. They stay visible in the
 * chat, but follow-up questions do not fill the context window with old passages.
 */
export function compactAnswered(messages: ChatMessage[]): MessageWithPassages[] {
  return messages.map((message) => {
    const parsed = message.role === "user" ? parsePrompt(message.content) : null;
    return parsed ? { ...message, content: parsed.question, passages: parsed.passages } : message;
  });
}
