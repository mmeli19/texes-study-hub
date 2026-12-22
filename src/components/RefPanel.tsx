import { useEffect, useState } from "react";
import type { KeyboardEvent } from "react";
import { useLocation } from "react-router-dom";
import { evaluate, fmt, frac } from "../lib/calc";
import { FORMULAS, OFFICIAL_CALC_URL, OFFICIAL_SHEET_URL } from "../lib/formulas";

// Floating Formulas + Calculator panel, shown on every Mathematics 4-8 (115) page.
// It lives in Layout, so the calculator keeps its state when you change pages.

type Key = [label: string, second: string, action: string, cls: string] | null;
const ROWS: Key[][] = [
  [["2nd", "", "second", "fn"], ["mode", "quit", "mode", "fn"], ["delete", "insert", "del", "warn"], null, null],
  [["log", "10ˣ", "fn:log(|10^(", "fn"], ["prb", "", "prb", "fn"], ["data", "stat", "dis", "fn dis"], null, null],
  [["ln", "eˣ", "fn:ln(|e^(", "fn"], ["n/d", "", "ins:÷", "fn"], ["×10ⁿ", "", "ins:×10^(", "fn"], ["table", "", "dis", "fn dis"], ["clear", "", "ac", "warn"]],
  [["π", "", "ins:π", "fn"], ["sin", "sin⁻¹", "fn:sin(|asin(", "fn"], ["cos", "cos⁻¹", "fn:cos(|acos(", "fn"], ["tan", "tan⁻¹", "fn:tan(|atan(", "fn"], ["÷", "", "ins:÷", "op"]],
  [["^", "", "ins:^", "fn"], ["x⁻¹", "", "ins:^(−1)", "fn"], ["(", "", "ins:(", "fn"], [")", "", "ins:)", "fn"], ["×", "", "ins:×", "op"]],
  [["x²", "√", "fn:^2|√(", "fn"], ["7", "", "ins:7", ""], ["8", "", "ins:8", ""], ["9", "", "ins:9", ""], ["−", "", "ins:−", "op"]],
  [["x", "", "ins:x", "fn"], ["4", "", "ins:4", ""], ["5", "", "ins:5", ""], ["6", "", "ins:6", ""], ["+", "", "ins:+", "op"]],
  [["sto▸", "", "dis", "fn dis"], ["1", "", "ins:1", ""], ["2", "", "ins:2", ""], ["3", "", "ins:3", ""], ["◂▸", "", "frac", "fn"]],
  [["on", "", "ac", "fn"], ["0", "", "ins:0", ""], [".", "", "ins:.", ""], ["(−)", "ans", "fn:−|Ans", "fn"], ["enter", "", "eval", "eq"]],
];

interface CS {
  expr: string; res: string; ans?: number; lastVal?: number;
  showFrac: boolean; justEval: boolean; second: boolean; deg: boolean;
  hist: { e: string; r: string }[];
}
const START: CS = { expr: "", res: "", showFrac: false, justEval: false, second: false, deg: true, hist: [] };

