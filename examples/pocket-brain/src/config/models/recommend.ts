/**
 * Picks a few models that should run well on the current device.
 *
 * Browsers reveal little about hardware, so this stays deliberately simple: work out a memory
 * budget from what is detectable, then take the first models from a short preference list whose
 * default build fits in it.
 */

export interface DeviceProfile {
  isMobile: boolean;
  /** navigator.deviceMemory in GB. Chromium only, and capped at 8 by the browser. */
  memoryGB?: number;
  /** Whether the GPU supports 16-bit floats (smaller, faster builds). Undefined until checked. */
  supportsF16?: boolean;
}

interface NavigatorWithMemory extends Navigator {
  deviceMemory?: number;
}

export function detectDevice(): DeviceProfile {
  const nav = navigator as NavigatorWithMemory;
  const isMobile =
    /Android|iPhone|iPad|iPod|Mobile/i.test(nav.userAgent) ||
    (window.matchMedia("(pointer: coarse)").matches && window.innerWidth < 820);
  return {
    isMobile,
    ...(nav.deviceMemory !== undefined && { memoryGB: nav.deviceMemory }),
  };
}

/** Asks the GPU adapter whether it supports 16-bit floats. Resolves undefined if it cannot tell. */
export async function detectF16Support(): Promise<boolean | undefined> {
  try {
    if (!("gpu" in navigator)) return undefined;
    const adapter = await navigator.gpu.requestAdapter();
    return adapter ? adapter.features.has("shader-f16") : undefined;
  } catch {
    return undefined;
  }
}

export type DeviceTier = "phone" | "light" | "desktop";

export function getDeviceTier(device: DeviceProfile): DeviceTier {
  if (device.isMobile) return "phone";
  if (device.memoryGB !== undefined && device.memoryGB <= 4) return "light";
  return "desktop";
}

/** GPU memory (MB) a recommended model may need on each tier. */
const RECOMMEND_BUDGET_MB: Record<DeviceTier, number> = {
  phone: 2000,
  light: 2600,
  desktop: 4800,
};

/** Above this (MB), a model gets a "may be too large" warning on each tier. */
const WARN_ABOVE_MB: Record<DeviceTier, number> = {
  phone: 3000,
  light: 4000,
  desktop: 8000,
};

/** In order of preference. The first three that fit the budget are recommended. */
const PREFERENCE: Record<DeviceTier, string[]> = {
  phone: ["BotPsy-0.8B", "gemma3-1b-it", "LFM2.5-1.2B-Instruct", "Qwen3.5-0.8B", "LFM2.5-350M"],
  light: ["BotPsy-0.8B", "Qwen3.5-2B", "gemma3-1b-it", "LFM2.5-1.2B-Instruct", "Qwen3.5-0.8B"],
  desktop: ["BotPsy-0.8B", "Qwen3.5-4B", "Qwen3.5-2B", "Phi-4-mini-instruct", "Qwen3.5-0.8B"],
};

const TIER_REASON: Record<DeviceTier, string> = {
  phone: "Small models that fit a phone's memory and answer quickly.",
  light: "This device reports limited memory, so these stay under about 2.5 GB.",
  desktop: "A fast starter and stronger models that fit a typical laptop GPU.",
};

export function getRecommendationReason(device: DeviceProfile): string {
  return TIER_REASON[getDeviceTier(device)];
}

/**
 * @param vramOf returns the memory (MB) the model's default build needs, or undefined if the
 *               model is not in the catalog
 */
export function recommendModels(
  device: DeviceProfile,
  vramOf: (baseModel: string) => number | undefined,
  count = 3,
): string[] {
  const tier = getDeviceTier(device);
  const budget = RECOMMEND_BUDGET_MB[tier];
  const picks: string[] = [];
  for (const baseModel of PREFERENCE[tier]) {
    const vram = vramOf(baseModel);
    if (vram !== undefined && vram <= budget) picks.push(baseModel);
    if (picks.length === count) break;
  }
  return picks;
}

export function isLikelyTooLarge(device: DeviceProfile, vramMB: number | undefined): boolean {
  return vramMB !== undefined && vramMB > WARN_ABOVE_MB[getDeviceTier(device)];
}
