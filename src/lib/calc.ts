// Scientific calculator engine for the 115 study panel.
// Pure functions only: the angle mode and last answer are passed in, nothing is stored here.
// This is my own parser (recursive descent), not the NES calculator's code.

type Tok = { k: "n" | "c" | "f" | "b" | "a" | "x" | "o"; v?: number | string };
export interface Env { ans?: number; x?: number; deg: boolean }

const FN = ["sin", "cos", "tan", "asin", "acos", "atan", "log", "ln", "sqrt", "abs"];
const FN_PREFIX = /^(asin|acos|atan|sin|cos|tan|log|ln|sqrt|abs)/;

function fact(n: number): number {
  if (n < 0 || n !== Math.floor(n) || n > 170) throw "Math error";
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}
function nCr(n: number, r: number): number {
  if (r < 0 || r > n || n !== Math.floor(n) || r !== Math.floor(r)) throw "Math error";
  const k = Math.min(r, n - r);
  let v = 1;
  for (let i = 1; i <= k; i++) v = (v * (n - k + i)) / i;
  return Math.round(v);
}
function nPr(n: number, r: number): number {
  if (r < 0 || r > n || n !== Math.floor(n) || r !== Math.floor(r)) throw "Math error";
  let v = 1;
  for (let i = 0; i < r; i++) v *= n - i;
  return v;
}

function tokenize(input: string): Tok[] {
  const s = input.replace(/\s+/g, "").replace(/\*/g, "×").replace(/\//g, "÷").replace(/-/g, "−");
  const t: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    const rest = s.slice(i);
    let m = /^(\d+\.?\d*|\.\d+)/.exec(rest);
    if (m) { t.push({ k: "n", v: parseFloat(m[1]) }); i += m[1].length; continue; }
    if (c === "π") { t.push({ k: "c", v: Math.PI }); i++; continue; }
    if (c === "√") { t.push({ k: "f", v: "sqrt" }); i++; continue; }
    m = /^[A-Za-z]+/.exec(rest);
    if (m) {
      const w = m[0];
      if (FN_PREFIX.test(w) && FN.indexOf(w) < 0) {
        const f = (FN_PREFIX.exec(w) as RegExpExecArray)[1];
        t.push({ k: "f", v: f }); i += f.length; continue;
      }
      if (FN.indexOf(w) >= 0) { t.push({ k: "f", v: w }); i += w.length; continue; }
      if (w.startsWith("nCr") || w.startsWith("nPr")) { t.push({ k: "b", v: w.slice(0, 3) }); i += 3; continue; }
      if (w.startsWith("Ans")) { t.push({ k: "a" }); i += 3; continue; }
      if (w.startsWith("pi")) { t.push({ k: "c", v: Math.PI }); i += 2; continue; }
      if (w[0] === "e") { t.push({ k: "c", v: Math.E }); i++; continue; }
      if (w[0] === "x") { t.push({ k: "x" }); i++; continue; }
      throw "Syntax error";
    }
    if ("+−×÷^!(),".indexOf(c) >= 0) { t.push({ k: "o", v: c }); i++; continue; }
    throw "Syntax error";
  }
  return t;
}

