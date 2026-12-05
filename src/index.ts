// Core engines adapters
export { MLCEngineAdapter } from "./core/engines/index";
export type {
  MLCEngineAdapterOptions,
  MLCLoadModelOptions,
  MLCModelIdLike,
} from "./core/engines/mlc/mlc-engine-adapter";
export type { ModelRecord } from "@mlc-ai/web-llm";

// Hooks
export { useChat, useMLCEngine, useWebGPUSupport, useCompletion } from "./hooks/index";

// Structured outputs
export { generateStructured, StructuredOutputError } from "./core/structured";
export type {
  StructuredSchema,
  StandardSchemaV1,
  StandardSchemaIssue,
  InferSchemaOutput,
  GenerateStructuredOptions,
} from "./core/structured";

// Tool calling
export {
  buildToolsSystemPrompt,
  parseToolCalls,
  stripToolCalls,
  executeToolCalls,
  formatToolResponses,
} from "./core/tools";
export type { ToolDefinition, ToolCall, ToolResult, ToolParametersSchema } from "./core/tools";

// Config
export { MLC_MODEL_IDS, type MLCModelId } from "./config/index";

// Types
export type {
  StreamCallbacks,
  Engine,
  LoadingProgress,
  BaseChatMessage,
  ChatRole,
  InputMessage,
  EngineStatus,
  GenerationOptions,
} from "./core/types";
export type {
  UseChatOptions,
  UseChatReturn,
  ChatMessage,
  ChatMessageRole,
  UseMLCEngineOptions,
  UseMLCEngineReturn,
  UseCompletionOptions,
  UseCompletionReturn,
} from "./hooks/index";

// Debug helper
/**
 * Enable debug logging for the runinbrowser-ai library.
 * This sets localStorage.debug = 'runinbrowser-ai' in browser environments.
 *
 * @example
 * ```typescript
 * import { enableDebug } from 'runinbrowser-ai';
 * enableDebug(); // Now all debug logs will be visible in the console
 * ```
 */
export function enableDebug(): void {
  if (typeof window !== "undefined" && window.localStorage) {
    window.localStorage.debug = "runinbrowser-ai";
  }
}

export * from "./config/models";
