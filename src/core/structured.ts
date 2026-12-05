import type { Engine } from "./engine";
import { EngineNotReadyError } from "./engine";
import type { InputMessage } from "./streamChat";
import type { GenerationOptions } from "./types";
import { log } from "./logger";

/**
 * Minimal copy of the Standard Schema v1 interface (https://standardschema.dev).
 * Implemented by Zod 3.24+/4, Valibot, ArkType and others, so any of those
 * validators can be passed as a `schema` without this library depending on them.
 */
export interface StandardSchemaV1<Input = unknown, Output = Input> {
  readonly "~standard": {
    readonly version: 1;
    readonly vendor: string;
    readonly validate: (
      value: unknown,
    ) => StandardSchemaResult<Output> | Promise<StandardSchemaResult<Output>>;
    readonly types?: { readonly input: Input; readonly output: Output } | undefined;
  };
}

export interface StandardSchemaIssue {
  readonly message: string;
  readonly path?: ReadonlyArray<PropertyKey | { readonly key: PropertyKey }> | undefined;
}

export type StandardSchemaResult<Output> =
  | { readonly value: Output; readonly issues?: undefined }
  | { readonly issues: ReadonlyArray<StandardSchemaIssue> };

/**
 * A validator plus an optional JSON schema.
 *
 * The validator (Standard Schema) is used to check and type the model output.
 * The JSON schema, when present, is additionally sent to the engine to
 * grammar-constrain generation so the model can only emit conforming JSON.
 *
 * Use the `zodSchema()` helper from `runinbrowser-ai/zod` to build one from a
 * Zod v4 schema with the JSON schema derived automatically.
 */
export type StructuredSchema<T = unknown> = StandardSchemaV1<unknown, T> & {
  jsonSchema?: Record<string, unknown>;
};

/** Infer the validated output type carried by a StructuredSchema. */
export type InferSchemaOutput<S> = S extends StandardSchemaV1<unknown, infer O> ? O : unknown;

/**
 * Error thrown when the model output cannot be parsed as JSON or fails
 * schema validation after all retries.
 */
export class StructuredOutputError extends Error {
  code = "STRUCTURED_OUTPUT_FAILED";
  /** The raw text produced by the model. */
  readonly rawText: string;
  /** Validation issues, when the failure came from schema validation. */
  readonly issues?: ReadonlyArray<StandardSchemaIssue>;

  constructor(message: string, rawText: string, issues?: ReadonlyArray<StandardSchemaIssue>) {
    super(message);
    this.name = "StructuredOutputError";
    this.rawText = rawText;
    if (issues) {
      this.issues = issues;
    }
  }
}

/**
 * Parse JSON out of raw model text. Grammar-constrained outputs parse
 * directly; unconstrained models sometimes wrap JSON in code fences or prose,
 * so fall back to extracting the fenced block or outermost JSON literal.
 */
function extractJson(text: string): unknown {
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    // fall through to extraction attempts
  }

  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fence?.[1]) {
    try {
      return JSON.parse(fence[1].trim());
    } catch {
      // fall through
    }
  }

  const start = trimmed.search(/[[{]/);
  if (start !== -1) {
    const lastBrace = Math.max(trimmed.lastIndexOf("}"), trimmed.lastIndexOf("]"));
    if (lastBrace > start) {
      try {
        return JSON.parse(trimmed.slice(start, lastBrace + 1));
      } catch {
        // fall through
      }
    }
  }

  throw new StructuredOutputError("Model output is not valid JSON", text);
}

export interface GenerateStructuredOptions<S extends StructuredSchema | undefined>
  extends GenerationOptions {
  /**
   * Validator for the model output. Any Standard Schema (Zod, Valibot,
   * ArkType, ...) works. If it carries a `jsonSchema` (e.g. built with
   * `zodSchema()` from `runinbrowser-ai/zod`), generation is additionally
   * grammar-constrained to that schema.
   */
  schema?: S;
  /**
   * JSON schema used to grammar-constrain generation. Overrides
   * `schema.jsonSchema` when both are provided. Output is NOT validated
   * against this unless a `schema` validator is also given.
   */
  jsonSchema?: Record<string, unknown>;
  /**
   * How many times to regenerate when the output fails to parse or validate.
   * Engine errors (including aborts) are never retried. Default: 1.
   */
  maxRetries?: number;
}

/**
 * Generate a structured (JSON) completion and return it as a parsed,
 * optionally validated and typed, JavaScript value.
 *
 * @example
 * ```ts
 * import { zodSchema } from "runinbrowser-ai/zod";
 * import { z } from "zod";
 *
 * const Recipe = z.object({ name: z.string(), steps: z.array(z.string()) });
 * const recipe = await generateStructured(engine, "A pancake recipe", {
 *   schema: zodSchema(Recipe),
 * });
 * // recipe: { name: string; steps: string[] }
 * ```
 */
export async function generateStructured<S extends StructuredSchema>(
  engine: Engine,
  input: InputMessage[] | InputMessage | string,
  options: GenerateStructuredOptions<S> & { schema: S },
): Promise<InferSchemaOutput<S>>;
export async function generateStructured(
  engine: Engine,
  input: InputMessage[] | InputMessage | string,
  options?: GenerateStructuredOptions<undefined>,
): Promise<unknown>;
export async function generateStructured(
  engine: Engine,
  input: InputMessage[] | InputMessage | string,
  options: GenerateStructuredOptions<StructuredSchema | undefined> = {},
): Promise<unknown> {
  const { schema, jsonSchema, maxRetries = 1, ...generation } = options;

  if (!engine?.isReady) {
    throw new EngineNotReadyError();
  }

  const resolvedJsonSchema = jsonSchema ?? schema?.jsonSchema;
  const engineOptions: Record<string, unknown> = {
    ...generation,
    response_format: {
      type: "json_object",
      ...(resolvedJsonSchema ? { schema: JSON.stringify(resolvedJsonSchema) } : {}),
    },
  };

  let lastError: StructuredOutputError | null = null;
  const attempts = 1 + Math.max(0, maxRetries);

  for (let attempt = 0; attempt < attempts; attempt++) {
    // Engine errors (not ready, aborted, GPU failures) propagate immediately;
    // only parse/validation failures below are retried.
    const completion = await engine.generateText(input, engineOptions);
    const rawText = completion?.choices?.[0]?.message?.content ?? "";

    try {
      const parsed = extractJson(rawText);

      if (!schema) {
        return parsed;
      }

      const result = await schema["~standard"].validate(parsed);
      if (result.issues) {
        const detail = result.issues.map((i) => i.message).join("; ");
        throw new StructuredOutputError(
          `Model output failed schema validation: ${detail}`,
          rawText,
          result.issues,
        );
      }
      return result.value;
    } catch (e) {
      lastError =
        e instanceof StructuredOutputError
          ? e
          : new StructuredOutputError((e as Error)?.message ?? "Unknown error", rawText);
      if (attempt < attempts - 1) {
        log("[structured] Output failed to parse/validate, retrying:", lastError.message);
      }
    }
  }

  throw lastError ?? new StructuredOutputError("Structured generation produced no output", "");
}
