import { useCallback, useEffect, useRef, useState } from "react";
import type { Engine } from "../core/engine";
import type { InputMessage } from "../core/streamChat";
import type { GenerationOptions } from "../core/types";
import { generateStructured } from "../core/structured";
import type {
  GenerateStructuredOptions,
  InferSchemaOutput,
  StructuredSchema,
} from "../core/structured";
import { log } from "../core/logger";

export interface UseCompletionOptions<S extends StructuredSchema | undefined = undefined> {
  engine: Engine;
  /**
   * Validator for the model output (any Standard Schema: Zod, Valibot, ...).
   * Build one with `zodSchema()` from `runinbrowser-ai/zod` to also
   * grammar-constrain generation and infer the result type.
   */
  schema?: S;
  /**
   * Plain JSON schema to grammar-constrain generation without a validator.
   * Overrides `schema.jsonSchema` when both are provided.
   */
  jsonSchema?: Record<string, unknown>;
  /** System message prepended to every completion. */
  systemPrompt?: string;
  /** Default generation options (temperature, max_tokens, ...). */
  generationOptions?: GenerationOptions;
  /** Regeneration attempts when output fails to parse/validate. Default: 1. */
  maxRetries?: number;
  /** Called when a completion fails (after retries). */
  onError?: (error: Error) => void;
}

export interface UseCompletionReturn<T> {
  /**
   * Run a completion for the given prompt. Resolves with the parsed result,
   * or null if the completion failed or was stopped.
   */
  complete: (prompt: string, options?: GenerationOptions) => Promise<T | null>;
  /** Result of the most recent successful completion. */
  data: T | null;
  /** Error from the most recent failed completion, if any. */
  error: Error | null;
  /** True while a completion is in flight. */
  isGenerating: boolean;
  /** Interrupt the in-flight completion. */
  stop: () => void;
  /** Clear `data` and `error`. */
  reset: () => void;
}

/**
 * Generate structured (JSON) completions with parsed, typed results.
 *
 * @example
 * ```tsx
 * import { useCompletion } from "runinbrowser-ai";
 * import { zodSchema } from "runinbrowser-ai/zod";
 * import { z } from "zod";
 *
 * const Recipe = z.object({
 *   name: z.string(),
 *   ingredients: z.array(z.string()),
 * });
 *
 * const { complete, data, isGenerating } = useCompletion({
 *   engine,
 *   schema: zodSchema(Recipe),
 * });
 *
 * await complete("Give me a pancake recipe");
 * // data: { name: string; ingredients: string[] } | null
 * ```
 */
export function useCompletion<S extends StructuredSchema>(
  options: UseCompletionOptions<S> & { schema: S },
): UseCompletionReturn<InferSchemaOutput<S>>;
export function useCompletion(options: UseCompletionOptions): UseCompletionReturn<unknown>;
export function useCompletion(
  options: UseCompletionOptions<StructuredSchema | undefined>,
): UseCompletionReturn<unknown> {
  const { engine, schema, jsonSchema, systemPrompt, generationOptions, maxRetries, onError } =
    options;

  const [data, setData] = useState<unknown>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  // Distinguishes the live request from stale/stopped ones so late results
  // never overwrite newer state.
  const generationIdRef = useRef(0);
  const inFlightRef = useRef(false);

  useEffect(() => {
    return () => {
      // Invalidate any in-flight completion on unmount.
      generationIdRef.current++;
    };
  }, []);

  const complete = useCallback(
    async (prompt: string, callOptions?: GenerationOptions): Promise<unknown> => {
      const text = (prompt ?? "").trim();
      if (!text || inFlightRef.current) return null;
      if (!engine?.isReady) return null;

      const generationId = ++generationIdRef.current;
      inFlightRef.current = true;
      setIsGenerating(true);
      setError(null);

      const input: InputMessage[] = [
        ...(systemPrompt ? [{ role: "system" as const, content: systemPrompt }] : []),
        { role: "user" as const, content: text },
      ];

      try {
        const baseOptions: GenerateStructuredOptions<undefined> = {
          ...(generationOptions ?? {}),
          ...(callOptions ?? {}),
          ...(jsonSchema ? { jsonSchema } : {}),
          ...(typeof maxRetries === "number" ? { maxRetries } : {}),
        };
        const result = schema
          ? await generateStructured(engine, input, { ...baseOptions, schema })
          : await generateStructured(engine, input, baseOptions);

        if (generationIdRef.current !== generationId) return null;
        setData(result);
        return result;
      } catch (e) {
        const err = e as Error;
        if (generationIdRef.current !== generationId) return null;

        const msg = err?.message?.toLowerCase?.() ?? "";
        const wasStopped =
          msg.includes("abort") || msg.includes("aborted") || msg.includes("interrupt");
        if (!wasStopped) {
          setError(err);
          onError?.(err);
        }
        return null;
      } finally {
        if (generationIdRef.current === generationId) {
          inFlightRef.current = false;
          setIsGenerating(false);
        }
      }
    },
    [engine, schema, jsonSchema, systemPrompt, generationOptions, maxRetries, onError],
  );

  const stop = useCallback(() => {
    generationIdRef.current++;
    inFlightRef.current = false;
    setIsGenerating(false);
    void engine?.interruptGenerate().catch((e) => {
      log.error("Error interrupting generation:", e);
    });
  }, [engine]);

  const reset = useCallback(() => {
    setData(null);
    setError(null);
  }, []);

  return { complete, data, error, isGenerating, stop, reset };
}
