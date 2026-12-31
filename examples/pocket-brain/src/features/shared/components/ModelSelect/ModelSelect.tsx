import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import styles from "./ModelSelect.module.css";
import {
  SpinnerIcon,
  CheckmarkIcon,
  CheckmarkSmallIcon,
  ChevronDownIcon,
  DownloadIcon,
  SearchIcon,
} from "~assets/icons";
import { RATINGS_DISCLAIMER, estimateDownloadMB, getModelRatings } from "~config/models/ratings";
import type { ModelRatings } from "~config/models/ratings";
import { getFamilyRank, getModelFamily } from "~config/models/families";
import {
  detectDevice,
  detectF16Support,
  getRecommendationReason,
  isLikelyTooLarge,
  recommendModels,
} from "~config/models/recommend";
import type { DeviceProfile } from "~config/models/recommend";

export type HierarchicalModelGroup = {
  id: string;
  label: string;
  models: Array<{
    id: string;
    name: string;
    tags?: string[] | undefined;
    quantizations: Array<{
      value: string;
      label: string;
      modelId: string;
      vramMB?: number | undefined;
    }>;
  }>;
};

export interface ModelSelectProps {
  hierarchicalGroups: readonly HierarchicalModelGroup[];
  modelIdMap?: Record<string, string>;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  cachedModelIds?: Set<string> | readonly string[];
  loadingCachedModels?: boolean;
  getCachedModels?: () => Promise<string[]>;
  compact?: boolean;
  variant?: "default" | "ghost";
  /**
   * Open a short popup of likely picks first, with the full picker one click away.
   * Defaults to on for the compact trigger (the composer) and off elsewhere.
   */
  quickPick?: boolean;
}

/** How many models the quick popup lists before "Browse all models". */
const QUICK_PICK_LIMIT = 6;

type Quantization = HierarchicalModelGroup["models"][number]["quantizations"][number];

/** One row in the picker: a model with the build that will be loaded when it is chosen. */
interface PickerModel {
  id: string;
  name: string;
  family: string;
  tags: string[];
  quantizations: Quantization[];
  build: Quantization;
  ratings: ModelRatings;
  downloadMB: number | undefined;
  isCached: boolean;
  isCurrent: boolean;
  tooLarge: boolean;
}

interface Section {
  id: string;
  label: string;
  note?: string;
  models: PickerModel[];
}

const TAG_LABELS: Record<string, string> = {
  new: "New",
  mobile: "Runs on phones",
  tools: "Tools",
  thinking: "Thinking",
};
const TAG_ORDER = ["new", "mobile", "tools", "thinking"];

const is1k = (modelId: string) => modelId.endsWith("-1k");
const needsF16 = (quantization: string) => quantization.includes("f16");

function formatSize(mb: number | undefined): string | null {
  if (mb === undefined) return null;
  if (mb < 950) return `${Math.round(mb / 10) * 10} MB`;
  return `${(mb / 1024).toFixed(1)} GB`;
}

/**
 * The build loaded when the user just picks a model: the one in use, else one already
 * downloaded, else the smallest 4-bit build the GPU supports.
 */
function pickBuild(
  quantizations: Quantization[],
  value: string,
  cached: Set<string>,
  supportsF16: boolean | undefined,
): Quantization | undefined {
  const current = quantizations.find((q) => q.modelId === value);
  if (current) return current;
  const downloaded = quantizations.find((q) => cached.has(q.modelId));
  if (downloaded) return downloaded;

  const usable = quantizations.filter(
    (q) => !is1k(q.modelId) && (supportsF16 !== false || !needsF16(q.value)),
  );
  const pool = usable.length > 0 ? usable : quantizations;
  return (
    pool.find((q) => q.value === "q4f16_1") ??
    pool.find((q) => q.value === "q4f32_1") ??
    [...pool].sort((a, b) => (a.vramMB ?? Infinity) - (b.vramMB ?? Infinity))[0]
  );
}

function Rating({ label, value }: { label: string; value: number }) {
  return (
    <span
      className={styles.rating}
      role="img"
      aria-label={`${label}: ${value} out of 5, estimated`}
      title={`${label} ${value}/5. ${RATINGS_DISCLAIMER}`}
    >
      <span className={styles.ratingLabel}>{label}</span>
      <span className={styles.pips} aria-hidden="true">
        {[1, 2, 3, 4, 5].map((step) => (
          <i
            key={step}
            className={
              value >= step ? styles.pipFull : value >= step - 0.5 ? styles.pipHalf : undefined
            }
          />
        ))}
      </span>
    </span>
  );
}

