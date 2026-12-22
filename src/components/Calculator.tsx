import { useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { evaluate, fmt, fracParts } from "../lib/calc";
import type { Angle, Decimals, Notation } from "../lib/calc";
import { OFFICIAL_CALC_URL } from "../lib/formulas";

// On-screen scientific calculator modeled on the TI-30XS MultiView, which is what NES says its calculator is similar to.
// The entry line is edited with a cursor. Fractions, exponents and roots are "boxes" you move through with the arrow pad.

const FO = "⟦", SEP = "‖", FC = "⟧"; // fraction open, divider, close
const PO = "⌃", PC = "⌄"; // exponent open, close
const SQ = "√", SC = "⟯"; // root open, close
const OPENERS = [FO, PO, SQ], CLOSERS = [FC, PC, SC];

const TPL: Record<string, [string, number]> = {
  frac: [FO + SEP + FC, 1], pow: [PO + PC, 1], sq: [PO + "2" + PC, 3], inv: [PO + "−1" + PC, 4],
  sqrt: [SQ + SC, 1], root: [PO + PC + SQ + SC, 1], tenx: ["10" + PO + PC, 3], ex: ["e" + PO + PC, 2], sci: ["×10" + PO + PC, 4],
};

type Key = [label: string, second: string, action: string, cls: string] | null;
const ROWS: Key[][] = [
  [["2nd", "", "second", "fn"], ["mode", "quit", "mode", "fn"], ["delete", "insert", "del", "warn"], null, null],
  [["log", "10ˣ", "k:log(|@tenx", "fn"], ["prb", "angle", "prb", "fn"], ["data", "stat", "dis", "fn dis"], null, null],
  [["ln", "eˣ", "k:ln(|@ex", "fn"], ["n/d", "Un/d", "k:@frac", "fn"], ["×10ⁿ", "", "k:@sci", "fn"], ["table", "", "dis", "fn dis"], ["clear", "", "ac", "warn"]],
  [["π", "", "k:π", "fn"], ["sin", "sin⁻¹", "k:sin(|asin(", "fn"], ["cos", "cos⁻¹", "k:cos(|acos(", "fn"], ["tan", "tan⁻¹", "k:tan(|atan(", "fn"], ["÷", "", "k:÷", "op"]],
  [["^", "ˣ√", "k:@pow|@root", "fn"], ["x⁻¹", "", "k:@inv", "fn"], ["(", "", "k:(", "fn"], [")", "", "k:)", "fn"], ["×", "", "k:×", "op"]],
  [["x²", "√", "k:@sq|@sqrt", "fn"], ["7", "", "k:7", ""], ["8", "", "k:8", ""], ["9", "", "k:9", ""], ["−", "", "k:−", "op"]],
  [["x", "", "dis", "fn dis"], ["4", "", "k:4", ""], ["5", "", "k:5", ""], ["6", "", "k:6", ""], ["+", "", "k:+", "op"]],
  [["sto▸", "recall", "dis", "fn dis"], ["1", "", "k:1", ""], ["2", "", "k:2", ""], ["3", "", "k:3", ""], ["◂▸", "", "fd", "fn"]],
  [["on", "off", "ac", "fn"], ["0", "", "k:0", ""], [".", "", "k:.", ""], ["(−)", "ans", "k:−|Ans", "fn"], ["enter", "", "eval", "eq"]],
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

interface Line { s: string; val?: number; asFrac?: boolean; err?: string }
interface CS { s: string; cur: number; ans?: number; val?: number; asFrac: boolean; err?: string; justEval: boolean; second: boolean; set: Settings; modeOpen: boolean; mr: number; mc: number; hist: Line[] }
const START: CS = { s: "", cur: 0, asFrac: false, justEval: false, second: false, set: DEFAULTS, modeOpen: false, mr: 0, mc: 0, hist: [] };

// Turn the boxed entry into a plain expression for the engine.
function toExpr(s: string): string {
  let i = 0;
  const seq = (stop: string): string => {
    let out = "";
    while (i < s.length && s[i] !== stop) {
      const c = s[i];
      if (c === FO) { i++; const a = seq(SEP); i++; const b = seq(FC); i++; out += `((${a})÷(${b}))`; }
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
    const opStart = /^( nCr | nPr |[+×÷^!−])/.test(text);
    const hist = cs.s ? [...cs.hist, { s: cs.s, val: cs.val, asFrac: cs.asFrac, err: cs.err }] : cs.hist;
    const s = opStart && cs.ans !== undefined ? "Ans" : "";
    base = { ...cs, hist, s, cur: s.length, err: undefined, val: undefined, justEval: false };
  }
  return { ...base, s: base.s.slice(0, base.cur) + text + base.s.slice(base.cur), cur: base.cur + off, second: false };
}

function del(cs: CS): CS {
  const { s, cur } = cs;
  if (cur === 0) return cs;
  const prev = s[cur - 1];
  if (CLOSERS.includes(prev) || prev === SEP) return { ...cs, cur: cur - 1 };
  if (prev === FO) return s.slice(cur - 1, cur + 2) === FO + SEP + FC ? { ...cs, s: s.slice(0, cur - 1) + s.slice(cur + 2), cur: cur - 1 } : { ...cs, cur: cur - 1 };
  if (prev === PO) return s[cur] === PC ? { ...cs, s: s.slice(0, cur - 1) + s.slice(cur + 1), cur: cur - 1 } : { ...cs, cur: cur - 1 };
  if (prev === SQ && s[cur - 2] === PC) return { ...cs, cur: cur - 2 };
  if (prev === SQ) return s[cur] === SC ? { ...cs, s: s.slice(0, cur - 1) + s.slice(cur + 1), cur: cur - 1 } : { ...cs, cur: cur - 1 };
  const m = /(asin\(|acos\(|atan\(|sin\(|cos\(|tan\(|log\(|ln\(|Ans| nCr | nPr |.)$/.exec(s.slice(0, cur));
  const n = m ? m[0].length : 1;
  return { ...cs, s: s.slice(0, cur - n) + s.slice(cur), cur: cur - n };
}

function step(cs: CS, a: string): CS {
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
  if (a === "second") return { ...cs, second: !cs.second };
  if (a === "mode") {
    const r = 0;
    const c = Math.max(0, MODE_ROWS[0].indexOf(cs.set.angle));
    return { ...cs, modeOpen: true, mr: r, mc: c, second: false };
  }
  if (a === "ac") return { ...START, set: cs.set };
  if (a === "del") return del(cs);
  if (a === "left") {
    if (cs.s[cs.cur - 1] === SQ && cs.s[cs.cur - 2] === PC) return { ...cs, cur: cs.cur - 2 };
    return { ...cs, cur: Math.max(0, cs.cur - 1) };
  }
  if (a === "right") {
    if (cs.s[cs.cur] === PC && cs.s[cs.cur + 1] === SQ) return { ...cs, cur: cs.cur + 2 };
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
    if (cs.val === undefined || !cs.justEval) return cs;
    return fracParts(cs.val) ? { ...cs, asFrac: !cs.asFrac } : cs;
  }
  if (a === "eval") {
    if (!cs.s) return cs;
    try {
      const v = evaluate(toExpr(cs.s), { ans: cs.ans, angle: cs.set.angle });
      return { ...cs, ans: v, val: v, err: undefined, asFrac: cs.s.includes(FO) && !!fracParts(v), justEval: true, second: false };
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

// Draw the entry as written math: stacked fractions, raised exponents, root bar, and the cursor.
function draw(s: string, cur: number, classic = false): ReactNode {
  let i = 0, key = 0;
  const seq = (stop: string): ReactNode[] => {
    const out: ReactNode[] = [];
    for (;;) {
      if (i === cur) out.push(<span className="cur" key={key++} />);
      if (i >= s.length || s[i] === stop) return out;
      const c = s[i];
      if (c === FO) {
        i++; const a = seq(SEP); i++; const b = seq(FC); i++;
        if (classic) { out.push(<span key={key++}>{a}<span>⌟</span>{b}</span>); continue; }
        out.push(<span className="frac" key={key++}><span className="num">{a}</span><span className="den">{b}</span></span>);
      } else if (c === PO) {
        i++; const e = seq(PC); i++;
        if (classic) { out.push(<span key={key++}>^{e}</span>); continue; }
        out.push(<sup key={key++}>{e}</sup>);
      } else if (c === SQ) {
        i++; const r = seq(SC); i++;
        if (classic) { out.push(<span key={key++}>√({r})</span>); continue; }
        out.push(<span className="rad" key={key++}><span className="rs">√</span><span className="rc">{r}</span></span>);
      } else { out.push(<span key={key++}>{c}</span>); i++; }
    }
  };
  return seq("\u0000");
}

function Result({ l, set }: { l: Line; set: Settings }) {
  if (l.err) return <span>{l.err}</span>;
  if (l.val === undefined) return null;
  const f = l.asFrac ? fracParts(l.val) : null;
  if (f) {
    return set.mathprint
      ? <span className="rf">{f.neg ? "−" : ""}<span className="frac"><span className="num">{f.n}</span><span className="den">{f.d}</span></span></span>
      : <span>{f.neg ? "−" : ""}{f.n}⌟{f.d}</span>;
  }
  const t = fmt(l.val, set.notation, set.dec);
  const m = /^(.*)×10\^(−?\d+)$/.exec(t);
  if (m && set.mathprint) return <span>{m[1]}×10<sup>{m[2]}</sup></span>;
  return <span>{t}</span>;
}

export default function Calculator() {
  const [cs, setCs] = useState<CS>(START);
  const [prb, setPrb] = useState(false);
  const press = (a: string) => {
    if (a === "prb") { setPrb((v) => !v); return; }
    setCs((c) => step(c, a));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    const map: Record<string, string> = { Enter: "eval", "=": "eval", Backspace: "del", Escape: "ac", Delete: "ac", ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down", "*": "k:×", "/": "k:÷", "-": "k:−", p: "k:π" };
    if (map[k]) { e.preventDefault(); press(map[k]); return; }
    if (/^[0-9.+()^!]$/.test(k)) { e.preventDefault(); press(k === "^" ? "k:@pow" : "k:" + k); }
  };
  const cur: Line = { s: cs.s, val: cs.val, asFrac: cs.asFrac, err: cs.err };
  return (
    <div className="calc" tabIndex={0} onKeyDown={onKey} aria-label="Scientific calculator">
      <div className="cdisp">
        <div className="cmode"><span>{cs.set.angle}</span>{cs.set.dec !== "FLOAT" && <span>FIX</span>}{cs.set.notation !== "NORM" && <span>{cs.set.notation}</span>}<span>{cs.second ? "2ND" : ""}</span></div>
        {cs.modeOpen ? (
          <div className="mscreen" role="listbox" aria-label="Mode settings">
            {MODE_ROWS.map((row, r) => (
              <div className="mrow" key={r}>
                {row.map((opt, c) => (
                  <span key={opt} role="option" aria-selected={isSelected(cs.set, r, opt)} className={"mopt" + (isSelected(cs.set, r, opt) ? " on" : "") + (cs.mr === r && cs.mc === c ? " cursor" : "")}>{opt}</span>
                ))}
              </div>
            ))}
          </div>
        ) : (
          <>
            {cs.hist.slice(-1).map((h, i) => (
              <div className="hl" key={i}><span className="ent">{draw(h.s, -1, !cs.set.mathprint)}</span><span className="rs2"><Result l={h} set={cs.set} /></span></div>
            ))}
            <div className="hl"><span className="ent">{draw(cs.s, cs.cur, !cs.set.mathprint)}</span></div>
            <div className="hl r" aria-live="polite">{cs.justEval ? <Result l={cur} set={cs.set} /> : null}</div>
          </>
        )}
      </div>
      {prb && (
        <div className="row">
          {[[" nPr ", "nPr"], [" nCr ", "nCr"], ["!", "!"]].map(([t, label]) => (
            <button key={label} type="button" className="btn sm" onClick={() => { press("k:" + t); setPrb(false); }}>{label}</button>
          ))}
        </div>
      )}
      <div className={"ckeys" + (cs.second ? " s2" : "")}>
        <div className="pad" aria-label="Arrow keys">
          <button type="button" className="ar u" aria-label="Up" onClick={() => press("up")}>▲</button>
          <button type="button" className="ar l" aria-label="Left" onClick={() => press("left")}>◀</button>
          <button type="button" className="ar r" aria-label="Right" onClick={() => press("right")}>▶</button>
          <button type="button" className="ar d" aria-label="Down" onClick={() => press("down")}>▼</button>
        </div>
        {ROWS.flatMap((row, ri) => row.map((k, ci) => k ? (
          <button key={ri + "-" + ci} type="button" data-k={k[0]} style={{ gridRow: ri + 1, gridColumn: ci + 1 }} className={"ck " + k[3]} disabled={k[2] === "dis"} title={k[2] === "dis" ? "Not simulated here" : undefined} onClick={() => press(k[2])}>
            <i>{k[1] || " "}</i>{k[0]}
          </button>
        ) : null))}
      </div>
      <p className="muted small">
        How to use it: <b>n/d</b> opens a fraction. Type the top, press <b>▼</b> for the bottom, then <b>▶</b> to leave the fraction.
        <b> ^</b> opens an exponent box and <b>x²</b>, <b>x⁻¹</b> fill it for you; use <b>▶</b> to leave a box. <b>2nd</b> then <b>x²</b> is the square root, and <b>2nd</b> then <b>^</b> is any root (index first).{" "}
        <b>mode</b> opens the settings screen: move with the arrows, press <b>enter</b> to pick one, and <b>clear</b> to go back. <b>◂▸</b> switches an answer between fraction and decimal. Typing is allowed too: digits, + − * / ( ), Enter, Backspace and the arrow keys.
      </p>
      <p className="muted small">
        This is modeled on the TI-30XS MultiView, which NES says its on-screen scientific calculator is similar to, but it is my copy, so some behavior differs.
        Not simulated: data, table, the x/variable key, sto▸/recall, mixed-number entry, and the rest of the mode and settings menus. In CLASSIC mode I show a fraction as 3⌟4, which I have not compared with the real screen.
        Practice on the real one before test day:{" "}
        <a href={OFFICIAL_CALC_URL} target="_blank" rel="noopener noreferrer">NES calculator tutorial (PDF)</a>.
      </p>
    </div>
  );
}
