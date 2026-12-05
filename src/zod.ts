/**
 * Zod bridge for structured outputs.
 *
 * Separate entry point (`runinbrowser-ai/zod`) so the core library does not
 * depend on Zod; install `zod` (v4+) to use it.
 */
import * as z from "zod";
import type { StandardSchemaV1, StructuredSchema } from "./core/structured";

/**
 * Wrap a Zod v4 schema for use with `useCompletion` / `generateStructured`.
 *
 * The result carries both the Zod validator (for parsing and TypeScript
 * inference) and a derived JSON schema (to grammar-constrain generation so
 * the model can only emit conforming JSON).
 *
 * @example
 * ```ts
 * import { z } from "zod";
 * import { zodSchema } from "runinbrowser-ai/zod";
 *
 * const Recipe = z.object({ name: z.string(), steps: z.array(z.string()) });
 * const schema = zodSchema(Recipe);
 * ```
 */
export function zodSchema<T extends z.ZodType>(schema: T): StructuredSchema<z.output<T>> {
  if (typeof z.toJSONSchema !== "function") {
    throw new Error(
      "zodSchema() requires Zod v4+ (z.toJSONSchema is missing). " +
        "Upgrade zod, or pass a plain `jsonSchema` object instead.",
    );
  }

  const jsonSchema = z.toJSONSchema(schema, { io: "output" }) as Record<string, unknown>;

  return {
    "~standard": schema["~standard"] as StandardSchemaV1<unknown, z.output<T>>["~standard"],
    jsonSchema,
  };
}
