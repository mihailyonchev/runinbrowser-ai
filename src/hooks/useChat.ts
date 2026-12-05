import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { streamChat } from "../core/streamChat";
import type { InputMessage } from "../core/streamChat";
import type { Engine } from "../core/engine";
import type { GenerationOptions } from "../core/types";
import {
  buildToolsSystemPrompt,
  executeToolCalls,
  formatToolResponses,
  parseToolCalls,
} from "../core/tools";
import type { ToolCall, ToolDefinition, ToolResult } from "../core/tools";

export type ChatMessageRole = "system" | "user" | "assistant" | "tool";

export type ChatMessage = {
  id: string;
  role: ChatMessageRole;
  /**
   * Raw text. For assistant messages this is the unmodified model output, so it can still
   * contain `<think>` and `<tool_call>` blocks. For tool messages it is the serialized
   * tool response that was sent back to the model.
   */
  content: string;
  /** Tool calls parsed from an assistant message (only when `tools` are provided). */
  toolCalls?: ToolCall[];
  /** Results of the preceding assistant message's tool calls (only on `tool` messages). */
  toolResults?: ToolResult[];
  meta?: { stopReason?: string; usage?: unknown };
};

export interface UseChatOptions {
  engine: Engine;
  systemPrompt?: string;
  /**
   * Arbitrary generation options to pass through to the engine via streamChat
   * (e.g., temperature, max_tokens, top_p, etc.).
   */
  generationOptions?: GenerationOptions;
  /** Messages to start with, e.g. a conversation restored from storage. */
  initialMessages?: ChatMessage[];
  /**
   * Tools the model may call. When the model emits a tool call, the tool's `execute` runs in the
   * browser and its result is fed back so the model can continue, until it answers in plain text.
   * Works with models trained on the `<tool_call>` convention (Qwen 3 / 3.5, BotPsy, Hermes).
   */
  tools?: ToolDefinition[];
  /**
   * Maximum number of tool round-trips per user message.
   * @default 5
   */
  maxToolSteps?: number;
}

export interface UseChatReturn {
  messages: ChatMessage[];
  isStreaming: boolean;
  /** Error from the last generation, cleared on the next send. */
  error: Error | null;
  send: (providedText: string, options?: GenerationOptions) => Promise<void>;
  stop: () => void;
  regenerate: () => void;
  clear: () => void;
  /** Replace the whole conversation, e.g. when switching between saved chats. */
  setMessages: (messages: ChatMessage[]) => void;
  engine: Engine | null;
}

type StepResult =
  | { status: "finished"; full: string; meta?: { stopReason?: string; usage?: unknown } }
  | { status: "stopped" }
  | { status: "error"; error: Error };

const THINK_BLOCK = /<think>[\s\S]*?<\/think>\s*/g;

/**
 * Convert UI messages into engine input:
 * - tool results travel as user turns (that is how the chat templates encode them)
 * - reasoning from earlier turns is dropped, matching the models' own chat templates
 */
function toEngineInput(messages: ChatMessage[]): InputMessage[] {
  let lastUserIndex = -1;
  messages.forEach((m, i) => {
    if (m.role === "user") lastUserIndex = i;
  });

  const input: InputMessage[] = [];
  messages.forEach((m, i) => {
    if (m.role === "system") return;
    if (m.role === "tool") {
      input.push({ role: "user", content: m.content });
      return;
    }
    if (m.role === "assistant") {
      const content = i < lastUserIndex ? m.content.replace(THINK_BLOCK, "") : m.content;
      if (content.trim() === "") return;
      input.push({ role: "assistant", content });
      return;
    }
    input.push({ role: "user", content: m.content });
  });
  return input;
}

function removeTrailingEmptyAssistant(m: ChatMessage[]): ChatMessage[] {
  const last = m[m.length - 1];
  if (!last) return m;
  return last.role === "assistant" && (last.content ?? "") === "" ? m.slice(0, -1) : m;
}

