import { useState } from "react";
import Why from "./Why";
import { useStore } from "../lib/store";
import { LEVEL_TEXT, MOVES } from "../lib/calcmoves";
import { emptyWeak, pct, recordWeak, shuffle } from "../lib/logic";
import type { ExamQ, SeenData, Subject, WeakData } from "../lib/types";
import CalcBadge from "./CalcBadge";

const DRILL_LEN = 15;
interface Run { qs: ExamQ[]; ans: number[]; cur: number; picked: boolean }

export default function CalcTab({ sub }: { sub: Subject }) {
  const { get, set } = useStore();
  const seen = get<SeenData>(sub.id, "seen", {});
  const weak = get<WeakData>(sub.id, "weak", emptyWeak());
  const tags = sub.calc || {};
  const [type, setType] = useState("all");
  const [run, setRun] = useState<Run | null>(null);
  const [done, setDone] = useState<Run | null>(null);

  const types = Object.keys(MOVES).map((t) => ({
    t,
    use: Object.values(tags).filter((v) => v[1] === t && v[0] === 2).length,
    opt: Object.values(tags).filter((v) => v[1] === t && v[0] === 1).length,
  })).filter((x) => x.use + x.opt > 0).sort((a, b) => b.use - a.use || b.opt - a.opt);

  const start = () => {
    const cand = shuffle(sub.pool.filter((q) => tags[q.id] && (type === "all" || tags[q.id][1] === type)))
      .sort((x, y) => (seen[x.id] || 0) - (seen[y.id] || 0)).slice(0, DRILL_LEN);
    const qs: ExamQ[] = shuffle(cand).map((q) => {
      const order = shuffle([0, 1, 2, 3]);
      return { id: q.id, d: q.d, c: q.c, q: q.q, o: order.map((k) => q.o[k]), a: order.indexOf(q.a), e: q.e, x: q.x && order.map((k) => q.x![k]) };
    });
    const sn = { ...seen }; qs.forEach((q) => { sn[q.id] = (sn[q.id] || 0) + 1; });
    set(sub.id, "seen", sn);
    setDone(null); setRun({ qs, ans: qs.map(() => -1), cur: 0, picked: false });
  };
  const finish = (r: Run) => {
    set(sub.id, "weak", recordWeak(weak, r.qs, r.ans));
    setDone(r); setRun(null);
  };

  if (run) {
    const q = run.qs[run.cur], last = run.cur === run.qs.length - 1;
    return (
      <section className="stack">
        <div className="card">
          <div className="row between muted small"><span>Calculator drill · question {run.cur + 1} of {run.qs.length}</span><span>Open the Calculator button</span></div>
          <div className="bar"><i style={{ width: (100 * run.cur) / run.qs.length + "%" }} /></div>
          <p className="qtext">{q.q}</p>
          <div className="opts">{q.o.map((o, i) => {
            const cls = run.picked ? (i === q.a ? " right" : i === run.ans[run.cur] ? " wrong" : "") : "";
            return <button key={i} disabled={run.picked} className={"opt" + cls} onClick={() => { const ans = run.ans.slice(); ans[run.cur] = i; setRun({ ...run, ans, picked: true }); }}><b>{"ABCD"[i]}</b><span>{o}</span></button>;
          })}</div>
          {run.picked && <>
            <p><b className={run.ans[run.cur] === q.a ? "okc" : "noc"}>{run.ans[run.cur] === q.a ? "Correct." : "Not quite."}</b>{q.x ? "" : " " + q.e}</p>{q.x && <Why q={q} pick={run.ans[run.cur]} />}
            <CalcBadge sub={sub} id={q.id} />
            <div className="row"><button className="btn pri" onClick={() => (last ? finish(run) : setRun({ ...run, cur: run.cur + 1, picked: false }))}>{last ? "See my score" : "Next"}</button></div>
          </>}
        </div>
        <div className="row"><button className="btn sm" onClick={() => { if (confirm("Quit this drill?")) setRun(null); }}>Quit drill</button></div>
      </section>
    );
  }

  if (done) {
    const score = done.qs.reduce((a, q, i) => a + (done.ans[i] === q.a ? 1 : 0), 0);
    return (
      <section className="stack">
        <div className="card">
          <h2>Drill: {score} of {done.qs.length} ({pct(score, done.qs.length)}%)</h2>
          <p className="muted small">Misses went into your Weak spots.</p>
          <div className="row"><button className="btn pri" onClick={start}>Another drill</button><button className="btn" onClick={() => setDone(null)}>Back</button></div>
        </div>
      </section>
    );
  }

  return (
    <section className="stack">
      <div className="card">
        <h2>Calculator moves</h2>
        <p className="muted small">Question types where the calculator saves time. These tags are my own judgment, not NES's. Questions with no tag are faster by hand.</p>
        <table>
          <thead><tr><th>Type</th><th>Use it</th><th>Optional</th><th>Keys</th></tr></thead>
          <tbody>{types.map((x) => <tr key={x.t}><td><b>{x.t}</b></td><td>{x.use}</td><td>{x.opt}</td><td className="small">{MOVES[x.t]}</td></tr>)}</tbody>
        </table>
        <p className="muted small">"{LEVEL_TEXT[2]}" means the work is long or needs a decimal. "{LEVEL_TEXT[1]}" means it is quick either way.</p>
      </div>
      <div className="card">
        <h2>Calculator drill</h2>
        <div className="row">
          <label>Type <select value={type} onChange={(e) => setType(e.target.value)}>
            <option value="all">All types</option>
            {types.map((x) => <option key={x.t} value={x.t}>{x.t}</option>)}
          </select></label>
          <button className="btn pri" onClick={start}>Start {DRILL_LEN} questions</button>
        </div>
      </div>
    </section>
  );
}