export function ModelSelect({
  hierarchicalGroups,
  modelIdMap,
  value,
  onChange,
  disabled = false,
  cachedModelIds,
  loadingCachedModels = false,
  getCachedModels,
  compact = false,
  variant = "default",
  quickPick = compact,
}: ModelSelectProps) {
  const [open, setOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const quickRef = useRef<HTMLDivElement>(null);
  const [fetchedCached, setFetchedCached] = useState<Set<string>>(new Set());
  const [searchTerm, setSearchTerm] = useState("");
  const [activeFilter, setActiveFilter] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [device, setDevice] = useState<DeviceProfile>(() => detectDevice());
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!getCachedModels || cachedModelIds) return;
    getCachedModels()
      .then((cached) => setFetchedCached(new Set(cached)))
      .catch((error) => console.error("Failed to fetch cached models:", error));
  }, [getCachedModels, cachedModelIds]);

  const cached = useMemo(
    () => (cachedModelIds ? new Set(cachedModelIds) : fetchedCached),
    [cachedModelIds, fetchedCached],
  );

  // Ask the GPU what it supports the first time the picker opens
  const f16Checked = useRef(false);
  useEffect(() => {
    if ((!open && !quickOpen) || f16Checked.current) return;
    f16Checked.current = true;
    void detectF16Support().then((supportsF16) => {
      setDevice({ ...detectDevice(), ...(supportsF16 !== undefined && { supportsF16 }) });
    });
  }, [open, quickOpen]);

  // Quick popup: close on outside press or Escape, and start with focus on the model in use
  useEffect(() => {
    if (!quickOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setQuickOpen(false);
    };
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setQuickOpen(false);
      rootRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown, true);
    const items = quickRef.current?.querySelectorAll<HTMLButtonElement>("[data-quick-item]");
    const current = quickRef.current?.querySelector<HTMLButtonElement>("[data-current]");
    (current ?? items?.[0])?.focus();
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown, true);
    };
  }, [quickOpen]);

  const allModels = useMemo(() => {
    const models: PickerModel[] = [];
    for (const group of hierarchicalGroups) {
      for (const model of group.models) {
        const build = pickBuild(model.quantizations, value, cached, device.supportsF16);
        if (!build) continue;
        const smallest = Math.min(...model.quantizations.map((q) => q.vramMB ?? Infinity));
        const ratings = getModelRatings(model.id, Number.isFinite(smallest) ? smallest : undefined);
        models.push({
          id: model.id,
          name: model.name,
          family: getModelFamily(model.id, group.label),
          tags: TAG_ORDER.filter((tag) => model.tags?.includes(tag)),
          quantizations: model.quantizations,
          build,
          ratings,
          downloadMB: estimateDownloadMB(model.id, build.value, ratings),
          isCached: cached.has(build.modelId),
          isCurrent: model.quantizations.some((q) => q.modelId === value),
          tooLarge: isLikelyTooLarge(device, build.vramMB),
        });
      }
    }
    return models;
  }, [hierarchicalGroups, value, cached, device]);

  const availableTags = useMemo(
    () => TAG_ORDER.filter((tag) => allModels.some((model) => model.tags.includes(tag))),
    [allModels],
  );

  const sections = useMemo<Section[]>(() => {
    const term = searchTerm.trim().toLowerCase();
    // Newest generation first, then small to large
    const generationRank = { current: 0, previous: 1, older: 2 };
    const bySize = (a: PickerModel, b: PickerModel) =>
      generationRank[a.ratings.generation] - generationRank[b.ratings.generation] ||
      a.ratings.paramsB - b.ratings.paramsB ||
      a.name.localeCompare(b.name);

    const matches = allModels.filter((model) => {
      if (activeFilter && !model.tags.includes(activeFilter)) return false;
      if (!term) return true;
      return [model.name, model.family, ...model.tags, ...model.quantizations.map((q) => q.modelId)]
        .join(" ")
        .toLowerCase()
        .includes(term);
    });

    const result: Section[] = [];
    const browsing = !term && !activeFilter;

    if (browsing) {
      const byId = new Map(allModels.map((model) => [model.id, model]));
      const recommended = recommendModels(device, (id) => byId.get(id)?.build.vramMB)
        .map((id) => byId.get(id))
        .filter((model): model is PickerModel => model !== undefined);
      if (recommended.length > 0) {
        result.push({
          id: "recommended",
          label: "Recommended for this device",
          note: getRecommendationReason(device),
          models: recommended,
        });
      }

      // Anything already listed as recommended is not repeated here
      const downloaded = allModels.filter(
        (model) =>
          !recommended.includes(model) && model.quantizations.some((q) => cached.has(q.modelId)),
      );
      if (downloaded.length > 0) {
        result.push({
          id: "downloaded",
          label: "On this device",
          note: "Already downloaded. These load in seconds and work offline.",
          models: downloaded.sort(bySize),
        });
      }
    }

    const families = new Map<string, PickerModel[]>();
    for (const model of matches) {
      const list = families.get(model.family) ?? [];
      list.push(model);
      families.set(model.family, list);
    }
    const ordered = [...families].sort(
      ([a], [b]) => getFamilyRank(a) - getFamilyRank(b) || a.localeCompare(b),
    );
    for (const [family, models] of ordered) {
      result.push({ id: `family:${family}`, label: family, models: models.sort(bySize) });
    }
    return result;
  }, [allModels, searchTerm, activeFilter, device, cached]);

  // The quick popup: the model in use, then recommendations, then anything already downloaded
  const quickModels = useMemo(() => {
    const byId = new Map(allModels.map((model) => [model.id, model]));
    const recommended = recommendModels(device, (id) => byId.get(id)?.build.vramMB)
      .map((id) => byId.get(id))
      .filter((model): model is PickerModel => model !== undefined);
    const downloaded = allModels.filter((model) =>
      model.quantizations.some((q) => cached.has(q.modelId)),
    );
    const ordered = [
      ...allModels.filter((model) => model.isCurrent),
      ...recommended,
      ...downloaded,
    ];
    return [...new Set(ordered)].slice(0, QUICK_PICK_LIMIT);
  }, [allModels, device, cached]);

  const rowKeys = useMemo(
    () => sections.flatMap((section) => section.models.map((model) => `${section.id}/${model.id}`)),
    [sections],
  );

  // Keep the highlighted row valid as the list changes
  const resolvedActiveKey = activeKey && rowKeys.includes(activeKey) ? activeKey : rowKeys[0];

  const handleOpenChange = useCallback((next: boolean) => {
    setOpen(next);
    if (next) {
      setSearchTerm("");
      setActiveFilter(null);
      setExpandedId(null);
      setActiveKey(null);
    }
  }, []);

  const choose = useCallback(
    (modelId: string) => {
      if (modelId !== value) onChange(modelId);
      setOpen(false);
      setQuickOpen(false);
    },
    [onChange, value],
  );

  const moveActive = (delta: number) => {
    if (rowKeys.length === 0) return;
    const index = resolvedActiveKey ? rowKeys.indexOf(resolvedActiveKey) : -1;
    const next = rowKeys[(index + delta + rowKeys.length) % rowKeys.length];
    if (!next) return;
    setActiveKey(next);
    requestAnimationFrame(() => {
      listRef.current
        ?.querySelector(`[data-row-key="${CSS.escape(next)}"]`)
        ?.scrollIntoView({ block: "nearest" });
    });
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveActive(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveActive(-1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      for (const section of sections) {
        const model = section.models.find((m) => `${section.id}/${m.id}` === resolvedActiveKey);
        if (model) {
          choose(model.build.modelId);
          return;
        }
      }
    }
  };

  const handleQuickKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const items = [
      ...(quickRef.current?.querySelectorAll<HTMLButtonElement>("[data-quick-item]") ?? []),
    ];
    if (items.length === 0) return;
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    const delta = event.key === "ArrowDown" ? 1 : -1;
    items[(index + delta + items.length) % items.length]?.focus();
  };

  const selectedLabel = modelIdMap?.[value] || value;
  const selectedIsCached = cached.has(value);

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <div className={styles.root} ref={rootRef}>
        <button
          type="button"
          disabled={disabled}
          className={`${styles.trigger} ${compact ? styles.triggerCompact : ""} ${variant === "ghost" ? styles.triggerGhost : ""}`}
          aria-label={`Model: ${selectedLabel}. Change model`}
          aria-haspopup="dialog"
          aria-expanded={quickPick ? quickOpen : open}
          onClick={() => {
            if (quickPick) setQuickOpen((previous) => !previous);
            else handleOpenChange(true);
          }}
        >
          <span className={styles.triggerValue}>
            <span className={styles.triggerLabel}>{selectedLabel}</span>
            {loadingCachedModels ? (
              <span className={styles.loadingSpinner} title="Checking downloaded models...">
                <SpinnerIcon className={styles.spinner} />
              </span>
            ) : (
              selectedIsCached && (
                <span className={styles.cachedBadge} title="Downloaded">
                  <CheckmarkIcon />
                </span>
              )
            )}
          </span>
          <span className={styles.icon}>
            <ChevronDownIcon />
          </span>
        </button>

        {quickOpen && (
          <>
            <div className={styles.quickBackdrop} aria-hidden="true" />
            <div
              ref={quickRef}
              className={styles.quick}
              role="dialog"
              aria-label="Switch model"
              onKeyDown={handleQuickKeyDown}
            >
              <div className={styles.quickHead}>Switch model</div>
              <div className={styles.quickList}>
                {quickModels.map((model) => {
                  const download = formatSize(model.downloadMB);
                  return (
                    <button
                      key={model.id}
                      type="button"
                      data-quick-item
                      data-current={model.isCurrent || undefined}
                      className={`${styles.quickItem} ${model.isCurrent ? styles.quickItemCurrent : ""}`}
                      onClick={() => choose(model.build.modelId)}
                    >
                      <span className={styles.rowInfo}>
                        <span className={styles.rowTitle}>
                          <span className={styles.rowName}>{model.name}</span>
                          {model.isCurrent && <span className={styles.current}>In use</span>}
                        </span>
                        <span className={styles.rowMeta}>
                          {model.isCached ? (
                            <span className={styles.metaReady}>
                              <CheckmarkSmallIcon />
                              Downloaded
                            </span>
                          ) : (
                            download && (
                              <span title="Approximate download size">
                                <DownloadIcon />~{download}
                              </span>
                            )
                          )}
                          {model.tags.includes("tools") && <span>Tools</span>}
                        </span>
                      </span>
                      <span className={styles.ratings}>
                        <Rating label="Intelligence" value={model.ratings.smarts} />
                        <Rating label="Speed" value={model.ratings.speed} />
                      </span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                data-quick-item
                className={styles.quickBrowse}
                onClick={() => {
                  setQuickOpen(false);
                  handleOpenChange(true);
                }}
              >
                <SearchIcon />
                <span>Browse all {allModels.length} models</span>
                <span className={styles.quickBrowseHint}>Search, filter and compare</span>
              </button>
            </div>
          </>
        )}
      </div>

      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.content} aria-describedby={undefined}>
          <Dialog.Title className={styles.srOnly}>Choose a model</Dialog.Title>

          <div className={styles.inputRow}>
            <SearchIcon />
            <input
              autoFocus
              type="text"
              role="combobox"
              aria-expanded="true"
              aria-controls="model-picker-list"
              aria-label="Search models"
              placeholder="Search models"
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.target.value);
                setActiveKey(null);
              }}
              onKeyDown={handleKeyDown}
              className={styles.input}
            />
            <kbd className={styles.esc}>Esc</kbd>
          </div>

          <div className={styles.filters} role="group" aria-label="Filter models">
            <button
              type="button"
              className={`${styles.chip} ${activeFilter === null ? styles.chipActive : ""}`}
              aria-pressed={activeFilter === null}
              onClick={() => setActiveFilter(null)}
            >
              All
            </button>
            {availableTags.map((tag) => (
              <button
                key={tag}
                type="button"
                className={`${styles.chip} ${activeFilter === tag ? styles.chipActive : ""}`}
                aria-pressed={activeFilter === tag}
                onClick={() => {
                  setActiveFilter(activeFilter === tag ? null : tag);
                  setActiveKey(null);
                }}
              >
                {TAG_LABELS[tag] ?? tag}
              </button>
            ))}
          </div>

          <div id="model-picker-list" ref={listRef} className={styles.list} role="listbox">
            {sections.length === 0 ? (
              <div className={styles.empty}>
                <strong>No models match</strong>
                <span>Try a different search or clear the filter.</span>
              </div>
            ) : (
              sections.map((section) => (
                <div key={section.id} role="group" aria-label={section.label}>
                  <div className={styles.sectionHead}>
                    <span className={styles.sectionLabel}>{section.label}</span>
                    {section.note && <span className={styles.sectionNote}>{section.note}</span>}
                  </div>

                  {section.models.map((model) => {
                    const rowKey = `${section.id}/${model.id}`;
                    const isActive = rowKey === resolvedActiveKey;
                    const isExpanded = expandedId === rowKey;
                    const download = formatSize(model.downloadMB);
                    const memory = formatSize(model.build.vramMB);

                    return (
                      <div
                        key={rowKey}
                        data-row-key={rowKey}
                        className={`${styles.row} ${isActive ? styles.rowActive : ""} ${model.isCurrent ? styles.rowCurrent : ""}`}
                        onMouseMove={() => {
                          if (!isActive) setActiveKey(rowKey);
                        }}
                      >
                        <button
                          type="button"
                          role="option"
                          aria-selected={model.isCurrent}
                          tabIndex={-1}
                          className={styles.rowMain}
                          onClick={() => choose(model.build.modelId)}
                        >
                          <span className={styles.rowInfo}>
                            <span className={styles.rowTitle}>
                              <span className={styles.rowName}>{model.name}</span>
                              {model.isCurrent && <span className={styles.current}>In use</span>}
                              {model.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className={`${styles.tag} ${tag === "new" ? styles.tagNew : ""}`}
                                >
                                  {TAG_LABELS[tag] ?? tag}
                                </span>
                              ))}
                            </span>
                            <span className={styles.rowMeta}>
                              <span>{model.family}</span>
                              {model.isCached ? (
                                <span className={styles.metaReady}>
                                  <CheckmarkSmallIcon />
                                  Downloaded
                                </span>
                              ) : (
                                download && (
                                  <span title="Approximate download size">
                                    <DownloadIcon />~{download}
                                  </span>
                                )
                              )}
                              {memory && (
                                <span
                                  className={model.tooLarge ? styles.metaWarn : undefined}
                                  title={
                                    model.tooLarge
                                      ? "This may be too large for this device"
                                      : "GPU memory needed while it runs"
                                  }
                                >
                                  {memory} memory
                                </span>
                              )}
                            </span>
                          </span>
                          <span className={styles.ratings}>
                            <Rating label="Intelligence" value={model.ratings.smarts} />
                            <Rating label="Speed" value={model.ratings.speed} />
                          </span>
                        </button>

                        {model.quantizations.length > 1 && (
                          <button
                            type="button"
                            tabIndex={-1}
                            className={styles.buildsToggle}
                            aria-expanded={isExpanded}
                            aria-label={`Other builds of ${model.name}`}
                            title="Other builds (advanced)"
                            onClick={() => setExpandedId(isExpanded ? null : rowKey)}
                          >
                            <ChevronDownIcon />
                          </button>
                        )}

                        {isExpanded && (
                          <div className={styles.builds}>
                            <span className={styles.buildsHint}>
                              Builds differ in compression. 4-bit (Q4) is the usual choice; F16
                              needs a GPU with 16-bit float support.
                            </span>
                            {model.quantizations.map((quant) => (
                              <button
                                key={quant.modelId}
                                type="button"
                                tabIndex={-1}
                                className={`${styles.build} ${quant.modelId === model.build.modelId ? styles.buildDefault : ""}`}
                                onClick={() => choose(quant.modelId)}
                              >
                                <span>
                                  {quant.value}
                                  {is1k(quant.modelId) ? " · 1k context" : ""}
                                </span>
                                <span className={styles.buildMeta}>
                                  {cached.has(quant.modelId) && <CheckmarkSmallIcon />}
                                  {formatSize(quant.vramMB)}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))
            )}
          </div>

          <div className={styles.footer}>
            <span className={styles.disclaimer}>
              Intelligence and Speed: {RATINGS_DISCLAIMER.charAt(0).toLowerCase()}
              {RATINGS_DISCLAIMER.slice(1)}
            </span>
            <span className={styles.keys}>
              <kbd>↑</kbd>
              <kbd>↓</kbd> move <kbd>↵</kbd> select
            </span>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default ModelSelect;
