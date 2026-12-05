/**
 * Small arithmetic evaluator for the `calculate` tool.
 * A hand-written recursive-descent parser, so model-written input is never passed to eval().
 *
 * Supports: + - * / % ^ (also **), parentheses, unary minus, percentages ("18%"),
 * constants (pi, e) and common functions (sqrt, abs, round, floor, ceil, sin, cos, tan,
 * log, ln, exp, min, max, pow).
 */

const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  sqrt: Math.sqrt,
  abs: Math.abs,
  round: (x, digits = 0) => {
    const factor = 10 ** digits;
    return Math.round(x * factor) / factor;
  },
  floor: Math.floor,
  ceil: Math.ceil,
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  log: Math.log10,
  log10: Math.log10,
  log2: Math.log2,
  ln: Math.log,
  exp: Math.exp,
  min: Math.min,
  max: Math.max,
  pow: Math.pow,
};

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
};

export function evaluateExpression(expression: string): number {
  // Normalize what small models commonly write: thousands separators, unicode operators
  const src = expression
    .replace(/(\d),(?=\d{3}(\D|$))/g, "$1")
    .replace(/[×x](?=\s*[\d(])/g, "*")
    .replace(/÷/g, "/")
    .replace(/[−–]/g, "-")
    .replace(/\*\*/g, "^")
    .replace(/[$€£]/g, "");
  let pos = 0;

  const skipSpaces = () => {
    while (pos < src.length && /\s/.test(src[pos]!)) pos++;
  };
  const peek = () => {
    skipSpaces();
    return src[pos];
  };
  const take = (char: string) => {
    if (peek() === char) {
      pos++;
      return true;
    }
    return false;
  };

  const parseExpression = (): number => {
    let value = parseTerm();
    for (;;) {
      if (take("+")) value += parseTerm();
      else if (take("-")) value -= parseTerm();
      else return value;
    }
  };

  const parseTerm = (): number => {
    let value = parseUnary();
    for (;;) {
      if (take("*")) value *= parseUnary();
      else if (take("/")) value /= parseUnary();
      else if (take("%")) value %= parseUnary();
      else return value;
    }
  };

  const parseUnary = (): number => {
    if (take("-")) return -parseUnary();
    if (take("+")) return parseUnary();
    return parsePower();
  };

  const parsePower = (): number => {
    const base = parsePrimary();
    // Right-associative; the exponent may carry its own sign (2^-3)
    return take("^") ? base ** parseUnary() : base;
  };

  const parsePrimary = (): number => {
    const char = peek();
    if (char === undefined) throw new Error("Unexpected end of expression");

    if (take("(")) {
      const value = parseExpression();
      if (!take(")")) throw new Error("Missing closing parenthesis");
      return value;
    }

    const numberMatch = /^\d*\.?\d+(?:[eE][+-]?\d+)?/.exec(src.slice(pos));
    if (numberMatch) {
      pos += numberMatch[0].length;
      let value = parseFloat(numberMatch[0]);
      // "18%" means 0.18, but "10 % 3" is modulo: treat % as percent only when no operand follows
      if (src[pos] === "%" && !/^\s*[\d.(a-zA-Z]/.test(src.slice(pos + 1))) {
        pos++;
        value /= 100;
      }
      return value;
    }

    const identMatch = /^[a-zA-Z_][a-zA-Z0-9_]*/.exec(src.slice(pos));
    if (identMatch) {
      const name = identMatch[0].toLowerCase();
      pos += identMatch[0].length;
      if (take("(")) {
        const fn = FUNCTIONS[name];
        if (!fn) throw new Error(`Unknown function "${name}"`);
        const args: number[] = [];
        if (!take(")")) {
          do {
            args.push(parseExpression());
          } while (take(","));
          if (!take(")")) throw new Error("Missing closing parenthesis");
        }
        return fn(...args);
      }
      const constant = CONSTANTS[name];
      if (constant === undefined) throw new Error(`Unknown name "${name}"`);
      return constant;
    }

    throw new Error(`Unexpected character "${char}"`);
  };

  const result = parseExpression();
  skipSpaces();
  if (pos < src.length) throw new Error(`Unexpected character "${src[pos]}"`);
  if (!Number.isFinite(result)) throw new Error("Result is not a finite number");
  // Trim floating point noise (0.1 + 0.2 -> 0.3)
  return parseFloat(result.toPrecision(12));
}
