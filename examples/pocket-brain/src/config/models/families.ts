/**
 * Friendly family names for the model picker.
 *
 * The catalog's own groups are derived from model IDs and are fragmented ("phi", "phi-1_5",
 * "Phi-4-mini-instruct" are three groups). This folds them into the names people recognise.
 */

/** First match wins. The order here is also the order families appear in the picker. */
const FAMILIES: Array<[string, RegExp]> = [
  ["QVAC", /^BotPsy/i],
  ["Qwen", /^Qwen/i],
  ["Gemma", /^gemma/i],
  ["Llama", /^Llama/i],
  ["Phi", /^phi/i],
  ["Mistral", /^(Mistral|Ministral)/i],
  ["DeepSeek", /^DeepSeek/i],
  ["SmolLM", /^SmolLM/i],
  ["Liquid LFM", /^LFM/i],
  ["Hermes", /Hermes/i],
];

export function getModelFamily(baseModel: string, fallbackGroup: string): string {
  for (const [family, pattern] of FAMILIES) {
    if (pattern.test(baseModel)) return family;
  }
  return fallbackGroup === "QVAC" ? fallbackGroup : "More models";
}

/** Sort position of a family: known families first in the order above, the rest last. */
export function getFamilyRank(family: string): number {
  const index = FAMILIES.findIndex(([name]) => name === family);
  return index === -1 ? FAMILIES.length : index;
}
