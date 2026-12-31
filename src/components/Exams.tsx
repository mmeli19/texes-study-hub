import CalcBadge from "./CalcBadge";
import Why from "./Why";
import { useCallback, useEffect, useRef, useState } from "react";
import { useStore } from "../lib/store";
import { CAUSES, buildExam, emptyTests, emptyWeak, fmtT, newActive, pct, recordWeak } from "../lib/logic";
import type { ActiveExam, RunRec, SeenData, Subject, TestsData, WeakData } from "../lib/types";

const TIMES: [number, string][] = [[17100, "Full exam length: 4 h 45 min (recommended)"], [16200, "4 h 30 min (leaves 15 min to review)"], [10800, "3 h"], [3600, "1 h"], [0, "Untimed"]];

export default function Exams({ sub }: { sub: Subject }) {
  const { get, set } = useStore();
  const tests = get<TestsData>(sub.id, "tests", emptyTests());
  const seen = get<SeenData>(sub.id, "seen", {});
  const weak = get<WeakData>(sub.id, "weak", emptyWeak());
  const [size, setSize] = useState(100);
  const [limit, setLimit] = useState(17100);
  const [exam, setExam] = useState<ActiveExam | null>(tests.active);
  const [result, setResult] = useState<{ rec: RunRec; exam: ActiveExam; test: number } | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [filter, setFilter] = useState<"all" | "wrong" | "flag">("all");
  const examRef = useRef(exam); examRef.current = exam;
  const testsRef = useRef(tests); testsRef.current = tests;

  useEffect(() => { if (!exam && !result && tests.active) setExam(tests.active); }, [tests.active]); // eslint-disable-line react-hooks/exhaustive-deps
  const persist = useCallback((a: ActiveExam | null) => set(sub.id, "tests", { ...testsRef.current, active: a }), [set, sub.id]);

  const start = (sz: number = size, lim: number = limit) => {
    const qs = buildExam(sub, sz, seen);
    const sn = { ...seen }; qs.forEach((q) => { sn[q.id] = (sn[q.id] || 0) + 1; });
    set(sub.id, "seen", sn);
    const n = Object.keys(tests.hist).reduce((m, k) => Math.max(m, +k), 0) + 1;
    const a = newActive(n, qs, lim); setExam(a); setResult(null); setConfirm(false); persist(a);
  };

  const finish = useCallback(() => {
    const a = examRef.current; if (!a) return;
    const nd = sub.doms.length, dom = new Array(nd).fill(0), tot = new Array(nd).fill(0);
    let score = 0;
    a.qs.forEach((q, i) => { tot[q.d]++; if (a.ans[i] === q.a) { score++; dom[q.d]++; } });
    const rec: RunRec = { score, total: a.qs.length, date: new Date().toISOString().slice(0, 10), used: Math.round(a.used), limit: a.limit, dom, tot };
    const hist = { ...testsRef.current.hist, [a.test]: [...(testsRef.current.hist[a.test] || []), rec] };
    set(sub.id, "tests", { hist, active: null });
    set(sub.id, "weak", recordWeak(weak, a.qs, a.ans));
    setResult({ rec, exam: a, test: a.test }); setExam(null); setConfirm(false); setFilter("all");
  }, [set, sub, weak]);
  const finishRef = useRef(finish); finishRef.current = finish;

  // timer: runs while an exam is open; progress is saved every 10 seconds
  useEffect(() => {
    if (!exam) return;
    let last = Date.now(), n = 0;
    const id = window.setInterval(() => {
      const a = examRef.current; if (!a) return;
      const now = Date.now(), dt = Math.min(5, (now - last) / 1000); last = now;
      const next = { ...a, used: a.used + dt, remain: a.limit > 0 ? a.remain - dt : a.remain };
      examRef.current = next; setExam(next);
      if (a.limit > 0 && next.remain <= 0) { finishRef.current(); return; }
      if (++n % 10 === 0) persist(next);
    }, 1000);
    return () => window.clearInterval(id);
  }, [!!exam]); // eslint-disable-line react-hooks/exhaustive-deps

  const upd = (p: Partial<ActiveExam>) => { const a = examRef.current; if (!a) return; const n = { ...a, ...p }; examRef.current = n; setExam(n); persist(n); };
  const pick = (i: number) => { const a = examRef.current!; const ans = a.ans.slice(); ans[a.cur] = i; upd({ ans }); };
  useEffect(() => {
    if (!exam) return;
    const h = (e: KeyboardEvent) => {
      const a = examRef.current; if (!a || (e.target as HTMLElement).tagName === "INPUT") return;
      const k = e.key.toLowerCase(), map: Record<string, number> = { "1": 0, "2": 1, "3": 2, "4": 3, a: 0, b: 1, c: 2, d: 3 };
      if (k in map) pick(map[k]);
      else if (e.key === "ArrowRight" && a.cur < a.qs.length - 1) upd({ cur: a.cur + 1 });
      else if (e.key === "ArrowLeft" && a.cur > 0) upd({ cur: a.cur - 1 });
      else if (k === "f") { const flag = a.flag.slice(); flag[a.cur] = !flag[a.cur]; upd({ flag }); }
    };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, [!!exam]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---------- running ----------
  if (exam) {
    const q = exam.qs[exam.cur], n = exam.qs.length;
    const answered = exam.ans.filter((x) => x >= 0).length, flagged = exam.flag.filter(Boolean).length;
    return (
      <section className="stack">
        <div className="card">
          <div className="row between">
            <span><b>Exam {exam.test}</b> · {answered}/{n} answered</span>
            <span className={"timer" + (exam.limit > 0 && exam.remain < 600 ? " low" : "")} aria-label="Timer">{exam.limit > 0 ? fmtT(exam.remain) : fmtT(exam.used)}</span>
          </div>
          <div className="qmap">
            {exam.qs.map((_, i) => <button key={i} className={`qm${i === exam.cur ? " cur" : ""}${exam.ans[i] >= 0 ? " ans" : ""}${exam.flag[i] ? " flag" : ""}`} onClick={() => upd({ cur: i })} aria-label={`Question ${i + 1}`}>{i + 1}</button>)}
          </div>
        </div>
        <div className="card">
          <div className="row between muted small"><span>Question {exam.cur + 1} of {n} · {sub.doms[q.d].name}</span>
            <button className={"btn sm" + (exam.flag[exam.cur] ? " warn" : "")} onClick={() => { const flag = exam.flag.slice(); flag[exam.cur] = !flag[exam.cur]; upd({ flag }); }}>{exam.flag[exam.cur] ? "Flagged" : "Flag for review"}</button></div>
          <p className="qtext">{q.q}</p>
          <div className="opts">
            {q.o.map((o, i) => (
              <button key={i} className={"opt" + (exam.ans[exam.cur] === i ? " sel" : "")} onClick={() => pick(i)}><b>{"ABCD"[i]}</b><span>{o}</span></button>
            ))}
          </div>
          <div className="row">
            <button className="btn" disabled={exam.cur === 0} onClick={() => upd({ cur: exam.cur - 1 })}>Previous</button>
            <button className="btn" disabled={exam.cur === n - 1} onClick={() => upd({ cur: exam.cur + 1 })}>Next</button>
            <button className="btn pri" onClick={() => setConfirm(true)}>Finish test</button>
          </div>
        </div>
        {confirm && (
          <div className="card warnbox">
            <p><b>Submit exam {exam.test}?</b> {n - answered} unanswered and {flagged} flagged. You cannot change answers after you submit.</p>
            <div className="row"><button className="btn pri" onClick={finish}>Submit and see results</button><button className="btn" onClick={() => setConfirm(false)}>Keep working</button></div>
          </div>
        )}
        <p className="muted small">Keys: 1-4 or A-D to answer, arrows to move, F to flag. Your progress is saved as you go, and the timer pauses if you close this page.</p>
      </section>
    );
  }

  // ---------- result ----------
  if (result) {
    const { rec, exam: ex } = result;
    const items = ex.qs.map((q, i) => ({ q, i, a: ex.ans[i], ok: ex.ans[i] === q.a })).filter((x) => filter === "all" || (filter === "wrong" ? !x.ok : ex.flag[x.i]));
    const setCause = (id: string, cause: string) => {
      const e = weak.q[id]; if (!e) return;
      set(sub.id, "weak", { ...weak, q: { ...weak.q, [id]: { ...e, cause: e.cause === cause ? "" : cause } } });
    };
    return (
      <section className="stack">
        <div className="card">
          <h2>Exam {result.test} result: {rec.score} of {rec.total} ({pct(rec.score, rec.total)}%)</h2>
          <p className="muted">Time used: {fmtT(rec.used)}{rec.limit ? " of " + fmtT(rec.limit) : ""}. The real exam reports a scaled score from 100 to 300, with 240 needed to pass. A raw percent here cannot be converted to that, so use it to spot weak domains, not to predict your score.</p>
          <table><thead><tr><th>Domain</th><th>Correct</th><th /></tr></thead><tbody>{sub.doms.map((d, i) => <tr key={i}><td>{d.name}</td><td>{rec.dom[i]}/{rec.tot[i]} ({pct(rec.dom[i], rec.tot[i])}%)</td><td style={{ width: "35%" }}><div className="bar"><i style={{ width: pct(rec.dom[i], rec.tot[i]) + "%" }} /></div></td></tr>)}</tbody></table>
          {(() => {
            const order = sub.doms.map((d, i) => ({ d, i, p: rec.tot[i] ? rec.dom[i] / rec.tot[i] : 1, w: sub.quota[100][i] })).filter((x) => rec.tot[x.i] > 0).sort((a, b) => a.p - b.p || b.w - a.w);
            const miss: Record<string, [number, number]> = {};
            ex.qs.forEach((q, i) => { const m = miss[q.c] || [0, 0]; m[1]++; if (ex.ans[i] === q.a) m[0]++; miss[q.c] = m; });
            const topics = Object.entries(miss).filter(([, m]) => m[0] < m[1]).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1] || b[1][1] - a[1][1]).slice(0, 8);
            return (
              <div className="warnbox card">
                <h3>Study these first, in this order</h3>
                <ol>{order.map((x) => <li key={x.i}><b>{x.d.name}</b>: {rec.dom[x.i]}/{rec.tot[x.i]} ({Math.round(x.p * 100)}%), {x.d.w}</li>)}</ol>
                {topics.length > 0 && <><p className="small"><b>Specific topics you missed (weakest first):</b></p>
                  <ul className="small">{topics.map(([c, m]) => <li key={c}>{c} {sub.cn[c] || ""}: {m[0]}/{m[1]} correct</li>)}</ul></>}
                <p className="muted small">Each area has only a few questions in one test, so treat this as a guide, not a verdict. Open Flashcards and filter by the first domain in the list. Retake a diagnostic after you study to see if it moved.</p>
              </div>
            );
          })()}
          <div className="row"><button className="btn pri" onClick={() => setResult(null)}>Back to exams</button>
            {(["all", "wrong", "flag"] as const).map((f) => <button key={f} className="btn sm" aria-pressed={filter === f} onClick={() => setFilter(f)}>{f === "all" ? "All questions" : f === "wrong" ? "Missed only" : "Flagged only"}</button>)}</div>
        </div>
        {items.map(({ q, i, a, ok }) => (
          <div className="card" key={q.id}>
            <div className="row between small"><span className="muted">Question {i + 1} · {sub.doms[q.d].name}</span><b className={ok ? "okc" : "noc"}>{ok ? "Correct" : a < 0 ? "Unanswered" : "Missed"}</b></div>
            <p className="qtext sm">{q.q}</p>
            <div className="opts">{q.o.map((o, k) => <div key={k} className={"opt static" + (k === q.a ? " right" : k === a ? " wrong" : "")}><b>{"ABCD"[k]}</b><span>{o}</span></div>)}</div>
            <Why q={q} pick={a} />
            <CalcBadge sub={sub} id={q.id} />
            {!ok && <div className="row small"><span className="muted">Why did you miss it?</span>{CAUSES.map(([k, label]) => <button key={k} className="btn sm" aria-pressed={weak.q[q.id]?.cause === k} onClick={() => setCause(q.id, k)}>{label}</button>)}</div>}
          </div>
        ))}
      </section>
    );
  }

  // ---------- setup ----------
  const runs = Object.keys(tests.hist).flatMap((k) => tests.hist[k].map((r) => [k, r] as const));
  const nd = sub.quota[100].join(", ");
  return (
    <section className="stack">
      <div className="card">
        <h2>Random practice exams</h2>
        <p>Every exam is built fresh from a bank of {sub.pool.length} questions using the exam's domain weights ({nd} questions per domain in a full 100). Questions you have not seen come first, answer order is shuffled each time, and no more than {sub.groupCap} questions of the same type appear in one exam. NES gives about 2 min 51 s per question.</p>
        <p className="muted small">These are my own practice items, not official TExES questions{sub.id === "math" ? ". Computed items have answers calculated by code. This version has no on-screen calculator or formulas panel yet" : ", and the bank is small, so questions repeat after about two full exams"}. Your percent correct is not a scaled score.</p>
      </div>
      <div className="card">
        <h3>Diagnostic: find your weak areas first</h3>
        <p>50 questions built by the exam's domain weights ({sub.quota[50].join(", ")} per domain). When you finish, you get a study order: weakest domain first, plus the specific topics you missed. Untimed, so you can think it through. Take it before you start studying.</p>
        <div className="row"><button className="btn pri" onClick={() => start(50, 0)}>Start the 50-question diagnostic</button></div>
      </div>
      <div className="card">
        <h3>Start a new exam</h3>
        <div className="row">
          <label>Length <select value={size} onChange={(e) => setSize(+e.target.value)}><option value={100}>Full exam, 100 questions</option><option value={50}>Half, 50 questions</option><option value={25}>Quick, 25 questions</option></select></label>
          <label>Time <select value={limit} onChange={(e) => setLimit(+e.target.value)}>{TIMES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        </div>
        <div className="row"><button className="btn pri" onClick={() => start()}>Start new exam</button></div>
        <p className="muted small">You have seen {Object.keys(seen).length} of {sub.pool.length} questions so far.</p>
      </div>
      {runs.length > 0 && (
        <div className="card"><h3>History</h3>
          <table><thead><tr><th>Exam</th><th>Date</th><th>Score</th><th>Time used</th></tr></thead>
            <tbody>{runs.slice(-10).reverse().map(([k, r], i) => <tr key={i}><td>{k}</td><td>{r.date}</td><td>{r.score}/{r.total} ({pct(r.score, r.total)}%)</td><td>{fmtT(r.used)}</td></tr>)}</tbody></table></div>
      )}
    </section>
  );
}
