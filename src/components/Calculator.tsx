import { useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { evaluate, evaluateExact, fmt, fracParts, oneVar, toDMS, twoVar, VG, VN } from "../lib/calc";
import type { Ex, Q } from "../lib/calc";
import type { Angle, Decimals, Notation } from "../lib/calc";
import { OFFICIAL_CALC_URL } from "../lib/formulas";

// On-screen scientific calculator modeled on the TI-30XS MultiView, which is what NES says its calculator is similar to.
// The entry line is edited with a cursor. Fractions, exponents and roots are "boxes" you move through with the arrow pad.

const FO = "⟦", SEP = "‖", FC = "⟧"; // fraction open, divider, close
const PO = "⌃", PC = "⌄"; // exponent open, close
const SQ = "√", SC = "⟯"; // root open, close
const MX = "⁜"; // invisible marker: the fraction after it is the fraction part of a mixed number
const OPENERS = [FO, PO, SQ], CLOSERS = [FC, PC, SC];

const TPL: Record<string, [string, number]> = {
  frac: [FO + SEP + FC, 1], pow: [PO + PC, 1], sq: [PO + "2" + PC, 3], inv: [PO + "−1" + PC, 4],
  sqrt: [SQ + SC, 1], root: [PO + PC + SQ + SC, 1], mixed: [MX + FO + SEP + FC, 2], tenx: ["10" + PO + PC, 3], ex: ["e" + PO + PC, 2], sci: ["×10" + PO + PC, 4],
};

type Key = [label: string, second: string, action: string, cls: string] | null;
const ROWS: Key[][] = [
  [["2nd", "", "second", "fn"], ["mode", "quit", "mode", "fn"], ["delete", "insert", "del", "warn"], null, null],
  [["log", "10ˣ", "k:log(|@tenx", "fn"], ["prb", "angle", "prb", "fn"], ["data", "stat", "data", "fn"], null, null],
  [["ln", "eˣ", "k:ln(|@ex", "fn"], ["n/d", "Un/d", "k:@frac|@mixed", "fn"], ["×10ⁿ", "n/d◂▸Un/d", "sci", "fn"], ["table", "f◂▸d", "table", "fn"], ["clear", "clear var", "ac", "warn"]],
  [["π", "", "k:π", "fn"], ["sin", "sin⁻¹", "k:sin(|asin(", "fn"], ["cos", "cos⁻¹", "k:cos(|acos(", "fn"], ["tan", "tan⁻¹", "k:tan(|atan(", "fn"], ["÷", "", "k:÷", "op"]],
  [["^", "ˣ√", "k:@pow|@root", "fn"], ["x⁻¹", "", "k:@inv", "fn"], ["(", "%", "k:(|%", "fn"], [")", "", "k:)", "fn"], ["×", "", "k:×", "op"]],
  [["x²", "√", "k:@sq|@sqrt", "fn"], ["7", "", "k:7", ""], ["8", "", "k:8", ""], ["9", "", "k:9", ""], ["−", "", "k:−", "op"]],
  [["x y z t a b c", "", "var", "fn var"], ["4", "", "k:4", ""], ["5", "", "k:5", ""], ["6", "", "k:6", ""], ["+", "", "k:+", "op"]],
  [["sto▸", "recall", "sto", "fn"], ["1", "", "k:1", ""], ["2", "", "k:2", ""], ["3", "", "k:3", ""], ["◂▸", "", "fd", "fn"]],
  [["on", "off", "on", "fn"], ["0", "reset", "zero", ""], [".", "", "k:.", ""], ["(−)", "ans", "k:−|Ans", "fn"], ["enter", "", "eval", "eq"]],
];

const MODE_ROWS: string[][] = [
  ["DEG", "RAD", "GRAD"],
  ["NORM", "SCI", "ENG"],
  ["FLOAT", "0", "1", "2", "3", "4", "5", "6", "7", "8", "9"],
  ["CLASSIC", "MATHPRINT"],
];
interface Settings { angle: Angle; notation: Notation; dec: Decimals; mathprint: boolean }
const DEFAULTS: Settings = { angle: "DEG", notation: "NORM", dec: "FLOAT", mathprint: true };
function isSelected(set: Settings, r: number, opt: string): boolean {
  if (r === 0) return set.angle === opt;
  if (r === 1) return set.notation === opt;
  if (r === 2) return opt === "FLOAT" ? set.dec === "FLOAT" : set.dec === Number(opt);
  return set.mathprint === (opt === "MATHPRINT");
}
function choose(set: Settings, r: number, opt: string): Settings {
  if (r === 0) return { ...set, angle: opt as Angle };
  if (r === 1) return { ...set, notation: opt as Notation };
  if (r === 2) return { ...set, dec: opt === "FLOAT" ? "FLOAT" : Number(opt) };
  return { ...set, mathprint: opt === "MATHPRINT" };
}

interface Line { s: string; val?: number; ex?: Ex; asFrac?: boolean; mixed?: boolean; dms?: boolean; err?: string }
type UI =
  | { k: "menu"; id: "prb" | "angle" | "recall" | "clearvar" | "stat" | "reset"; tab: number; sel: number }
  | { k: "data"; r: number; c: number; buf: string }
  | { k: "cfg"; two: boolean; sel: number; xl: number; yl: number; fl: number }
  | { k: "res"; lines: string[]; top: number }
  | { k: "tfn"; saved: { s: string; cur: number } }
  | { k: "tset"; sel: number; buf: string }
  | { k: "tbl"; top: number; xs: number[]; buf: string };
interface TblSet { start: number; step: number; ask: boolean }
interface CS {
  s: string; cur: number; ans?: number; val?: number; ex?: Ex; asFrac: boolean; mixed: boolean; dms: boolean; err?: string; justEval: boolean; second: boolean;
  set: Settings; modeOpen: boolean; mr: number; mc: number; hist: Line[];
  vars: Record<string, number>; lastVar: number; ui?: UI; lists: (number | null)[][]; tf: string; tbl: TblSet; off: boolean;
}
const ROWS_MAX = 42;
const START: CS = {
  s: "", cur: 0, asFrac: false, mixed: false, dms: false, justEval: false, second: false, set: DEFAULTS, modeOpen: false, mr: 0, mc: 0, hist: [],
  vars: { x: 0, y: 0, z: 0, t: 0, a: 0, b: 0, c: 0 }, lastVar: -1, lists: [0, 1, 2].map(() => Array(ROWS_MAX).fill(null)), tf: "", tbl: { start: 0, step: 1, ask: false }, off: false,
};

// Turn the boxed entry into a plain expression for the engine.
function toExpr(s: string): string {
  let i = 0;
  const seq = (stop: string): string => {
    let out = "";
    while (i < s.length && s[i] !== stop) {
      const c = s[i];
      if (c === MX) {
        // mixed number: the digits just before the marker are the whole part
        const m = /(\d+\.?\d*)$/.exec(out);
        i += 2; const a = seq(SEP); i++; const b = seq(FC); i++;
        if (!m) out += "⚠";
        else out = out.slice(0, out.length - m[1].length) + `((${m[1]})+((${a})÷(${b})))`;
      }
      else if (c === FO) { i++; const a = seq(SEP); i++; const b = seq(FC); i++; out += `((${a})÷(${b}))`; }
      else if (c === PO) {
        i++; const e = seq(PC); i++;
        if (s[i] === SQ) { i++; const r = seq(SC); i++; out += `((${r})^(1÷(${e})))`; } else out += `^(${e})`;
      }
      else if (c === SQ) { i++; const r = seq(SC); i++; out += `√(${r})`; }
      else { out += c; i++; }
    }
    return out;
  };
  return seq("\u0000");
}

function enclosing(s: string, cur: number) {
  const st: { t: string; sep: number }[] = [];
  for (let k = 0; k < cur; k++) {
    const c = s[k];
    if (OPENERS.includes(c)) st.push({ t: c, sep: -1 });
    else if (c === SEP && st.length) st[st.length - 1].sep = k;
    else if (CLOSERS.includes(c)) st.pop();
  }
  return st[st.length - 1];
}

function insert(cs: CS, text: string, off = text.length): CS {
  let base = cs;
  if (cs.justEval) {
    const opStart = /^( nCr | nPr |[+×÷^!−▸°′″ʳᵍ%])/.test(text);
    const hist = cs.s ? [...cs.hist, { s: cs.s, val: cs.val, ex: cs.ex, asFrac: cs.asFrac, mixed: cs.mixed, dms: cs.dms, err: cs.err }] : cs.hist;
    const s = opStart && cs.ans !== undefined ? "Ans" : "";
    base = { ...cs, hist, s, cur: s.length, err: undefined, val: undefined, justEval: false, mixed: false, dms: false, ex: undefined };
  }
  return { ...base, s: base.s.slice(0, base.cur) + text + base.s.slice(base.cur), cur: base.cur + off, second: false };
}

function del(cs: CS): CS {
  const { s, cur } = cs;
  if (cur === 0) return cs;
  const prev = s[cur - 1];
  if (CLOSERS.includes(prev) || prev === SEP) return { ...cs, cur: cur - 1 };
  if (prev === FO) {
    const mx = s[cur - 2] === MX ? 1 : 0;
    return s.slice(cur - 1, cur + 2) === FO + SEP + FC ? { ...cs, s: s.slice(0, cur - 1 - mx) + s.slice(cur + 2), cur: cur - 1 - mx } : { ...cs, cur: cur - 1 - mx };
  }
  if (prev === MX) return { ...cs, cur: cur - 1 };
  if (prev === PO) return s[cur] === PC ? { ...cs, s: s.slice(0, cur - 1) + s.slice(cur + 1), cur: cur - 1 } : { ...cs, cur: cur - 1 };
  if (prev === SQ && s[cur - 2] === PC) return { ...cs, cur: cur - 2 };
  if (prev === SQ) return s[cur] === SC ? { ...cs, s: s.slice(0, cur - 1) + s.slice(cur + 1), cur: cur - 1 } : { ...cs, cur: cur - 1 };
  const m = /(asin\(|acos\(|atan\(|sin\(|cos\(|tan\(|log\(|ln\(|Ans|rand|▸DMS| nCr | nPr |.)$/.exec(s.slice(0, cur));
  const n = m ? m[0].length : 1;
  return { ...cs, s: s.slice(0, cur - n) + s.slice(cur), cur: cur - n };
}

const fmtV = (cs: CS, v: number) => fmt(v, cs.set.notation, cs.set.dec);
const cellText = (v: number | null) => (v === null ? "" : String(parseFloat(v.toPrecision(10))).replace("-", "−"));
// A stored value pasted back into the entry line (recall).
function valText(v: number): string {
  const t = String(v);
  const body = t.replace("-", "");
  const m = /^([\d.]+)e([+-]?\d+)$/.exec(body);
  const core = m ? m[1] + "×10" + PO + m[2].replace("+", "").replace("-", "−") + PC : body;
  return v < 0 ? "(−" + core + ")" : core;
}

const MENUS: Record<string, { tabs: string[]; items: string[][]; ins: string[][] }> = {
  prb: { tabs: ["PRB", "RAND"], items: [["nPr", "nCr", "!"], ["rand"]], ins: [[" nPr ", " nCr ", "!"], ["rand"]] },
  angle: { tabs: ["DMS"], items: [["°", "′", "″", "ʳ", "ᵍ", "▸DMS"]], ins: [["°", "′", "″", "ʳ", "ᵍ", "▸DMS"]] },
  stat: { tabs: ["STAT"], items: [["1-Var Stats", "2-Var Stats"]], ins: [[]] },
  reset: { tabs: ["RESET?"], items: [["Yes", "No"]], ins: [[]] },
  clearvar: { tabs: ["CLEAR VAR"], items: [["Yes", "No"]], ins: [[]] },
  recall: { tabs: ["RECALL VAR"], items: [[]], ins: [[]] },
};

function numOf(a: string): string | null {
  if (!a.startsWith("k:")) return null;
  const c = a.slice(2).split("|")[0];
  return /^[0-9.]$/.test(c) ? c : c === "−" ? "-" : null;
}

function listStats(cs: CS, u: Extract<UI, { k: "cfg" }>): string[] {
  const rows = (l: number) => cs.lists[l];
  const frq = (i: number) => (u.fl === 0 ? 1 : rows(u.fl - 1)[i]);
  if (!u.two) {
    const xs: number[] = [], fr: number[] = [];
    rows(u.xl).forEach((v, i) => { if (v !== null) { const f = frq(i); if (f === null || f < 0) throw "Data error"; xs.push(v); fr.push(f); } });
    const r = oneVar(xs, fr);
    return [`n = ${fmtV(cs, r.n)}`, `x̄ = ${fmtV(cs, r.mean)}`, `Sx = ${isNaN(r.Sx) ? "Error" : fmtV(cs, r.Sx)}`, `σx = ${fmtV(cs, r.sigx)}`, `Σx = ${fmtV(cs, r.sx)}`, `Σx² = ${fmtV(cs, r.sx2)}`];
  }
  const xs: number[] = [], ys: number[] = [], fr: number[] = [];
  for (let i = 0; i < ROWS_MAX; i++) {
    const a = rows(u.xl)[i], b = rows(u.yl)[i];
    if (a === null && b === null) continue;
    if (a === null || b === null) throw "Data error";
    const f = frq(i); if (f === null || f < 0) throw "Data error";
    xs.push(a); ys.push(b); fr.push(f);
  }
  const r = twoVar(xs, ys, fr);
  const f = (v: number) => (isNaN(v) ? "Error" : fmtV(cs, v));
  return [`n = ${f(r.n)}`, `x̄ = ${f(r.xbar)}`, `Sx = ${f(r.Sx)}`, `σx = ${f(r.sigx)}`, `ȳ = ${f(r.ybar)}`, `Sy = ${f(r.Sy)}`, `σy = ${f(r.sigy)}`,
    `Σx = ${f(r.sx)}`, `Σx² = ${f(r.sx2)}`, `Σy = ${f(r.sy)}`, `Σy² = ${f(r.sy2)}`, `Σxy = ${f(r.sxy)}`,
    `a = ${f(r.slope)} (slope)`, `b = ${f(r.icpt)} (y-intercept)`, `r = ${f(r.r)}`];
}

export function tableRows(cs: CS, xs?: number[]): { x: number; y: string }[] {
  const out: { x: number; y: string }[] = [];
  const list = cs.tbl.ask ? xs || [] : Array.from({ length: 99 }, (_, i) => cs.tbl.start + i * cs.tbl.step);
  for (const x of list) {
    let y: string;
    try { y = fmtV(cs, evaluate(toExpr(cs.tf), { ans: cs.ans, vars: { ...cs.vars, x }, angle: cs.set.angle })); } catch { y = "ERROR"; }
    out.push({ x, y });
  }
  return out;
}

function uiStep(cs: CS, a: string): CS {
  const u = cs.ui as UI;
  const close = { ...cs, ui: undefined, second: false };
  if (a === "second") return { ...cs, second: !cs.second };
  if (a === "ac" && !cs.second || (a === "mode" && cs.second)) {
    if (u.k === "tfn") return { ...close, s: u.saved.s, cur: u.saved.cur };
    if (u.k === "res") return { ...cs, ui: { k: "cfg", two: false, sel: 0, xl: 0, yl: 1, fl: 0 }, second: false };
    return close;
  }
  const num = numOf(a);
  if (u.k === "menu") {
    const m = MENUS[u.id];
    const list = u.id === "recall" ? VN.map((n, i) => `${i + 1}: ${n} = ${fmtV(cs, cs.vars[n])}`) : m.items[u.tab].map((t, i) => `${i + 1}: ${t}`);
    const pick = (idx: number): CS => {
      if (u.id === "recall") return insert({ ...cs, ui: undefined }, valText(cs.vars[VN[idx]]));
      if (u.id === "reset") return idx === 0 ? { ...START } : close;
      if (u.id === "clearvar") return idx === 0 ? { ...close, vars: { ...START.vars } } : close;
      if (u.id === "stat") return { ...cs, ui: { k: "cfg", two: idx === 1, sel: 0, xl: 0, yl: 1, fl: 0 } };
      return insert({ ...cs, ui: undefined }, m.ins[u.tab][idx]);
    };
    if (a === "up") return { ...cs, ui: { ...u, sel: (u.sel + list.length - 1) % list.length } };
    if (a === "down") return { ...cs, ui: { ...u, sel: (u.sel + 1) % list.length } };
    if (a === "left" || a === "right") {
      if (m.tabs.length < 2) return cs;
      const tab = (u.tab + (a === "right" ? 1 : m.tabs.length - 1)) % m.tabs.length;
      return { ...cs, ui: { ...u, tab, sel: 0 } };
    }
    if (a === "eval") return pick(u.sel);
    if (num && /^[1-9]$/.test(num) && Number(num) <= list.length) return pick(Number(num) - 1);
    return cs;
  }
  if (u.k === "data") {
    const col = cs.lists[u.c];
    const commit = (): (number | null)[][] => {
      if (u.buf === "") return cs.lists;
      const v = parseFloat(u.buf);
      if (isNaN(v)) return cs.lists;
      return cs.lists.map((l, i) => (i === u.c ? l.map((x, j) => (j === u.r ? v : x)) : l));
    };
    if (a === "up") return { ...cs, lists: commit(), ui: { ...u, r: Math.max(0, u.r - 1), buf: "" } };
    if (a === "down" || a === "eval") return { ...cs, lists: commit(), ui: { ...u, r: Math.min(ROWS_MAX - 1, u.r + 1), buf: "" } };
    if (a === "left") return { ...cs, lists: commit(), ui: { ...u, c: Math.max(0, u.c - 1), buf: "" } };
    if (a === "right") return { ...cs, lists: commit(), ui: { ...u, c: Math.min(2, u.c + 1), buf: "" } };
    if (a === "del") return u.buf ? { ...cs, ui: { ...u, buf: u.buf.slice(0, -1) } } : { ...cs, lists: cs.lists.map((l, i) => (i === u.c ? l.map((x, j) => (j === u.r ? null : x)) : l)) };
    if (num !== null && col) return { ...cs, ui: { ...u, buf: (u.buf + num).replace(/^-?(?=-)/, "").slice(0, 12) } };
    return cs;
  }
  if (u.k === "cfg") {
    const rowsN = u.two ? 4 : 3; // DATA/X, (Y), FRQ, CALC
    const labels = u.two ? ["X", "Y", "FRQ", "CALC"] : ["DATA", "FRQ", "CALC"];
    const key = labels[u.sel];
    if (a === "up") return { ...cs, ui: { ...u, sel: Math.max(0, u.sel - 1) } };
    if (a === "down") return { ...cs, ui: { ...u, sel: Math.min(rowsN - 1, u.sel + 1) } };
    if (a === "left" || a === "right") {
      const d = a === "right" ? 1 : 2;
      if (key === "DATA" || key === "X") return { ...cs, ui: { ...u, xl: (u.xl + d) % 3 } };
      if (key === "Y") return { ...cs, ui: { ...u, yl: (u.yl + d) % 3 } };
      if (key === "FRQ") return { ...cs, ui: { ...u, fl: (u.fl + d + (d === 2 ? 2 : 0)) % 4 } };
      return cs;
    }
    if (a === "eval" && key === "CALC") {
      try { return { ...cs, ui: { k: "res", lines: listStats(cs, u), top: 0 } }; }
      catch (e) { return { ...cs, ui: { k: "res", lines: [typeof e === "string" ? e : "Error"], top: 0 } }; }
    }
    if (a === "eval") return { ...cs, ui: { ...u, sel: Math.min(rowsN - 1, u.sel + 1) } };
    return cs;
  }
  if (u.k === "res") {
    if (a === "up") return { ...cs, ui: { ...u, top: Math.max(0, u.top - 1) } };
    if (a === "down") return { ...cs, ui: { ...u, top: Math.min(Math.max(0, u.lines.length - 3), u.top + 1) } };
    return cs;
  }
  if (u.k === "tset") {
    const rows: (keyof TblSet)[] = ["start", "step"];
    const commit = (): TblSet => {
      if (u.buf === "" || u.sel > 1) return cs.tbl;
      const v = parseFloat(u.buf);
      if (isNaN(v)) return cs.tbl;
      if (u.sel === 1 && v === 0) return cs.tbl; // Step cannot be zero
      return { ...cs.tbl, [rows[u.sel]]: v };
    };
    if (a === "up") return { ...cs, tbl: commit(), ui: { ...u, sel: Math.max(0, u.sel - 1), buf: "" } };
    if (a === "down") return { ...cs, tbl: commit(), ui: { ...u, sel: Math.min(2, u.sel + 1), buf: "" } };
    if ((a === "left" || a === "right") && u.sel === 2) return { ...cs, tbl: { ...cs.tbl, ask: !cs.tbl.ask } };
    if (a === "del") return { ...cs, ui: { ...u, buf: u.buf.slice(0, -1) } };
    if (a === "eval") {
      const tbl = commit();
      if (u.sel < 2) return { ...cs, tbl, ui: { ...u, sel: u.sel + 1, buf: "" } };
      return { ...cs, tbl, ui: { k: "tbl", top: 0, xs: [], buf: "" } };
    }
    if (num !== null && u.sel < 2) return { ...cs, ui: { ...u, buf: (u.buf + num).slice(0, 12) } };
    return cs;
  }
  if (u.k === "tbl") {
    const total = cs.tbl.ask ? u.xs.length : 99;
    if (a === "up") return { ...cs, ui: { ...u, top: Math.max(0, u.top - 1) } };
    if (a === "down") return { ...cs, ui: { ...u, top: Math.min(Math.max(0, total - 3), u.top + 1) } };
    if (a === "table") return { ...cs, ui: { k: "tset", sel: 0, buf: "" } };
    if (cs.tbl.ask) {
      if (a === "del") return { ...cs, ui: { ...u, buf: u.buf.slice(0, -1) } };
      if (a === "eval" && u.buf !== "" && !isNaN(parseFloat(u.buf))) { const xs = [...u.xs, parseFloat(u.buf)]; return { ...cs, ui: { ...u, xs, buf: "", top: Math.max(0, xs.length - 3) } }; }
      if (num !== null) return { ...cs, ui: { ...u, buf: (u.buf + num).slice(0, 12) } };
    }
    return cs;
  }
  return cs; // tfn is handled by normal editing in step()
}

function step0(cs: CS, a: string): CS {
  if (cs.off) return { ...cs, off: false };
  if (cs.modeOpen) {
    // MODE screen: arrows move the cursor, enter picks the setting, clear (or 2nd then mode = quit) goes back.
    const row = MODE_ROWS[cs.mr];
    if (a === "second") return { ...cs, second: !cs.second };
    if (a === "ac" || (a === "mode" && cs.second)) return { ...cs, modeOpen: false, second: false };
    if (a === "left") return { ...cs, mc: Math.max(0, cs.mc - 1) };
    if (a === "right") return { ...cs, mc: Math.min(row.length - 1, cs.mc + 1) };
    if (a === "up" || a === "down") {
      const r = Math.max(0, Math.min(MODE_ROWS.length - 1, cs.mr + (a === "down" ? 1 : -1)));
      return { ...cs, mr: r, mc: Math.min(cs.mc, MODE_ROWS[r].length - 1) };
    }
    if (a === "eval") return { ...cs, set: choose(cs.set, cs.mr, row[cs.mc]) };
    return cs;
  }
  if (cs.ui && cs.ui.k !== "tfn") return uiStep(cs, a);
  if (cs.ui && cs.ui.k === "tfn") {
    if (a === "ac" || (a === "mode" && cs.second)) return uiStep(cs, a);
    if (a === "prb" || a === "data" || a === "sto" || a === "table" || a === "mode" || a === "on") return cs;
  }

  if (a === "second") return { ...cs, second: !cs.second };
  if (a === "mode") return { ...cs, modeOpen: true, mr: 0, mc: Math.max(0, MODE_ROWS[0].indexOf(cs.set.angle)), second: false };
  if (a === "on") return cs.second ? { ...START, set: cs.set, vars: cs.vars, lists: cs.lists, tf: cs.tf, tbl: cs.tbl, off: true } : { ...START, set: cs.set, vars: cs.vars, lists: cs.lists, tf: cs.tf, tbl: cs.tbl };
  if (a === "ac") {
    if (cs.second) return { ...cs, second: false, ui: { k: "menu", id: "clearvar", tab: 0, sel: 0 } };
    return { ...START, set: cs.set, vars: cs.vars, lists: cs.lists, tf: cs.tf, tbl: cs.tbl };
  }
  if (a === "prb") return { ...cs, second: false, ui: { k: "menu", id: cs.second ? "angle" : "prb", tab: 0, sel: 0 } };
  if (a === "data") return cs.second ? { ...cs, second: false, ui: { k: "menu", id: "stat", tab: 0, sel: 0 } } : { ...cs, ui: { k: "data", r: 0, c: 0, buf: "" } };
  if (a === "zero") return cs.second ? { ...cs, second: false, ui: { k: "menu", id: "reset", tab: 0, sel: 1 } } : insert(cs, "0");
  if (a === "sci") {
    if (cs.second) return cs.val !== undefined && cs.justEval && fracParts(cs.val) ? { ...cs, asFrac: true, mixed: !cs.mixed, second: false } : { ...cs, second: false };
    const [t, off] = TPL.sci; return insert(cs, t, off);
  }
  if (a === "table" && cs.second) {
    if (cs.val === undefined || !cs.justEval) return { ...cs, second: false };
    if (cs.ex) return { ...cs, asFrac: !cs.asFrac, second: false };
    return fracParts(cs.val) ? { ...cs, asFrac: !cs.asFrac, mixed: false, second: false } : { ...cs, second: false };
  }
  if (a === "table") return { ...cs, s: cs.tf, cur: cs.tf.length, justEval: false, second: false, ui: { k: "tfn", saved: { s: cs.s, cur: cs.cur } } };
  if (a === "sto") {
    if (cs.second) return { ...cs, second: false, ui: { k: "menu", id: "recall", tab: 0, sel: 0 } };
    return insert(cs, "▸");
  }
  if (a === "var") {
    const prev = cs.s[cs.cur - 1];
    const k = VG.indexOf(prev);
    if (cs.lastVar >= 0 && k === cs.lastVar && !cs.justEval) {
      const n = (k + 1) % VG.length;
      return { ...cs, s: cs.s.slice(0, cs.cur - 1) + VG[n] + cs.s.slice(cs.cur), lastVar: n, second: false };
    }
    return { ...insert(cs, VG[0]), lastVar: 0 };
  }
  if (a === "del") return del(cs);
  if (a === "left") {
    if (cs.s[cs.cur - 1] === SQ && cs.s[cs.cur - 2] === PC) return { ...cs, cur: cs.cur - 2 };
    let c = Math.max(0, cs.cur - 1);
    if (cs.s[c] === FO && cs.s[c - 1] === MX) c -= 1;
    return { ...cs, cur: c };
  }
  if (a === "right") {
    if (cs.s[cs.cur] === PC && cs.s[cs.cur + 1] === SQ) return { ...cs, cur: cs.cur + 2 };
    if (cs.s[cs.cur] === MX) return { ...cs, cur: cs.cur + 2 };
    return { ...cs, cur: Math.min(cs.s.length, cs.cur + 1) };
  }
  if (a === "down") {
    const top = enclosing(cs.s, cs.cur);
    if (!top || top.t !== FO || top.sep >= 0) return cs;
    let depth = 0;
    for (let k = cs.cur; k < cs.s.length; k++) {
      const c = cs.s[k];
      if (OPENERS.includes(c)) depth++;
      else if (CLOSERS.includes(c)) depth--;
      else if (c === SEP && depth === 0) return { ...cs, cur: k + 1 };
    }
    return cs;
  }
  if (a === "up") {
    const top = enclosing(cs.s, cs.cur);
    return top && top.t === FO && top.sep >= 0 ? { ...cs, cur: top.sep } : cs;
  }
  if (a === "fd") {
    if (cs.val === undefined || !cs.justEval) return { ...cs, second: false };
    if (cs.ex) return { ...cs, asFrac: !cs.asFrac, second: false };
    return fracParts(cs.val) ? { ...cs, asFrac: !cs.asFrac, mixed: false } : cs;
  }
  if (a === "eval") {
    if (cs.ui && cs.ui.k === "tfn") {
      return { ...cs, tf: cs.s, s: cs.ui.saved.s, cur: cs.ui.saved.cur, ui: { k: "tset", sel: 0, buf: "" }, second: false };
    }
    if (!cs.s) return cs;
    const sto = /^(.*)▸([ⓧⓨⓩⓣⓐⓑⓒ])$/s.exec(cs.s);
    const dms = !sto && cs.s.endsWith("▸DMS");
    const body = sto ? sto[1] : dms ? cs.s.slice(0, -4) : cs.s;
    try {
      if (!body) throw "Syntax error";
      const v = evaluate(toExpr(body), { ans: cs.ans, vars: cs.vars, angle: cs.set.angle });
      const vars = sto ? { ...cs.vars, [VN[VG.indexOf(sto[2])]]: v } : cs.vars;
      const ex = !sto && !dms ? evaluateExact(toExpr(body), { ans: cs.ans, vars: cs.vars, angle: cs.set.angle }) : null;
      const exact = ex && ex.rad.length ? ex : undefined;
      return { ...cs, vars, ans: v, val: v, ex: exact, err: undefined, dms, mixed: false, asFrac: !!exact || (!sto && !dms && body.includes(FO) && !!fracParts(v)), justEval: true, second: false };
    } catch (e) {
      return { ...cs, err: typeof e === "string" ? e : "Syntax error", val: undefined, justEval: true, second: false };
    }
  }
  if (a.startsWith("k:")) {
    const parts = a.slice(2).split("|");
    const v = cs.second && parts[1] ? parts[1] : parts[0];
    if (v.startsWith("@")) { const [t, off] = TPL[v.slice(1)]; return insert(cs, t, off); }
    return insert(cs, v);
  }
  return cs;
}

function step(cs: CS, a: string): CS {
  const n = step0(cs, a);
  return a === "var" || n.lastVar === -1 ? n : { ...n, lastVar: -1 };
}

// Draw the entry as written math: stacked fractions, raised exponents, root bar, and the cursor.
function draw(s: string, cur: number, classic = false): ReactNode {
  let i = 0, key = 0;
  const box = (parts: ReactNode[], k: number) => (parts.length === 0 || (parts.length === 1 && (parts[0] as { props?: { className?: string } }).props?.className === "cur")
    ? <span className="ph" key={"ph" + k}>{parts}</span>
    : <span key={"bx" + k}>{parts}</span>);
  const seq = (stop: string): ReactNode[] => {
    const out: ReactNode[] = [];
    for (;;) {
      if (i === cur) out.push(<span className="cur" key={key++} />);
      if (i >= s.length || s[i] === stop) return out;
      const c = s[i];
      if (c === MX) { i++; continue; }
      if (VG.indexOf(c) >= 0) { out.push(<i className="var" key={key++}>{VN[VG.indexOf(c)]}</i>); i++; continue; }
      if (c === FO) {
        i++; const a = seq(SEP); i++; const b = seq(FC); i++;
        if (classic) { out.push(<span key={key++}>{a}<span>⌟</span>{b}</span>); continue; }
        out.push(<span className="frac" key={key++}><span className="num">{box(a, key++)}</span><span className="den">{box(b, key++)}</span></span>);
      } else if (c === PO) {
        i++; const e = seq(PC); i++;
        if (classic) { out.push(<span key={key++}>^{e}</span>); continue; }
        out.push(<sup key={key++}>{box(e, key++)}</sup>);
      } else if (c === SQ) {
        i++; const r = seq(SC); i++;
        if (classic) { out.push(<span key={key++}>√({r})</span>); continue; }
        out.push(<span className="rad" key={key++}><span className="rs">√</span><span className="rc">{box(r, key++)}</span></span>);
      } else { out.push(<span key={key++}>{c}</span>); i++; }
    }
  };
  return seq("\u0000");
}

function qNode(c: Q, mathprint: boolean): ReactNode {
  const n = Math.abs(c[0]);
  return c[1] === 1 ? <>{n}</> : mathprint ? <span className="frac"><span className="num">{n}</span><span className="den">{c[1]}</span></span> : <>{n}⌟{c[1]}</>;
}
function ExactView({ ex, mathprint }: { ex: Ex; mathprint: boolean }) {
  // Order matches the NES practice calculator example (−3√10 + 15): radical terms first, whole/fraction part last.
  const parts: { neg: boolean; node: ReactNode }[] = [];
  ex.rad.forEach(([n, c]) => {
    const coef = Math.abs(c[0]) === 1 && c[1] === 1 ? null : qNode(c, mathprint);
    const root = mathprint ? <span className="rad"><span className="rs">√</span><span className="rc">{n}</span></span> : <>√({n})</>;
    parts.push({ neg: c[0] < 0, node: <>{coef}{root}</> });
  });
  if (ex.rat[0] !== 0) parts.push({ neg: ex.rat[0] < 0, node: qNode(ex.rat, mathprint) });
  return (
    <span className="rf">
      {parts.map((p, i) => <span key={i}>{i === 0 ? (p.neg ? "−" : "") : p.neg ? "−" : "+"}{p.node}</span>)}
    </span>
  );
}

function Result({ l, set }: { l: Line; set: Settings }) {
  if (l.err) return <span>{l.err}</span>;
  if (l.val === undefined) return null;
  if (l.ex && l.asFrac) return <ExactView ex={l.ex} mathprint={set.mathprint} />;
  if (l.dms) return <span>{toDMS(l.val, set.angle)}</span>;
  const f = l.asFrac && !l.ex ? fracParts(l.val) : null;
  if (f) {
    const sign = f.neg ? "−" : "";
    const w = Math.floor(f.n / f.d), r = f.n % f.d;
    if (l.mixed && w > 0) {
      return set.mathprint
        ? <span className="rf">{sign}{w}<span className="frac"><span className="num">{r}</span><span className="den">{f.d}</span></span></span>
        : <span>{sign}{w} {r}⌟{f.d}</span>;
    }
    return set.mathprint
      ? <span className="rf">{sign}<span className="frac"><span className="num">{f.n}</span><span className="den">{f.d}</span></span></span>
      : <span>{sign}{f.n}⌟{f.d}</span>;
  }
  const t = fmt(l.val, set.notation, set.dec);
  const m = /^(.*)×10\^(−?\d+)$/.exec(t);
  if (m && set.mathprint) return <span>{m[1]}×10<sup>{m[2]}</sup></span>;
  return <span>{t}</span>;
}

function UIScreen({ cs, u }: { cs: CS; u: UI }) {
  const row = (txt: ReactNode, on = false, k?: string | number) => <div className={"urow" + (on ? " on" : "")} key={k}>{txt}</div>;
  if (u.k === "menu") {
    const m = MENUS[u.id];
    const items = u.id === "recall" ? VN.map((n) => `${n} = ${fmtV(cs, cs.vars[n])}`) : m.items[u.tab];
    const from = Math.min(Math.max(0, u.sel - 2), Math.max(0, items.length - 3));
    return (
      <div className="uscreen">
        <div className="utabs">{m.tabs.map((t, i) => <span key={t} className={i === u.tab ? "on" : ""}>{t}</span>)}{u.id === "clearvar" && <span>All variables?</span>}</div>
        {items.slice(from, from + 3).map((t, j) => row(`${from + j + 1}: ${t}`, from + j === u.sel, j))}
      </div>
    );
  }
  if (u.k === "data") {
    const from = Math.max(0, u.r - 2);
    const rows = [from, from + 1, from + 2];
    return (
      <div className="uscreen dgrid">
        <div className="drow dh"><span /> <span>L1</span><span>L2</span><span>L3</span></div>
        {rows.map((r) => (
          <div className="drow" key={r}>
            <span className="di">{r + 1}</span>
            {[0, 1, 2].map((c) => {
              const here = u.r === r && u.c === c;
              return <span key={c} className={here ? "sel" : ""}>{here && u.buf !== "" ? u.buf.replace("-", "−") : cellText(cs.lists[c][r])}</span>;
            })}
          </div>
        ))}
      </div>
    );
  }
  if (u.k === "cfg") {
    const L = (i: number) => "L" + (i + 1);
    const lines: [string, string][] = u.two
      ? [["X", L(u.xl)], ["Y", L(u.yl)], ["FRQ", u.fl === 0 ? "ONE" : L(u.fl - 1)], ["CALC", "▶ enter"]]
      : [["DATA", L(u.xl)], ["FRQ", u.fl === 0 ? "ONE" : L(u.fl - 1)], ["CALC", "▶ enter"]];
    return (
      <div className="uscreen">
        <div className="utabs"><span className="on">{u.two ? "2-VAR" : "1-VAR"}</span></div>
        {lines.map(([a, b], i) => row(<>{a}: {b}</>, i === u.sel, i))}
      </div>
    );
  }
  if (u.k === "res") {
    return (
      <div className="uscreen">
        <div className="utabs"><span className="on">STATS</span></div>
        {u.lines.slice(u.top, u.top + 3).map((t, i) => row(t, false, i))}
      </div>
    );
  }
  if (u.k === "tset") {
    const val = (i: number, v: number) => (u.sel === i && u.buf !== "" ? u.buf.replace("-", "−") : cellText(v));
    return (
      <div className="uscreen">
        <div className="utabs"><span className="on">TABLE SETUP</span> f(<i className="var">x</i>)={cs.tf.replace(/[⟦⟧⌃⌄⁜]/g, "").replace(/‖/g, "/").replace(/[ⓧⓨⓩⓣⓐⓑⓒ]/g, (c) => VN[VG.indexOf(c)])}</div>
        {row(<>Start = {val(0, cs.tbl.start)}</>, u.sel === 0, 0)}
        {row(<>Step = {val(1, cs.tbl.step)}</>, u.sel === 1, 1)}
        {row(<>{cs.tbl.ask ? "AUTO  [ASK-x]" : "[AUTO]  ASK-x"}</>, u.sel === 2, 2)}
      </div>
    );
  }
  if (u.k === "tbl") {
    const rows = tableRows(cs, u.xs);
    return (
      <div className="uscreen dgrid">
        <div className="drow dh t2"><span>x</span><span>f(x)</span></div>
        {rows.slice(u.top, u.top + 3).map((r, i) => <div className="drow t2" key={i}><span>{cellText(r.x)}</span><span>{r.y}</span></div>)}
        {cs.tbl.ask && <div className="drow t2"><span className="sel">{u.buf === "" ? "x = " : u.buf.replace("-", "−")}</span><span /></div>}
      </div>
    );
  }
  return null;
}

export default function Calculator() {
  const [cs, setCs] = useState<CS>(START);
  const press = (a: string) => setCs((c) => step(c, a));
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    const map: Record<string, string> = { Enter: "eval", "=": "eval", Backspace: "del", Escape: "ac", Delete: "ac", ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", "*": "k:×", "/": "k:÷", "-": "k:−", p: "k:π" };
    if (map[k]) { e.preventDefault(); press(map[k]); return; }
    if (/^[0-9.+()^!]$/.test(k)) { e.preventDefault(); press(k === "^" ? "k:@pow" : "k:" + k); }
  };
  const cur: Line = { s: cs.s, val: cs.val, ex: cs.ex, asFrac: cs.asFrac, mixed: cs.mixed, dms: cs.dms, err: cs.err };
  return (
    <div className="calc" tabIndex={0} onKeyDown={onKey} aria-label="Scientific calculator">
      <div className="cdisp">
        <div className="cmode"><span>{cs.set.angle}</span>{cs.set.dec !== "FLOAT" && <span>FIX</span>}{cs.set.notation !== "NORM" && <span>{cs.set.notation}</span>}<span>{cs.second ? "2ND" : ""}</span></div>
        {cs.off ? <div className="hl muted">&nbsp;</div> : cs.modeOpen ? (
          <div className="mscreen" role="listbox" aria-label="Mode settings">
            {MODE_ROWS.map((row, r) => (
              <div className="mrow" key={r}>
                {row.map((opt, c) => (
                  <span key={opt} role="option" aria-selected={isSelected(cs.set, r, opt)} className={"mopt" + (isSelected(cs.set, r, opt) ? " on" : "") + (cs.mr === r && cs.mc === c ? " cursor" : "")}>{opt}</span>
                ))}
              </div>
            ))}
          </div>
        ) : cs.ui && cs.ui.k !== "tfn" ? <UIScreen cs={cs} u={cs.ui} /> : (
          <>
            {cs.ui && cs.ui.k === "tfn" ? <div className="hl"><b>TABLE</b> &nbsp;f(<i className="var">x</i>) =</div> : cs.hist.slice(-1).map((h, i) => (
              <div className="hl" key={i}><span className="ent">{draw(h.s, -1, !cs.set.mathprint)}</span><span className="rs2"><Result l={h} set={cs.set} /></span></div>
            ))}
            <div className="hl"><span className="ent">{draw(cs.s, cs.cur, !cs.set.mathprint)}</span></div>
            <div className="hl r" aria-live="polite">{cs.justEval ? <Result l={cur} set={cs.set} /> : null}</div>
          </>
        )}
      </div>
      <div className={"ckeys" + (cs.second ? " s2" : "")}>
        <div className="pad" aria-label="Arrow keys">
          <button type="button" className="ar u" aria-label="Up" onClick={() => press("up")}>▲</button>
          <button type="button" className="ar l" aria-label="Left" onClick={() => press("left")}>◀</button>
          <button type="button" className="ar r" aria-label="Right" onClick={() => press("right")}>▶</button>
          <button type="button" className="ar d" aria-label="Down" onClick={() => press("down")}>▼</button>
        </div>
        {ROWS.flatMap((row, ri) => row.map((k, ci) => k ? (
          <button key={ri + "-" + ci} type="button" data-k={k[0]} style={{ gridRow: ri + 1, gridColumn: ci + 1 }} className={"ck " + k[3]} onClick={() => press(k[2])}>
            <i>{k[1] || " "}</i>{k[0]}
          </button>
        ) : null))}
      </div>
      <p className="muted small">
        Practice copy of the TI-30XS style calculator.{" "}
        <a href={OFFICIAL_CALC_URL} target="_blank" rel="noopener noreferrer">NES calculator tutorial (PDF)</a>
      </p>
    </div>
  );
}
