import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import Calculator from "./Calculator";
import { FORMULAS, OFFICIAL_SHEET_URL } from "../lib/formulas";

// Floating Formulas + Calculator panel, shown on every Mathematics 4-8 (115) page.
// It lives in Layout, so the calculator keeps its state when you change pages.

function Formulas() {
  const groups: { kind: "sheet" | "memo"; head: string; badge: string }[] = [
    { kind: "sheet", head: "Given on the exam sheet", badge: "GIVEN" },
    { kind: "memo", head: "Not on the sheet: memorize", badge: "MEMORIZE" },
  ];
  return (
    <div>
      <p className="muted small">
        The GIVEN group matches the official NES Definitions and Formulas page for exam 115 (checked against the PDF).
        On the real exam you open it with the Reference Materials icon in the lower-left corner of the screen.{" "}
        <a href={OFFICIAL_SHEET_URL} target="_blank" rel="noopener noreferrer">Official sheet (PDF)</a>.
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