export function useChat(options: UseChatOptions): UseChatReturn {
  const {
    engine,
    systemPrompt,
    generationOptions,
    initialMessages,
    tools,
    maxToolSteps = 5,
  } = options;

  const controllerRef = useRef<{ stop: () => void; done: Promise<void> } | null>(null);
  /** Incremented on every send/stop so callbacks from a superseded run are ignored. */
  const runIdRef = useRef(0);

  const [messages, setMessagesState] = useState<ChatMessage[]>(() => initialMessages ?? []);
  const messagesRef = useRef<ChatMessage[]>(messages);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  // Keep messagesRef in sync with messages state
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  // Cleanup on unmount - don't dispose provided engine
  useEffect(() => {
    return () => {
      controllerRef.current?.stop();
    };
  }, []);

  /** Update state and the ref together so follow-up reads never see stale history. */
  const commit = useCallback((next: ChatMessage[]) => {
    messagesRef.current = next;
    setMessagesState(next);
  }, []);

  const systemPayload = useMemo<InputMessage[]>(() => {
    const content =
      tools && tools.length > 0 ? buildToolsSystemPrompt(tools, systemPrompt) : systemPrompt;
    return content ? [{ role: "system" as const, content }] : [];
  }, [systemPrompt, tools]);

  /** Stream one assistant turn into the last message. */
  const streamOnce = useCallback(
    (input: InputMessage[], opts: Record<string, unknown>, runId: number) =>
      new Promise<StepResult>((resolve) => {
        controllerRef.current = streamChat(engine, input, opts, {
          onDelta: (_delta, full) => {
            if (runId !== runIdRef.current) return;
            setMessagesState((m) => {
              const last = m[m.length - 1];
              if (!last || last.role !== "assistant") return m;
              const copy = m.slice();
              copy[copy.length - 1] = { ...last, content: full };
              return copy;
            });
          },
          onFinish: (full, meta) => resolve({ status: "finished", full, ...(meta && { meta }) }),
          onError: (err) => resolve({ status: "error", error: err }),
          onStop: () => resolve({ status: "stopped" }),
        });
      }),
    [engine],
  );

  const send = useCallback(
    async (providedText: string, options?: GenerationOptions) => {
      const text = (providedText ?? "").trim();
      if (!text || isStreaming) return;

      // Require engine ready before sending
      if (!engine?.isReady) {
        return;
      }

      const runId = ++runIdRef.current;
      const finalOptions = {
        ...(generationOptions ?? {}),
        ...(options ?? {}),
      };
      const activeTools = tools ?? [];

      let working: ChatMessage[] = [
        ...messagesRef.current,
        { id: crypto.randomUUID(), role: "user", content: text },
        { id: crypto.randomUUID(), role: "assistant", content: "" },
      ];
      commit(working);
      setError(null);
      setIsStreaming(true);

      try {
        for (let step = 0; ; step++) {
          // Everything except the empty assistant stub we are about to fill
          const input = [...systemPayload, ...toEngineInput(working.slice(0, -1))];
          const result = await streamOnce(input, finalOptions, runId);

          // stop() or a newer send() took over; they own the state from here
          if (runId !== runIdRef.current || result.status === "stopped") return;

          if (result.status === "error") {
            setError(result.error);
            commit(removeTrailingEmptyAssistant(messagesRef.current));
            return;
          }

          const toolCalls =
            activeTools.length > 0 ? parseToolCalls(result.full, activeTools).toolCalls : [];
          const stub = working[working.length - 1]!;
          working = [
            ...working.slice(0, -1),
            {
              ...stub,
              content: result.full,
              ...(result.meta && { meta: result.meta }),
              ...(toolCalls.length > 0 && { toolCalls }),
            },
          ];
          commit(working);

          if (toolCalls.length === 0 || step >= maxToolSteps) return;

          const toolResults = await executeToolCalls(toolCalls, activeTools);
          if (runId !== runIdRef.current) return;

          working = [
            ...working,
            {
              id: crypto.randomUUID(),
              role: "tool",
              content: formatToolResponses(toolResults),
              toolResults,
            },
            { id: crypto.randomUUID(), role: "assistant", content: "" },
          ];
          commit(working);
        }
      } finally {
        if (runId === runIdRef.current) {
          controllerRef.current = null;
          setIsStreaming(false);
        }
      }
    },
    [
      isStreaming,
      engine,
      generationOptions,
      tools,
      maxToolSteps,
      systemPayload,
      streamOnce,
      commit,
    ],
  );

  const stop = useCallback(() => {
    runIdRef.current++;
    controllerRef.current?.stop();
    controllerRef.current = null;
    setIsStreaming(false);
    // Remove trailing empty assistant stub if present (interrupted stream)
    setMessagesState(removeTrailingEmptyAssistant);
  }, []);

  const regenerate = useCallback(() => {
    if (isStreaming) return;

    const currentMessages = messagesRef.current;
    let lastUserIndex = -1;
    currentMessages.forEach((m, i) => {
      if (m.role === "user") lastUserIndex = i;
    });
    const lastUser = currentMessages[lastUserIndex];
    if (!lastUser) return;

    // History is everything up to the last user message (exclusive); this also drops
    // any tool round-trips that followed it.
    commit(currentMessages.slice(0, lastUserIndex));

    // Now send the last user content again
    void send(lastUser.content);
  }, [isStreaming, send, commit]);

  const clear = useCallback(() => {
    commit([]);
    setError(null);
  }, [commit]);

  const setMessages = useCallback(
    (next: ChatMessage[]) => {
      runIdRef.current++;
      controllerRef.current?.stop();
      controllerRef.current = null;
      setIsStreaming(false);
      setError(null);
      commit(next);
    },
    [commit],
  );

  return {
    messages,
    isStreaming,
    error,
    send,
    stop,
    regenerate,
    clear,
    setMessages,
    engine,
  };
}
