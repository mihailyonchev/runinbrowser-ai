/**
 * Prompt-based tool calling.
 *
 * WebLLM only wires `tools` natively for a handful of Hermes models. Everything here works at the
 * prompt level instead, so it runs on any chat model that was trained on the common
 * `<tool_call>…</tool_call>` convention (Qwen 3 / 3.5, QVAC BotPsy, Hermes, …):
 *
 * 1. `buildToolsSystemPrompt` describes the tools in the system message.
 * 2. `parseToolCalls` extracts the calls the model emitted.
 * 3. `executeToolCalls` runs them and `formatToolResponses` feeds the results back as a user turn.
 */

/** Minimal JSON-schema shape used to describe tool parameters. */
export interface ToolParametersSchema {
  type: "object";
  properties: Record<string, { type?: string; description?: string; [key: string]: unknown }>;
  required?: string[];
  [key: string]: unknown;
}

export interface ToolDefinition {
  /** Function name the model calls. Use snake_case without spaces. */
  name: string;
  /** What the tool does and when to use it. The model only sees this text and the parameters. */
  description: string;
  /** JSON schema of the arguments object. */
  parameters: ToolParametersSchema;
  /** Runs the tool. Whatever it returns is serialized and handed back to the model. */
  execute: (args: Record<string, unknown>) => unknown;
}

export interface ToolCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

export interface ToolResult {
  id: string;
  name: string;
  /** Serialized result shown to the model. */
  output: string;
  isError: boolean;
}

const TOOL_CALL_BLOCK = /<tool_call>([\s\S]*?)(?:<\/tool_call>|$)/g;
const TOOL_RESPONSE_OPEN = "<tool_response>";
const TOOL_RESPONSE_CLOSE = "</tool_response>";

const TOOL_INSTRUCTIONS = `If you choose to call a function ONLY reply in the following format with NO suffix:

<tool_call>
<function=example_function_name>
<parameter=example_parameter_1>
value_1
</parameter>
<parameter=example_parameter_2>
This is the value for the second parameter
that can span
multiple lines
</parameter>
</function>
</tool_call>

<IMPORTANT>
Reminder:
- Function calls MUST follow the specified format: an inner <function=...></function> block must be nested within <tool_call></tool_call> XML tags
- Required parameters MUST be specified
- You may provide optional reasoning for your function call in natural language BEFORE the function call, but NOT after
- If there is no function call available, answer the question like normal with your current knowledge and do not tell the user about function calls
</IMPORTANT>`;

/**
 * Build the system message that advertises `tools` to the model.
 * Mirrors the Qwen 3.5 chat template, which QVAC BotPsy was trained on.
 */
export function buildToolsSystemPrompt(tools: ToolDefinition[], systemPrompt?: string): string {
  const definitions = tools
    .map((tool) =>
      JSON.stringify({
        type: "function",
        function: {
          name: tool.name,
          description: tool.description,
          parameters: tool.parameters,
        },
      }),
    )
    .join("\n");

  const base = `# Tools\n\nYou have access to the following functions:\n\n<tools>\n${definitions}\n</tools>\n\n${TOOL_INSTRUCTIONS}`;
  const extra = systemPrompt?.trim();
  return extra ? `${base}\n\n${extra}` : base;
}

function coerceArgument(raw: string, type: string | undefined): unknown {
  const value = raw.trim();
  if (type === "string") return value;
  if (type === "number" || type === "integer") {
    const parsed = Number(value);
    return Number.isNaN(parsed) ? value : parsed;
  }
  if (type === "boolean") {
    if (/^true$/i.test(value)) return true;
    if (/^false$/i.test(value)) return false;
    return value;
  }
  if (type === "object" || type === "array") {
    try {
      return JSON.parse(value) as unknown;
    } catch {
      return value;
    }
  }
  // Unknown type: keep JSON-looking literals as values, everything else as text.
  if (/^(-?\d+(\.\d+)?|true|false|null|[[{][\s\S]*[\]}])$/.test(value)) {
    try {
      return JSON.parse(value) as unknown;
    } catch {
      return value;
    }
  }
  return value;
}

