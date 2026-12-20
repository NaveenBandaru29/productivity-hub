import { minorDigits } from "./money";
import { maxMinor } from "./records";

/** An exact fraction; d is always positive. */
type Ratio = { n: bigint; d: bigint };
type Token = { kind: "num"; value: Ratio } | { kind: "op"; value: string };

export type Evaluation =
  | { ok: true; minor: number }
  | { ok: false; error: string };

const malformed = "Check the amount: use numbers, + − × ÷ and brackets.";

function gcd(a: bigint, b: bigint): bigint {
  a = a < 0n ? -a : a;
  while (b) [a, b] = [b, a % b];
  return a || 1n;
}
function ratio(n: bigint, d: bigint): Ratio {
  if (d < 0n) [n, d] = [-n, -d];
  const g = gcd(n, d);
  return { n: n / g, d: d / g };
}
const add = (a: Ratio, b: Ratio) => ratio(a.n * b.d + b.n * a.d, a.d * b.d);
const sub = (a: Ratio, b: Ratio) => ratio(a.n * b.d - b.n * a.d, a.d * b.d);
const mul = (a: Ratio, b: Ratio) => ratio(a.n * b.n, a.d * b.d);
function div(a: Ratio, b: Ratio) {
  if (b.n === 0n) throw new CalcError("Can't divide by zero.");
  return ratio(a.n * b.d, a.d * b.n);
}

class CalcError extends Error {}

function tokenize(input: string): Token[] {
  const text = input
    .replace(/[×xX]/g, "*")
    .replace(/÷/g, "/")
    .replace(/[−–]/g, "-")
    .replace(/\s+/g, "");
  const tokens: Token[] = [];
  let i = 0;
  while (i < text.length) {
    const ch = text[i];
    if ("+-*/()".includes(ch)) {
      tokens.push({ kind: "op", value: ch });
      i++;
      continue;
    }
    // A number: digits with optional grouping commas and one decimal point.
    const match = /^(\d[\d,]*)?(\.\d*)?/.exec(text.slice(i));
    const raw = match?.[0] ?? "";
    if (!raw || raw === ".") throw new CalcError(malformed);
    const [whole, fraction = ""] = raw.replace(/,/g, "").split(".");
    const digits = fraction;
    tokens.push({
      kind: "num",
      value: ratio(BigInt((whole || "0") + digits), 10n ** BigInt(digits.length)),
    });
    i += raw.length;
  }
  return tokens;
}

function parse(tokens: Token[]): Ratio {
  let pos = 0;
  const peek = () => tokens[pos];
  const isOp = (value: string) => {
    const t = peek();
    return t?.kind === "op" && t.value === value;
  };
  function expr(): Ratio {
    let left = term();
    while (isOp("+") || isOp("-")) {
      const op = tokens[pos++].value;
      const right = term();
      left = op === "+" ? add(left, right) : sub(left, right);
    }
    return left;
  }
  function term(): Ratio {
    let left = factor();
    while (isOp("*") || isOp("/")) {
      const op = tokens[pos++].value;
      const right = factor();
      left = op === "*" ? mul(left, right) : div(left, right);
    }
    return left;
  }
  function factor(): Ratio {
    const t = tokens[pos++];
    if (!t) throw new CalcError(malformed);
    if (t.kind === "num") return t.value;
    if (t.value === "-") return mul(ratio(-1n, 1n), factor());
    if (t.value === "+") return factor();
    if (t.value === "(") {
      const inner = expr();
      if (!isOp(")")) throw new CalcError(malformed);
      pos++;
      return inner;
    }
    throw new CalcError(malformed);
  }
  const result = expr();
  if (pos !== tokens.length) throw new CalcError(malformed);
  return result;
}

/**
 * Evaluates a typed sum with exact rational arithmetic, then converts to minor
 * units once, rounding half-up. Results of zero or less and above the maximum
 * are rejected with a message.
 */
export function evaluate(expr: string, currency: string): Evaluation {
  if (!expr.trim()) return { ok: false, error: "Enter an amount." };
  try {
    const value = parse(tokenize(expr));
    if (value.n <= 0n) return { ok: false, error: "Amount must be more than zero." };
    const scale = 10n ** BigInt(minorDigits(currency));
    const minor = (2n * value.n * scale + value.d) / (2n * value.d);
    if (minor <= 0n) return { ok: false, error: "Amount must be more than zero." };
    if (minor > BigInt(maxMinor))
      return { ok: false, error: "Amount is above the maximum for one transaction." };
    return { ok: true, minor: Number(minor) };
  } catch (error) {
    if (error instanceof CalcError) return { ok: false, error: error.message };
    return { ok: false, error: malformed };
  }
}

/** True when the text holds an operator, so the field shows a live result. */
export function isExpression(text: string) {
  return /[+\-*/×÷−()]/.test(text.replace(/^\s*-?/, ""));
}
