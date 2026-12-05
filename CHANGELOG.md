# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.2.0] - 2026-07-12

### Added

- **Structured outputs** — generate JSON completions as parsed, typed JavaScript values:
  - `useCompletion` hook: schema-driven completions with `data`, `error`, `isGenerating`, `stop()`, and `reset()`
  - `generateStructured()` core function for use outside React
  - `zodSchema()` helper (new `runinbrowser-ai/zod` entry point) wraps a Zod v4 schema for TypeScript inference, runtime validation, and grammar-constrained generation via WebLLM's `response_format`
  - Any [Standard Schema](https://standardschema.dev) validator (Valibot, ArkType, ...) is accepted as `schema`; plain JSON schemas are supported via `jsonSchema`
  - Automatic JSON extraction from code fences/prose, configurable regeneration retries (`maxRetries`), and `StructuredOutputError` with the raw model text and validation issues
- `zod` (v4+) added as an optional peer dependency — only needed for the `runinbrowser-ai/zod` entry point
- **Tool calling** in `useChat` — pass `tools` (name, description, JSON-schema `parameters`, `execute`) and the hook runs the call → execute → respond loop in the browser, up to `maxToolSteps` round-trips. Prompt-based, so it works with any model trained on the `<tool_call>` convention (Qwen 3 / 3.5, QVAC BotPsy, Hermes), not only the models WebLLM wires natively. Messages gain `toolCalls` / `toolResults` and a `tool` role. Helpers are exported for use outside React: `buildToolsSystemPrompt`, `parseToolCalls`, `stripToolCalls`, `executeToolCalls`, `formatToolResponses`
- **Custom models** — `useMLCEngine({ customModels })` and `new MLCEngineAdapter({ customModels })` register your own MLC builds next to the prebuilt list. `loadModel` accepts their IDs (`MLCModelIdLike`)
- `useChat`: `initialMessages` and `setMessages` for restoring saved conversations, and an `error` field with the last generation error
- `ChatMessage`, `ChatMessageRole` and `ModelRecord` types are exported

### Changed

- Upgraded `@mlc-ai/web-llm` from 0.2.79 to 0.2.89, which adds Qwen 3.5, Qwen 3, LFM 2.5, SmolLM3, Gemma 4, Ministral 3, MiniCPM5 and Phi-4-mini to the model catalog
- `useChat` no longer sends `<think>` reasoning from earlier turns back to the model, matching the models' own chat templates and saving context
- `cachedModels`, `currentModelId` and the model ID parameters are typed `MLCModelIdLike` (`MLCModelId | string`) so custom model IDs fit

### Fixed

- Loading a second model on a main-thread (non-worker) engine now unloads the first one instead of leaving it in GPU memory

## [0.1.1] - 2026-01-01

### Fixed

- Updated repository URLs in package.json to match renamed GitHub repository (runinbrowser-ai)
- Fixed repository URL format to npm standard (git+https://)
- Updated GitHub links in README.md and example files

## [0.1.0] - 2025-12-31

### Added

- Initial release
- **React Hooks:**
  - `useMLCEngine` - Manage MLC engine lifecycle, model loading, and caching
  - `useChat` - Handle chat state and message streaming
  - `useWebGPUSupport` - Check WebGPU browser compatibility
- **Core Features:**
  - WebGPU acceleration via MLC-AI engine
  - Web Worker support for non-blocking inference
  - Model caching and management
  - OpenAI-compatible API interface with streaming support
  - TypeScript-first design with comprehensive type definitions
- **Developer Experience:**
  - `MLCEngineAdapter` class for advanced use cases
  - `enableDebug()` utility for troubleshooting
  - Model catalog with type-safe model IDs (`MLCModelId`)
  - Full TypeScript support with exported types