function step(cs: CS, a: string): CS {
  if (a === "second") return { ...cs, second: !cs.second };
  if (a === "mode") return { ...cs, deg: !cs.deg };
  if (a === "ac") return { ...cs, expr: "", res: "", justEval: false, hist: [] };
  if (a === "del") {
    return { ...cs, expr: cs.expr.replace(/(sqrt\(|asin\(|acos\(|atan\(|sin\(|cos\(|tan\(|log\(|ln\(|abs\(|√\(|Ans| nCr | nPr |.)$/, "") };
  }
  if (a === "eval") {
    if (!cs.expr) return cs;
    try {
      const v = evaluate(cs.expr, { ans: cs.ans, deg: cs.deg });
      return { ...cs, ans: v, lastVal: v, showFrac: false, res: fmt(v), justEval: true };
    } catch (e) {
      return { ...cs, res: typeof e === "string" ? e : "Syntax error", justEval: false };
    }
  }
  if (a === "frac") {
    if (cs.lastVal === undefined) return cs;
    const showFrac = !cs.showFrac;
    return { ...cs, showFrac, res: showFrac ? frac(cs.lastVal) || fmt(cs.lastVal) : fmt(cs.lastVal) };
  }
  let txt: string | null = null;
  let second = cs.second;
  if (a.startsWith("fn:")) {
    const parts = a.slice(3).split("|");
    txt = cs.second ? parts[1] : parts[0];
    second = false;
  } else if (a.startsWith("ins:")) txt = a.slice(4);
  if (txt === null) return cs;
  if (cs.justEval) {
    const hist = cs.expr ? [...cs.hist, { e: cs.expr, r: cs.res }] : cs.hist;
    const opStart = /^( nCr | nPr |[+×÷^!−])/.test(txt);
    return { ...cs, hist, second, expr: opStart && cs.ans !== undefined ? "Ans" + txt : txt, res: "", justEval: false };
  }
  return { ...cs, second, expr: cs.expr + txt };
}

const sup = (s: string) => s.replace(/\^2/g, "²").replace(/\^3/g, "³").replace(/\^\(−1\)/g, "⁻¹");

function Calculator() {
  const [cs, setCs] = useState<CS>(START);
  const [prb, setPrb] = useState(false);
  const press = (a: string) => {
    if (a === "prb") { setPrb((v) => !v); return; }
    setCs((c) => step(c, a));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key;
    const map: Record<string, string> = { Enter: "eval", "=": "eval", Backspace: "del", Escape: "ac", Delete: "ac", "*": "ins:×", "/": "ins:÷", "-": "ins:−", p: "ins:π" };
    if (map[k]) { e.preventDefault(); press(map[k]); return; }
    if (/^[0-9.+()^!]$/.test(k)) { e.preventDefault(); press("ins:" + k); }
  };
  return (
    <div className="calc" tabIndex={0} onKeyDown={onKey} aria-label="Scientific calculator">
      <div className="cdisp">
        <div className="cmode"><span>{cs.deg ? "DEG" : "RAD"}</span><span>{cs.second ? "2nd" : ""}</span></div>
        <div className="cexp">
          {cs.hist.slice(-2).map((h, i) => <div className="hl" key={i}><span>{sup(h.e)}</span><span>{h.r}</span></div>)}
          <div className="hl"><span>{sup(cs.expr)}</span></div>
        </div>
        <div className="cres" aria-live="polite">{cs.res}</div>
      </div>
      {prb && (
        <div className="row">
          {[[" nPr ", "nPr"], [" nCr ", "nCr"], ["!", "!"]].map(([ins, label]) => (
            <button key={label} type="button" className="btn sm" onClick={() => { press("ins:" + ins); setPrb(false); }}>{label}</button>
          ))}
        </div>
      )}
      <div className={"ckeys" + (cs.second ? " s2" : "")}>
        {ROWS.flat().map((k, i) => k ? (
          <button key={i} type="button" data-k={k[0]} className={"ck " + k[3]} disabled={k[2] === "dis"} title={k[2] === "dis" ? "Not simulated here" : undefined} onClick={() => press(k[2])}>
            <i>{k[1] || " "}</i>{k[0]}
          </button>
        ) : <span key={i} />)}
      </div>
      <p className="muted small">
        Modeled on the TI-30XS MultiView, which NES says its on-screen scientific calculator is similar to. It is my copy, not NES's, so some behavior differs.
        The gray keys (data, table, sto) are not simulated, prb opens an nPr / nCr / ! menu, and n/d types a divide sign instead of a fraction box.
        Practice on the real one before test day:{" "}
        <a href={OFFICIAL_CALC_URL} target="_blank" rel="noopener noreferrer">NES calculator tutorial (PDF)</a>.
      </p>
    </div>
  );
}

function Formulas() {
  const groups: { kind: "sheet" | "check" | "memo"; head: string; badge: string }[] = [
    { kind: "sheet", head: "Given on the exam sheet", badge: "GIVEN" },
    { kind: "check", head: "Check on the real sheet", badge: "CHECK" },
    { kind: "memo", head: "Not on the sheet: memorize", badge: "MEMORIZE" },
  ];
  return (
    <div>
      <p className="muted small">
        The first group is copied from the official NES Definitions and Formulas page for exam 115. I could not read a few details cleanly, listed under CHECK, so compare with the real page:{" "}
        <a href={OFFICIAL_SHEET_URL} target="_blank" rel="noopener noreferrer">official sheet (PDF)</a>.
        The MEMORIZE group is my own list of things that are not on the sheet, not from NES.
      </p>
      {groups.map((g) => (
        <section key={g.kind}>
          <h3 className="fhead">{g.head}<span className={"badge " + g.kind}>{g.badge}</span></h3>
          {FORMULAS.filter((s) => s.kind === g.kind).map((s) => (
            <div className="fsec" key={s.title}>
              <h4>{s.title}</h4>
              <ul>{s.items.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          ))}
        </section>
      ))}
    </div>
  );
}

export default function RefPanel() {
  const { pathname } = useLocation();
  const on = pathname === "/math" || pathname.startsWith("/math/");
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"form" | "calc">("calc");
  const [h, setH] = useState(46);

  useEffect(() => {
    document.body.classList.toggle("refopen", on && open);
    return () => document.body.classList.remove("refopen");
  }, [on, open]);
  useEffect(() => { document.documentElement.style.setProperty("--refh", h + "vh"); }, [h]);

  if (!on) return null;
  if (!open) {
    return (
      <div id="refdock">
        <button type="button" className="btn pri" onClick={() => { setTab("form"); setOpen(true); }}>Formulas</button>
        <button type="button" className="btn pri" onClick={() => { setTab("calc"); setOpen(true); }}>Calculator</button>
      </div>
    );
  }
  return (
    <aside id="refpanel" aria-label="Formulas and calculator">
      <div className="rhead">
        <button type="button" className="btn sm" aria-pressed={tab === "form"} onClick={() => setTab("form")}>Formulas</button>
        <button type="button" className="btn sm" aria-pressed={tab === "calc"} onClick={() => setTab("calc")}>Calculator</button>
        <span className="sp" />
        <button type="button" className="btn sm" aria-label="Change panel height" title="Change panel height" onClick={() => setH((v) => (v >= 60 ? 34 : v + 13))}>↕</button>
        <button type="button" className="btn sm" onClick={() => setOpen(false)}>Close</button>
      </div>
      <div className="rbody">{tab === "form" ? <Formulas /> : <Calculator />}</div>
    </aside>
  );
}
