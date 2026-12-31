import { useState } from "react";
import Why from "./Why";
import { useStore } from "../lib/store";
import { PASS_QUIZ, QUIZ_LEN, buildQuiz, counts, emptySrs, emptyWeak, pct, recordWeak } from "../lib/logic";
import CalcBadge from "./CalcBadge";
import type { ExamQ, QuizData, SeenData, SrsData, Subject, WeakData } from "../lib/types";

interface Run { dom: number; qs: ExamQ[]; ans: number[]; cur: number; picked: boolean }

export default function Quizzes({ sub }: { sub: Subject }) {
  const { get, set } = useStore();
  const srs = get<SrsData>(sub.id, "srs", emptySrs());
  const quizzes = get<QuizData>(sub.id, "quizzes", {});
  const seen = get<SeenData>(sub.id, "seen", {});
  const weak = get<WeakData>(sub.id, "weak", emptyWeak());
  const [run, setRun] = useState<Run | null>(null);
  const [done, setDone] = useState<{ dom: number; qs: ExamQ[]; ans: number[] } | null>(null);

  const start = (dom: number) => {
    const qs = buildQuiz(sub, dom, seen);
    const sn = { ...seen }; qs.forEach((q) => { sn[q.id] = (sn[q.id] || 0) + 1; });
    set(sub.id, "seen", sn);
    setDone(null); setRun({ dom, qs, ans: qs.map(() => -1), cur: 0, picked: false });
  };
  const finish = (r: Run) => {
    const score = r.qs.reduce((a, q, i) => a + (r.ans[i] === q.a ? 1 : 0), 0);
    const hist = quizzes[r.dom] || [];
    set(sub.id, "quizzes", { ...quizzes, [r.dom]: [...hist, { date: new Date().toISOString().slice(0, 10), score, total: r.qs.length }] });
    set(sub.id, "weak", recordWeak(weak, r.qs, r.ans));
    setDone({ dom: r.dom, qs: r.qs, ans: r.ans }); setRun(null);
  };

  if (run) {
    const q = run.qs[run.cur], last = run.cur === run.qs.length - 1;
    const answer = (i: number) => { if (run.picked) return; const ans = run.ans.slice(); ans[run.cur] = i; setRun({ ...run, ans, picked: true }); };
    return (
      <section className="stack">
        <div className="card">
          <div className="row between muted small"><span>{sub.doms[run.dom].name} · question {run.cur + 1} of {run.qs.length}</span><span>Competency {q.c}</span></div>
          <div className="bar"><i style={{ width: (100 * run.cur) / run.qs.length + "%" }} /></div>
          <p className="qtext">{q.q}</p>
          <div className="opts">{q.o.map((o, i) => {
            const cls = run.picked ? (i === q.a ? " right" : i === run.ans[run.cur] ? " wrong" : "") : "";
            return <button key={i} disabled={run.picked} className={"opt" + cls} onClick={() => answer(i)}><b>{"ABCD"[i]}</b><span>{o}</span></button>;
          })}</div>
          {run.picked && <>
            <p><b className={run.ans[run.cur] === q.a ? "okc" : "noc"}>{run.ans[run.cur] === q.a ? "Correct." : "Not quite."}</b>{q.x ? "" : " " + q.e}</p>{q.x && <Why q={q} pick={run.ans[run.cur]} />}
            <CalcBadge sub={sub} id={q.id} />
            <div className="row"><button className="btn pri" onClick={() => (last ? finish(run) : setRun({ ...run, cur: run.cur + 1, picked: false }))}>{last ? "See my score" : "Next"}</button></div>
          </>}
        </div>
        <div className="row"><button className="btn sm" onClick={() => { if (confirm("Quit this quiz? It will not be saved.")) setRun(null); }}>Quit quiz</button></div>
      </section>
    );
  }

  if (done) {
    const score = done.qs.reduce((a, q, i) => a + (done.ans[i] === q.a ? 1 : 0), 0), p = pct(score, done.qs.length);
    return (
      <section className="stack">
        <div className="card">
          <h2>{sub.doms[done.dom].name}: {score} of {done.qs.length} ({p}%)</h2>
          <p>{p >= PASS_QUIZ ? "That meets the 85% mark for this section. Move on, and the section stays in your spaced review." : "Under 85%. Read the misses below, redo the flashcards for this section, then take a fresh quiz."} <span className="muted small">(85% is my own target for moving on, not an official score.)</span></p>
          <div className="row"><button className="btn pri" onClick={() => start(done.dom)}>New {QUIZ_LEN}-question quiz</button><button className="btn" onClick={() => setDone(null)}>Back to sections</button></div>
        </div>
        {done.qs.map((q, i) => done.ans[i] === q.a ? null : (
          <div className="card" key={q.id}>
            <p className="muted small">Competency {q.c} {sub.cn[q.c] ? `(${sub.cn[q.c]})` : ""}</p>
            <p className="qtext sm">{q.q}</p>
            <p>You chose: {q.o[done.ans[i]]}</p><p>Correct: <b>{"ABCD"[q.a]}.</b> {q.o[q.a]}</p><Why q={q} pick={done.ans[i]} />
            <CalcBadge sub={sub} id={q.id} />
          </div>
        ))}
      </section>
    );
  }

  return (
    <section className="stack">
      <div className="card"><h2>Section quizzes</h2>
        <p>After you have worked through a section's flashcards, take a {QUIZ_LEN}-question quiz on it. Each quiz is built fresh from that section's question bank, with unseen questions first and the answer order shuffled, so it is different every time. You get feedback after each question, and every miss goes into your Weak spots.</p>
        <p className="muted small">A section is marked "ready for a quiz" once you have started 80% of its cards. That is my suggestion, not a rule, so you can quiz any time.</p></div>
      {sub.doms.map((d, i) => {
        const c = counts(sub, srs, i), h = quizzes[i] || [], lastQ = h[h.length - 1], best = h.reduce((m, r) => Math.max(m, pct(r.score, r.total)), 0);
        const started = pct(c.studied, c.total), ready = started >= 80;
        const pool = sub.pool.filter((q) => q.d === i).length;
        return (
          <div className="card" key={i}>
            <div className="row between"><h3>{d.name}</h3>
              {lastQ ? <span className={"tag " + (pct(lastQ.score, lastQ.total) >= PASS_QUIZ ? "good" : "warn")}>Last quiz {pct(lastQ.score, lastQ.total)}%</span> : <span className={"tag " + (ready ? "good" : "mid")}>{ready ? "Ready for a quiz" : "Learn the cards first"}</span>}</div>
            <p className="muted small">{d.w} · cards started {c.studied}/{c.total} ({started}%) · {pool} questions in this section's bank</p>
            <div className="bar"><i style={{ width: started + "%" }} /></div>
            {h.length > 0 && <p className="small">Quizzes taken: {h.length}. Best {best}%. Recent: {h.slice(-4).map((r) => pct(r.score, r.total) + "%").join(", ")}.</p>}
            <div className="row"><button className="btn pri" onClick={() => start(i)}>Start {QUIZ_LEN}-question quiz</button></div>
          </div>
        );
      })}
    </section>
  );
}
