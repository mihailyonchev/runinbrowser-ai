/**
 * Per-model tags and capabilities, keyed by base model name (the model ID without the
 * quantization and "-MLC" suffix). Tags drive the filter chips and badges in the model picker.
 */

export type ModelTag = "new" | "mobile" | "tools" | "thinking";

const MODEL_TAGS: Record<string, ModelTag[]> = {
  // QVAC (Tether AI Research)
  "BotPsy-0.8B": ["new", "mobile", "tools", "thinking"],

  // Qwen 3.5
  "Qwen3.5-0.8B": ["new", "mobile", "tools", "thinking"],
  "Qwen3.5-2B": ["new", "tools", "thinking"],
  "Qwen3.5-4B": ["new", "tools", "thinking"],
  "Qwen3.5-9B": ["new", "tools", "thinking"],

  // Qwen 3
  "Qwen3-0.6B": ["mobile", "thinking"],
  "Qwen3-1.7B": ["mobile", "tools", "thinking"],
  "Qwen3-4B": ["tools", "thinking"],
  "Qwen3-8B": ["tools", "thinking"],

  // Other recent additions
  "LFM2.5-350M": ["new", "mobile"],
  "LFM2.5-1.2B-Instruct": ["new", "mobile"],
  "SmolLM3-3B": ["new", "thinking"],
  "gemma-4-E2B-it": ["new"],
  "gemma3-1b-it": ["mobile"],
  "MiniCPM5-2B": ["new"],
  "Ministral-3-3B-Instruct-2512-BF16": ["new"],
  "Ministral-3-3B-Reasoning-2512": ["new", "thinking"],
  "Phi-4-mini-instruct": ["new"],

  // Reasoning models
  "DeepSeek-R1-Distill-Qwen-7B": ["thinking"],
  "DeepSeek-R1-Distill-Llama-8B": ["thinking"],

  // Hermes models were trained on the same <tool_call> convention
  "Hermes-3-Llama-3.2-3B": ["tools"],
  "Hermes-3-Llama-3.1-8B": ["tools"],
};

/** Strip the quantization and "-MLC[-1k]" suffix from a full model ID. */
export function getBaseModelName(modelId: string): string {
  return modelId.replace(/-q\d+f\d+(?:_\d+)?-MLC(?:-1k)?$/, "");
}

export function getModelTags(baseModelName: string): ModelTag[] {
  return MODEL_TAGS[baseModelName] ?? [];
}

export function modelSupportsTools(modelId: string): boolean {
  return getModelTags(getBaseModelName(modelId)).includes("tools");
}

/**
 * Whether the reasoning phase can be switched off. WebLLM implements `enable_thinking: false`
 * by pre-filling an empty <think> block, which the Qwen 3 / 3.5 family (and BotPsy) understands.
 */
export function modelSupportsThinkingToggle(modelId: string): boolean {
  return /^(BotPsy|Qwen3(\.5)?)-/.test(modelId);
}
