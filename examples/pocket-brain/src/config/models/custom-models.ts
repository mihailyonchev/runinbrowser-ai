import { prebuiltAppConfig } from "runinbrowser-ai";
import type { ModelRecord } from "runinbrowser-ai";

/**
 * Models that are not part of WebLLM's prebuilt list.
 *
 * QVAC BotPsy-0.8B (Tether AI Research) is a fine-tune of Qwen3.5-0.8B, so it shares that model's
 * architecture. That lets us reuse the WebGPU library WebLLM already ships for Qwen3.5-0.8B and
 * only host the converted weights ourselves.
 */

export type CustomModelRecord = ModelRecord & {
  /** Family shown as the group heading in the model picker. */
  group: string;
  quantization_id: string;
};

/** Where the MLC-converted BotPsy weights live. Override to self-host or test another build. */
const BOTPSY_REPO_BASE: string =
  (import.meta.env.VITE_BOTPSY_REPO_BASE as string | undefined) ??
  "https://huggingface.co/insertmike";

const BOTPSY_QUANTIZATIONS = ["q4f16_1", "q4f32_1"] as const;

function buildBotPsyRecords(): CustomModelRecord[] {
  const records: CustomModelRecord[] = [];
  for (const quantization of BOTPSY_QUANTIZATIONS) {
    // Derive from the matching Qwen3.5-0.8B record so the model library, VRAM estimate and
    // runtime overrides stay in sync with whatever WebLLM version is installed.
    const base = prebuiltAppConfig.model_list.find(
      (m) => m.model_id === `Qwen3.5-0.8B-${quantization}-MLC`,
    );
    if (!base) continue;
    const modelId = `BotPsy-0.8B-${quantization}-MLC`;
    records.push({
      ...base,
      model: `${BOTPSY_REPO_BASE}/${modelId}`,
      model_id: modelId,
      group: "QVAC",
      quantization_id: quantization,
    });
  }
  return records;
}

export const customModels: CustomModelRecord[] = buildBotPsyRecords();

export const BOTPSY_DEFAULT_MODEL_ID = "BotPsy-0.8B-q4f16_1-MLC";
