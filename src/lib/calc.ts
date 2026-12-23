// Scientific calculator engine for the 115 study panel.
// Pure functions only: the angle mode and last answer are passed in, nothing is stored here.
// This is my own parser (recursive descent), not the NES calculator's code.

type Tok = { k: "n" | "c" | "f" | "b" | "a" | "x" | "o"; v?: number | string };
export type Angle = "DEG" | "RAD" | "GRAD";
export type Notation = "NORM" | "SCI" | "ENG";
export type Decimals = "FLOAT" | number;
export interface Env { ans?: number; vars?: Record<string, number>; angle: Angle }
// Variable glyphs used inside the entry line: x y z t a b c.
export const VG = ["ⓧ", "ⓨ", "ⓩ", "ⓣ", "ⓐ", "ⓑ", "ⓒ"];
export const VN = ["x", "y", "z", "t", "a", "b", "c"];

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
    if (VG.indexOf(c) >= 0) { t.push({ k: "x", v: c }); i++; continue; }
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
      if (w.startsWith("rand")) { t.push({ k: "c", v: Math.random() }); i += 4; continue; }
      if (w.startsWith("pi")) { t.push({ k: "c", v: Math.PI }); i += 2; continue; }
      if (w[0] === "e") { t.push({ k: "c", v: Math.E }); i++; continue; }
      throw "Syntax error";
    }
    if ("+−×÷^!(),°′″ʳᵍ%".indexOf(c) >= 0) { t.push({ k: "o", v: c }); i++; continue; }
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
  const per = env.angle === "DEG" ? 180 : env.angle === "GRAD" ? 200 : 0; // units in half a turn
  const r2d = (x: number) => (per ? (x * Math.PI) / per : x);
  const d2r = (x: number) => (per ? (x * per) / Math.PI : x);

  function fn(name: string, a: number): number {
    switch (name) {
      case "sin": return Math.sin(r2d(a));
      case "cos": return Math.cos(r2d(a));
      case "tan":
        if (env.angle === "DEG" && Math.abs((a - 90) % 180) < 1e-12) throw "Math error";
        if (env.angle === "GRAD" && Math.abs((a - 100) % 200) < 1e-12) throw "Math error";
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
  const degToCur = (d: number) => (per ? (d * per) / 180 : (d * Math.PI) / 180);
  function postfix(): number {
    let v = primary();
    for (;;) {
      if (isOp("!")) { p++; v = fact(v); }
      else if (isOp("%")) { p++; v = v / 100; }
      else if (isOp("°")) { p++; v = degToCur(v); v += dmsTail(); }
      else if (isOp("′")) { p++; v = degToCur(v / 60); v += dmsTail(); }
      else if (isOp("″")) { p++; v = degToCur(v / 3600); }
      else if (isOp("ʳ")) { p++; v = per ? (v * per) / Math.PI : v; }
      else if (isOp("ᵍ")) { p++; v = per ? (v * per) / 200 : (v * Math.PI) / 200; }
      else break;
    }
    return v;
  }
  // 30°15′20″ : numbers right after a degree or minute sign belong to the same angle.
  function dmsTail(): number {
    let sum = 0;
    while (t[p] && t[p].k === "n" && t[p + 1] && t[p + 1].k === "o" && (t[p + 1].v === "′" || t[p + 1].v === "″")) {
      const n = t[p++].v as number; const u = t[p++].v;
      sum += degToCur(n / (u === "′" ? 60 : 3600));
    }
    return sum;
  }
  function primary(): number {
    const q = t[p];
    if (!q) throw "Syntax error";
    if (q.k === "n" || q.k === "c") { p++; return q.v as number; }
    if (q.k === "a") { p++; if (env.ans === undefined) throw "No Ans yet"; return env.ans; }
    if (q.k === "x") { p++; return (env.vars && env.vars[VN[VG.indexOf(q.v as string)]]) || 0; }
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

// Display format. NORM/SCI/ENG and FLOAT or a fixed number of decimals, like the MODE screen.
export function fmt(v: number, notation: Notation = "NORM", dec: Decimals = "FLOAT"): string {
  const neg = (x: string) => x.replace(/-/g, "−");
  if (Math.abs(v) < 1e-12) return dec === "FLOAT" ? "0" : neg((0).toFixed(dec));
  const sci = (mantDigits: number | "FLOAT", eng: boolean): string => {
    let e = Math.floor(Math.log10(Math.abs(v)));
    if (eng) e = Math.floor(e / 3) * 3;
    let m = v / Math.pow(10, e);
    if (!eng && Math.abs(m) >= 10) { m /= 10; e += 1; }
    const txt = mantDigits === "FLOAT" ? String(parseFloat(m.toPrecision(10))) : m.toFixed(mantDigits);
    return neg(txt + "×10^" + e);
  };
  if (notation === "SCI") return sci(dec, false);
  if (notation === "ENG") return sci(dec, true);
  const a = Math.abs(v);
  if (a >= 1e10 || (dec === "FLOAT" && a < 1e-4)) return sci("FLOAT", false);
  if (dec !== "FLOAT") return neg(v.toFixed(dec));
  return neg(String(parseFloat(v.toPrecision(10))));
}

// Fraction view (like the n/d toggle). Returns null if no small fraction matches.
// Angle in the current unit shown as degrees, minutes, seconds.
export function toDMS(v: number, angle: Angle): string {
  const deg = angle === "DEG" ? v : angle === "RAD" ? (v * 180) / Math.PI : v * 0.9;
  const secsAll = Math.round(Math.abs(deg) * 3600 * 100) / 100;
  const d = Math.floor(secsAll / 3600), m = Math.floor((secsAll - d * 3600) / 60);
  const sec = Math.round((secsAll - d * 3600 - m * 60) * 100) / 100;
  return (deg < 0 ? "−" : "") + d + "°" + m + "′" + sec + "″";
}

// Statistics for the data editor. fr holds the frequency of each point.
export function oneVar(x: number[], fr: number[]) {
  const n = fr.reduce((a, b) => a + b, 0);
  if (n <= 0) throw "Data error";
  const sx = x.reduce((a, v, i) => a + v * fr[i], 0), sx2 = x.reduce((a, v, i) => a + v * v * fr[i], 0);
  const mean = sx / n;
  const ss = sx2 - n * mean * mean;
  return { n, mean, Sx: n > 1 ? Math.sqrt(Math.max(0, ss) / (n - 1)) : NaN, sigx: Math.sqrt(Math.max(0, ss) / n), sx, sx2 };
}
export function twoVar(x: number[], y: number[], fr: number[]) {
  const a = oneVar(x, fr), b = oneVar(y, fr);
  const sy = b.sx, sy2 = b.sx2;
  const sxy = x.reduce((acc, v, i) => acc + v * y[i] * fr[i], 0);
  const n = a.n;
  const den = n * a.sx2 - a.sx * a.sx;
  const slope = den === 0 ? NaN : (n * sxy - a.sx * sy) / den;
  const icpt = (sy - slope * a.sx) / n;
  const rd = Math.sqrt(den * (n * sy2 - sy * sy));
  const r = rd === 0 ? NaN : (n * sxy - a.sx * sy) / rd;
  return { n, xbar: a.mean, Sx: a.Sx, sigx: a.sigx, ybar: b.mean, Sy: b.Sx, sigy: b.sigx, sx: a.sx, sx2: a.sx2, sy, sy2, sxy, slope, icpt, r };
}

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

// ---------- Exact radical results ----------
// An exact value is  rat + sum(coef * sqrt(n))  with rational coefficients and square-free n > 1.
// Used only to show answers like 15 − 3√10. Anything it cannot handle returns null and the decimal is shown.
export type Q = [number, number]; // numerator, denominator (denominator > 0)
export interface Ex { rat: Q; rad: [number, Q][] } // rad sorted by n

const gcd = (a: number, b: number): number => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; };
const q = (n: number, d = 1): Q => { if (d === 0) throw "Divide by 0"; if (d < 0) { n = -n; d = -d; } const g = gcd(n, d); return [n / g, d / g]; };
const qadd = (a: Q, b: Q) => q(a[0] * b[1] + b[0] * a[1], a[1] * b[1]);
const qmul = (a: Q, b: Q) => q(a[0] * b[0], a[1] * b[1]);
const qinv = (a: Q) => q(a[1], a[0]);
const isZero = (a: Q) => a[0] === 0;
const SAFE = 1e9;
const chk = (x: Q): Q => { if (Math.abs(x[0]) > SAFE || x[1] > SAFE) throw "unsupported"; return x; };

// split n = k^2 * s with s square-free
function sqfree(n: number): [number, number] {
  let k = 1, s = n;
  for (let f = 2; f * f <= s; f++) while (s % (f * f) === 0) { s /= f * f; k *= f; }
  return [k, s];
}
function norm(rat: Q, map: Map<number, Q>): Ex {
  const rad: [number, Q][] = [];
  [...map.entries()].sort((a, b) => a[0] - b[0]).forEach(([n, c]) => { if (!isZero(c)) rad.push([n, c]); });
  return { rat, rad };
}
const toMap = (e: Ex) => new Map<number, Q>(e.rad);
function eadd(a: Ex, b: Ex, sign = 1): Ex {
  const m = toMap(a);
  b.rad.forEach(([n, c]) => m.set(n, qadd(m.get(n) || q(0), sign === 1 ? c : q(-c[0], c[1]))));
  return norm(chk(qadd(a.rat, sign === 1 ? b.rat : q(-b.rat[0], b.rat[1]))), m);
}
function emul(a: Ex, b: Ex): Ex {
  let rat = qmul(a.rat, b.rat);
  const m = new Map<number, Q>();
  const put = (n: number, c: Q) => m.set(n, qadd(m.get(n) || q(0), c));
  a.rad.forEach(([n, c]) => put(n, qmul(c, b.rat)));
  b.rad.forEach(([n, c]) => put(n, qmul(c, a.rat)));
  a.rad.forEach(([n, c]) => b.rad.forEach(([m2, d]) => {
    const [k, s] = sqfree(n * m2);
    const cd = qmul(qmul(c, d), q(k));
    if (s === 1) rat = qadd(rat, cd); else put(s, cd);
  }));
  m.forEach((v) => chk(v));
  return norm(chk(rat), m);
}
const eq = (n: Q): Ex => ({ rat: n, rad: [] });
function ediv(a: Ex, b: Ex): Ex {
  if (b.rad.length === 0) { if (isZero(b.rat)) throw "Divide by 0"; return emul(a, eq(qinv(b.rat))); }
  // denominators of the form p + r*sqrt(n): multiply by the conjugate
  if (b.rad.length === 1) {
    const [n, c] = b.rad[0];
    const conj: Ex = { rat: b.rat, rad: [[n, q(-c[0], c[1])]] };
    const den = emul(b, conj); // rational
    if (den.rad.length || isZero(den.rat)) throw "unsupported";
    return emul(emul(a, conj), eq(qinv(den.rat)));
  }
  throw "unsupported";
}

export function evaluateExact(input: string, env: Env): Ex | null {
  try {
    const t = tokenize(input);
    let p = 0;
    const isOp = (v: string) => !!t[p] && t[p].k === "o" && t[p].v === v;
    const startsPrimary = () => { const x = t[p]; return !!x && (x.k === "n" || x.k === "f" || x.k === "a" || x.k === "x" || (x.k === "o" && x.v === "(")); };
    const toQ = (v: number): Q => {
      if (Math.abs(v - Math.round(v)) < 1e-12) return q(Math.round(v));
      const f = fracParts(v);
      if (!f) throw "unsupported";
      return q(f.neg ? -f.n : f.n, f.d);
    };
    const expr = (): Ex => {
      let v = term();
      while (isOp("+") || isOp("−")) { const o = t[p++].v; const r = term(); v = eadd(v, r, o === "+" ? 1 : -1); }
      return v;
    };
    const term = (): Ex => {
      let v = unary();
      for (;;) {
        if (isOp("×")) { p++; v = emul(v, unary()); }
        else if (isOp("÷")) { p++; v = ediv(v, unary()); }
        else if (startsPrimary()) v = emul(v, unary());
        else break;
      }
      return v;
    };
    const unary = (): Ex => {
      if (isOp("−")) { p++; return emul(unary(), eq(q(-1))); }
      if (isOp("+")) { p++; return unary(); }
      const b = primary();
      if (isOp("^")) {
        p++;
        const e = unary();
        if (e.rad.length || e.rat[1] !== 1 || Math.abs(e.rat[0]) > 12) throw "unsupported";
        let r = eq(q(1));
        for (let i = 0; i < Math.abs(e.rat[0]); i++) r = emul(r, b);
        return e.rat[0] < 0 ? ediv(eq(q(1)), r) : r;
      }
      return b;
    };
    const primary = (): Ex => {
      const x = t[p];
      if (!x) throw "unsupported";
      if (x.k === "n") { p++; const s = String(x.v); const dot = s.indexOf("."); if (dot < 0) return eq(q(Number(s))); const dec = s.length - dot - 1; return eq(q(Math.round(Number(s) * Math.pow(10, dec)), Math.pow(10, dec))); }
      if (x.k === "a") { p++; if (env.ans === undefined) throw "unsupported"; return eq(toQ(env.ans)); }
      if (x.k === "x") { p++; return eq(toQ((env.vars && env.vars[VN[VG.indexOf(x.v as string)]]) || 0)); }
      if (x.k === "o" && x.v === "(") { p++; const v = expr(); if (isOp(")")) p++; return v; }
      if (x.k === "f" && x.v === "sqrt") {
        p++;
        let a: Ex;
        if (isOp("(")) { p++; a = expr(); if (isOp(")")) p++; } else a = unary();
        if (a.rad.length || a.rat[0] < 0) throw "unsupported";
        const [pn, qd] = a.rat; // sqrt(p/q) = sqrt(p*q)/q
        const [k, s] = sqfree(pn * qd);
        const c = q(k, qd);
        return s === 1 ? eq(c) : norm(q(0), new Map([[s, c]]));
      }
      throw "unsupported";
    };
    const v = expr();
    if (p < t.length) return null;
    return v;
  } catch { return null; }
}