export function evaluate(input: string, env: Env): number {
  const t = tokenize(input);
  let p = 0;
  const isOp = (v: string) => !!t[p] && t[p].k === "o" && t[p].v === v;
  const startsPrimary = () => {
    const q = t[p];
    return !!q && (q.k === "n" || q.k === "c" || q.k === "f" || q.k === "a" || q.k === "x" || (q.k === "o" && q.v === "("));
  };
  const r2d = (x: number) => (env.deg ? (x * Math.PI) / 180 : x);
  const d2r = (x: number) => (env.deg ? (x * 180) / Math.PI : x);

  function fn(name: string, a: number): number {
    switch (name) {
      case "sin": return Math.sin(r2d(a));
      case "cos": return Math.cos(r2d(a));
      case "tan":
        if (env.deg && Math.abs((a - 90) % 180) < 1e-12) throw "Math error";
        return Math.tan(r2d(a));
      case "asin": if (Math.abs(a) > 1) throw "Math error"; return d2r(Math.asin(a));
      case "acos": if (Math.abs(a) > 1) throw "Math error"; return d2r(Math.acos(a));
      case "atan": return d2r(Math.atan(a));
      case "log": if (a <= 0) throw "Math error"; return Math.log10(a);
      case "ln": if (a <= 0) throw "Math error"; return Math.log(a);
      case "sqrt": if (a < 0) throw "Math error"; return Math.sqrt(a);
      case "abs": return Math.abs(a);
    }
    throw "Syntax error";
  }
  function expr(): number {
    let v = term();
    while (isOp("+") || isOp("−")) {
      const o = t[p++].v;
      const r = term();
      v = o === "+" ? v + r : v - r;
    }
    return v;
  }
  function term(): number {
    let v = unary();
    for (;;) {
      if (isOp("×")) { p++; v = v * unary(); }
      else if (isOp("÷")) { p++; const d = unary(); if (d === 0) throw "Divide by 0"; v = v / d; }
      else if (t[p] && t[p].k === "b") {
        const o = t[p++].v; const r = unary();
        v = o === "nCr" ? nCr(v, r) : nPr(v, r);
      }
      else if (startsPrimary()) { v = v * unary(); }
      else break;
    }
    return v;
  }
  function unary(): number {
    if (isOp("−")) { p++; return -unary(); }
    if (isOp("+")) { p++; return unary(); }
    return power();
  }
  function power(): number {
    const b = postfix();
    if (isOp("^")) { p++; const e = unary(); return Math.pow(b, e); }
    return b;
  }
  function postfix(): number {
    let v = primary();
    while (isOp("!")) { p++; v = fact(v); }
    return v;
  }
  function primary(): number {
    const q = t[p];
    if (!q) throw "Syntax error";
    if (q.k === "n" || q.k === "c") { p++; return q.v as number; }
    if (q.k === "a") { p++; if (env.ans === undefined) throw "No Ans yet"; return env.ans; }
    if (q.k === "x") { p++; if (env.x === undefined) throw "Syntax error"; return env.x; }
    if (q.k === "o" && q.v === "(") { p++; const v = expr(); if (isOp(")")) p++; return v; }
    if (q.k === "f") {
      p++;
      let a: number;
      if (isOp("(")) { p++; a = expr(); if (isOp(")")) p++; } else a = unary();
      return fn(q.v as string, a);
    }
    throw "Syntax error";
  }

  const v = expr();
  if (p < t.length) throw "Syntax error";
  if (typeof v !== "number" || !isFinite(v)) throw "Math error";
  return v;
}

// Display format: up to 10 significant digits; scientific notation for very large or small values.
export function fmt(v: number): string {
  if (Math.abs(v) < 1e-12) return "0";
  const a = Math.abs(v);
  let s: string;
  if (a >= 1e10 || a < 1e-4) {
    const e = v.toExponential(9);
    const m = /^(-?[\d.]+?)0*e([+-]\d+)$/.exec(e);
    s = m ? m[1].replace(/\.$/, "") + "×10^" + parseInt(m[2], 10) : e;
  } else s = String(parseFloat(v.toPrecision(10)));
  return s.replace(/-/g, "−");
}

// Fraction view (like the n/d toggle). Returns null if no small fraction matches.
export function frac(v0: number): string | null {
  if (Math.abs(v0 - Math.round(v0)) < 1e-12) return String(Math.round(v0)).replace("-", "−");
  const neg = v0 < 0;
  const v = Math.abs(v0);
  let h1 = 1, h0 = 0, k1 = 0, k0 = 1, b = v;
  for (let i = 0; i < 30; i++) {
    const a = Math.floor(b);
    const h2 = a * h1 + h0, k2 = a * k1 + k0;
    h0 = h1; h1 = h2; k0 = k1; k1 = k2;
    if (k1 > 10000) return null;
    if (Math.abs(v - h1 / k1) < 1e-9 * Math.max(1, v)) {
      const w = Math.floor(h1 / k1), r = h1 % k1;
      const imp = (neg ? "−" : "") + h1 + "/" + k1;
      return w > 0 ? imp + "  (mixed: " + (neg ? "−" : "") + w + " " + r + "/" + k1 + ")" : imp;
    }
    if (b - a < 1e-12) break;
    b = 1 / (b - a);
  }
  return null;
}

// Fraction parts for the stacked display. Null for whole numbers or when no small fraction matches.
export function fracParts(v0: number): { neg: boolean; n: number; d: number } | null {
  if (Math.abs(v0 - Math.round(v0)) < 1e-12) return null;
  const neg = v0 < 0;
  const v = Math.abs(v0);
  let h1 = 1, h0 = 0, k1 = 0, k0 = 1, b = v;
  for (let i = 0; i < 30; i++) {
    const a = Math.floor(b);
    const h2 = a * h1 + h0, k2 = a * k1 + k0;
    h0 = h1; h1 = h2; k0 = k1; k1 = k2;
    if (k1 > 10000) return null;
    if (Math.abs(v - h1 / k1) < 1e-9 * Math.max(1, v)) return { neg, n: h1, d: k1 };
    if (b - a < 1e-12) break;
    b = 1 / (b - a);
  }
  return null;
}