function parseXmlCall(
  body: string,
  tools: ToolDefinition[] | undefined,
): Omit<ToolCall, "id"> | null {
  const fn = body.match(/<function=([^>\s]+)\s*>([\s\S]*?)(?:<\/function>|$)/);
  if (!fn) return null;
  const name = fn[1]!.trim();
  const schema = tools?.find((t) => t.name === name)?.parameters.properties ?? {};
  const args: Record<string, unknown> = {};
  const paramPattern = /<parameter=([^>\s]+)\s*>([\s\S]*?)(?:<\/parameter>|(?=<parameter=)|$)/g;
  for (const match of fn[2]!.matchAll(paramPattern)) {
    const key = match[1]!.trim();
    args[key] = coerceArgument(match[2] ?? "", schema[key]?.type);
  }
  return { name, arguments: args };
}

function parseJsonCall(body: string): Omit<ToolCall, "id"> | null {
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(body.slice(start, end + 1)) as {
      name?: unknown;
      arguments?: unknown;
      parameters?: unknown;
    };
    if (typeof parsed.name !== "string") return null;
    let args: unknown = parsed.arguments ?? parsed.parameters ?? {};
    if (typeof args === "string") {
      try {
        args = JSON.parse(args) as unknown;
      } catch {
        args = {};
      }
    }
    return {
      name: parsed.name,
      arguments: args && typeof args === "object" ? (args as Record<string, unknown>) : {},
    };
  } catch {
    return null;
  }
}

/**
 * Extract tool calls from raw model output.
 *
 * Understands both the Qwen 3.5 XML form (`<function=name><parameter=key>…`) and the
 * Hermes / Qwen 3 JSON form (`{"name": …, "arguments": …}`) inside `<tool_call>` tags.
 * Calls written inside a `<think>` block are ignored.
 *
 * @param text - Raw assistant output
 * @param tools - Optional tool list, used to coerce argument types from the schema
 * @returns `text` with the call blocks removed, plus the parsed `toolCalls`
 */
export function parseToolCalls(
  text: string,
  tools?: ToolDefinition[],
): { text: string; toolCalls: ToolCall[] } {
  const thinkEnd = text.lastIndexOf("</think>");
  const offset = thinkEnd === -1 ? 0 : thinkEnd + "</think>".length;
  const head = text.slice(0, offset);
  const tail = text.slice(offset);

  const toolCalls: ToolCall[] = [];
  for (const match of tail.matchAll(TOOL_CALL_BLOCK)) {
    const body = match[1] ?? "";
    const call = parseXmlCall(body, tools) ?? parseJsonCall(body);
    if (call) {
      toolCalls.push({ id: `call_${toolCalls.length}_${Date.now().toString(36)}`, ...call });
    }
  }

  return { text: (head + tail.replace(TOOL_CALL_BLOCK, "")).trim(), toolCalls };
}

/** Remove `<tool_call>` blocks (including one still being streamed) from model output. */
export function stripToolCalls(text: string): string {
  return text.replace(TOOL_CALL_BLOCK, "").trimEnd();
}

function serializeOutput(value: unknown): string {
  if (typeof value === "string") return value;
  if (value === undefined) return "null";
  try {
    return JSON.stringify(value) ?? "null";
  } catch {
    return "[unserializable result]";
  }
}

/**
 * Run each call against its tool. Never throws: failures (unknown tool, thrown error) come back
 * as error results so the model can read them and recover.
 */
export async function executeToolCalls(
  calls: ToolCall[],
  tools: ToolDefinition[],
): Promise<ToolResult[]> {
  return Promise.all(
    calls.map(async (call): Promise<ToolResult> => {
      const tool = tools.find((t) => t.name === call.name);
      if (!tool) {
        return {
          id: call.id,
          name: call.name,
          output: `Error: unknown function "${call.name}". Available functions: ${tools.map((t) => t.name).join(", ")}`,
          isError: true,
        };
      }
      try {
        const output = await tool.execute(call.arguments);
        return { id: call.id, name: call.name, output: serializeOutput(output), isError: false };
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        return { id: call.id, name: call.name, output: `Error: ${message}`, isError: true };
      }
    }),
  );
}

/** Format tool results as the user-turn content the model expects after a tool call. */
export function formatToolResponses(results: ToolResult[]): string {
  return results
    .map((r) => `${TOOL_RESPONSE_OPEN}\n${r.output}\n${TOOL_RESPONSE_CLOSE}`)
    .join("\n");
}
