/**
 * Rough "Intelligence" and "Speed" ratings for the model picker, on a 1 to 5 scale in half steps.
 *
 * These are ESTIMATES, not benchmark results. They come from two facts only:
 *   1. how many parameters the model has (bigger models are generally more capable and slower)
 *   2. which generation it belongs to (newer training recipes get more out of the same size)
 *
 *   smarts = 1.9 + 0.75 * log2(paramsB) + generationBonus     (bonus: +0.5 current, 0 previous, -0.5 older)
 *   speed  = 4 - log2(paramsB)
 *
 * Both are rounded to the nearest half and clamped to 1..5, so the scale is relative to other
 * models that run in a browser, not to large cloud models. `paramsB` is billions of parameters.
 * The picker labels them as estimates. Do not add benchmark figures here unless they were looked
 * up, and then cite the source URL next to the number.
 */

export interface ModelRatings {
  /** 1 to 5 in half steps. */
  smarts: number;
  /** 1 to 5 in half steps. */
  speed: number;
  /** Billions of parameters used for the estimate. */
  paramsB: number;
  /** False when the parameter count was guessed from memory use instead of read from the name. */
  paramsKnown: boolean;
  generation: Generation;
}

export type Generation = "current" | "previous" | "older";

/** Parameter counts (billions) for models whose name does not state one. */
const PARAMS_B: Record<string, number> = {
  "Phi-4-mini-instruct": 3.8,
  "Phi-3.5-mini-instruct": 3.8,
  "Phi-3.5-vision-instruct": 4.2,
  "Phi-3-mini-4k-instruct": 3.8,
  "phi-2": 2.7,
  "phi-1_5": 1.4,
  "stablelm-2-zephyr-1_6b": 1.6,
};

/**
 * Models whose name states an "effective" size that does not match the weights on disk, so a
 * download size cannot be estimated from it.
 */
const DOWNLOAD_SIZE_UNKNOWN = new Set(["gemma-4-E2B-it"]);

/** First match wins. Anything unmatched counts as "previous". */
const GENERATIONS: Array<[RegExp, Generation]> = [
  // Released in 2025 or later
  [
    /^(BotPsy|Qwen3\.5|Qwen3-|gemma-4|gemma3|LFM2\.5|SmolLM3|Ministral-3|Phi-4|MiniCPM5|DeepSeek-R1)/,
    "current",
  ],
  // Two or more generations behind their family's latest release
  [
    /^(Llama-2|Llama-3-|phi-1|phi-2|Phi-3-mini|TinyLlama|RedPajama|Mistral-7B|gemma-2b|Qwen2-|stablelm|Hermes-2|OpenHermes|NeuralHermes|WizardMath)/,
    "older",
  ],
];

const GENERATION_BONUS: Record<Generation, number> = { current: 0.5, previous: 0, older: -0.5 };

function getGeneration(baseModel: string): Generation {
  for (const [pattern, generation] of GENERATIONS) {
    if (pattern.test(baseModel)) return generation;
  }
  return "previous";
}

/** Read "0.8B", "135M", "7b" or "1_6b" out of a model name. */
function parseParamsFromName(baseModel: string): number | undefined {
  const matches = [...baseModel.matchAll(/(?:^|[-_])E?(\d+(?:[._]\d+)?)([BbMm])(?=$|[-_])/g)];
  const match = matches[0];
  if (!match?.[1] || !match[2]) return undefined;
  const value = parseFloat(match[1].replace("_", "."));
  if (!Number.isFinite(value) || value <= 0) return undefined;
  return match[2].toLowerCase() === "m" ? value / 1000 : value;
}

const roundHalf = (value: number) => Math.min(5, Math.max(1, Math.round(value * 2) / 2));

/**
 * @param baseModel model ID without quantization and "-MLC" suffix
 * @param smallestVramMB memory needed by the model's smallest build, used only as a fallback
 */
export function getModelRatings(baseModel: string, smallestVramMB?: number): ModelRatings {
  const fromName = PARAMS_B[baseModel] ?? parseParamsFromName(baseModel);
  // Fallback: a 4-bit build needs very roughly 0.4 GB of overhead plus 0.75 GB per billion parameters
  const paramsB = fromName ?? (smallestVramMB ? Math.max(0.1, (smallestVramMB - 400) / 750) : 1);
  const generation = getGeneration(baseModel);

  return {
    smarts: roundHalf(1.9 + 0.75 * Math.log2(paramsB) + GENERATION_BONUS[generation]),
    speed: roundHalf(4 - Math.log2(paramsB)),
    paramsB,
    paramsKnown: fromName !== undefined,
    generation,
  };
}

/** Bytes stored per weight for each quantization scheme, including a little overhead. */
function bytesPerParam(quantization: string): number | undefined {
  if (/^q4/.test(quantization)) return 0.56;
  if (/^q3/.test(quantization)) return 0.45;
  if (/^q0f16/.test(quantization)) return 2;
  if (/^q0f32/.test(quantization)) return 4;
  return undefined;
}

/**
 * Approximate download size in MB, from parameter count and quantization.
 * Returns undefined when it cannot be estimated with any confidence.
 */
export function estimateDownloadMB(
  baseModel: string,
  quantization: string,
  ratings: ModelRatings,
): number | undefined {
  if (!ratings.paramsKnown || DOWNLOAD_SIZE_UNKNOWN.has(baseModel)) return undefined;
  const perParam = bytesPerParam(quantization);
  if (perParam === undefined) return undefined;
  return ratings.paramsB * perParam * 1000;
}

export const RATINGS_DISCLAIMER =
  "Our estimate, based on model size and generation. Not a benchmark.";
