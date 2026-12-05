/**
 * Tiny tokenizer for the one TypeScript snippet on the landing page. It only knows the handful
 * of token kinds that snippet uses, which keeps a full highlighting library out of the landing
 * bundle path.
 */

export type TokenKind = "plain" | "keyword" | "string" | "number" | "comment" | "function" | "type";

export interface Token {
  kind: TokenKind;
  text: string;
}

const KEYWORDS = new Set([
  "import",
  "from",
  "export",
  "function",
  "const",
  "return",
  "new",
  "type",
  "await",
  "async",
]);

const PATTERN =
  /(\/\/[^\n]*)|("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*')|(\b\d+(?:\.\d+)?\b)|([A-Za-z_$][\w$]*)|(\s+|[^\w\s])/g;

export function tokenize(code: string): Token[] {
  const tokens: Token[] = [];
  for (const match of code.matchAll(PATTERN)) {
    const [text, comment, string, number, word] = match;
    if (comment) tokens.push({ kind: "comment", text });
    else if (string) tokens.push({ kind: "string", text });
    else if (number) tokens.push({ kind: "number", text });
    else if (word) {
      const next = code[match.index + text.length];
      if (KEYWORDS.has(word) && next !== ":") tokens.push({ kind: "keyword", text });
      else if (/^[A-Z]/.test(word)) tokens.push({ kind: "type", text });
      else if (next === "(") tokens.push({ kind: "function", text });
      else tokens.push({ kind: "plain", text });
    } else tokens.push({ kind: "plain", text });
  }
  return tokens;
}
