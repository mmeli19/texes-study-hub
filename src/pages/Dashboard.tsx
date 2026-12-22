import { useState } from "react";
import { Link } from "react-router-dom";
import { useStore } from "../lib/store";
import { counts, emptySrs, emptyTests, emptyWeak, pct, streak, today } from "../lib/logic";
import { SUBJECTS, SUBJECT_IDS } from "../lib/subjects";
import type { QuizData, Subject, SubjectId, SrsData, TestsData, WeakData } from "../lib/types";

type Tone = "warn" | "mid" | "good";
function statusOf(studied: number, total: number, acc: number, n: number): [string, Tone, number] {
  if (!studied && !n) return ["Not started", "warn", 0];
  if (n >= 3) return acc < 70 ? ["Needs work", "warn", 1] : acc < 85 ? ["Getting there", "mid", 2] : ["Strong", "good", 3];
  if (studied < total) return ["Studying cards", "mid", 2];
  return ["Take a practice exam", "mid", 2];
}

function useAnalysis(sub: Subject) {
  const { get } = useStore();
  const srs = get<SrsData>(sub.id, "srs", emptySrs());
  const tests = get<TestsData>(sub.id, "tests", emptyTests());
  const weak = get<WeakData>(sub.id, "weak", emptyWeak());
  const quiz = get<QuizData>(sub.id, "quizzes", {});
  const nd = sub.doms.length;
  const runs = Object.keys(tests.hist).flatMap((k) => tests.hist[k]).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const dm = sub.doms.map((d, i) => { const c = counts(sub, srs, i); return { ...d, ...c, right: 0, seen: 0 }; });
  runs.forEach((r) => { for (let d = 0; d < nd; d++) { dm[d].right += r.dom[d] || 0; dm[d].seen += r.tot[d] || 0; } });
  Object.entries(quiz).forEach(([d, h]) => h.forEach((r) => { const i = +d; if (dm[i]) { dm[i].right += r.score; dm[i].seen += r.total; } }));
  const all = counts(sub, srs, -1);
  const comps = Object.entries(weak.c).filter(([, x]) => x.s >= 3).map(([c, x]) => ({ c, m: x.m, s: x.s, p: pct(x.m, x.s) })).filter((x) => x.p >= 25).sort((a, b) => b.p - a.p).slice(0, 6);
  const open = Object.values(weak.q).filter((e) => e.m > 0 && e.k < 2).length;
  const full = runs.filter((r) => r.total >= 100);
  const gate = full.length >= 2 && full.slice(-2).every((r) => pct(r.score, r.total) >= 90 && r.tot.every((t, d) => !t || pct(r.dom[d], t) >= 80));
  return { quiz, srs, runs, dm, all, comps, open, gate, fullN: full.length };
}

function Section({ sub }: { sub: Subject }) {
  const A = useAnalysis(sub);
  const best = A.runs.reduce((m, r) => Math.max(m, pct(r.score, r.total)), 0);
  const last = A.runs.slice(-3).map((r) => pct(r.score, r.total) + "%").join(", ");
  const days = Object.keys(A.srs.log).length, reviews = Object.values(A.srs.log).reduce((a, b) => a + b, 0);
  return (
    <div className="card">
      <div className="row between"><h2>{sub.name}</h2>
        <div className="row"><Link className="btn pri" to={`/${sub.id}/cards`}>Study cards</Link><Link className="btn" to={`/${sub.id}/exams`}>Practice exam</Link><Link className="btn" to={`/${sub.id}/weak`}>Weak spots</Link></div></div>
      <div className="stats">
        <div className="stat"><b>{pct(A.all.studied, A.all.total)}%</b><span>cards started ({A.all.studied} of {A.all.total})</span></div>
        <div className="stat"><b>{pct(A.all.mature, A.all.total)}%</b><span>cards well learned ({A.all.mature})</span></div>
        <div className="stat"><b>{A.all.due}</b><span>cards due now</span></div>
        <div className="stat"><b>{A.runs.length}</b><span>practice exams ({A.fullN} full)</span></div>
        <div className="stat"><b>{A.runs.length ? last : "-"}</b><span>latest scores{A.runs.length ? ` (best ${best}%)` : ""}</span></div>
        <div className="stat"><b>{A.open}</b><span>missed questions still open</span></div>
        <div className="stat"><b>{streak(A.srs)}</b><span>day streak ({days} days, {reviews} reviews)</span></div>
      </div>
      <div className="scroll"><table><thead><tr><th>Domain</th><th>Cards started</th><th>Well learned</th><th>Due</th><th>Last section quiz</th><th>Quiz + exam accuracy</th><th>Status</th></tr></thead><tbody>
        {A.dm.map((d, i) => { const acc = pct(d.right, d.seen), st = statusOf(d.studied, d.total, acc, d.seen); return (
          <tr key={i}><td><b>{d.name}</b><br /><span className="muted small">{d.w}</span></td>
            <td>{d.studied}/{d.total}<div className="bar"><i style={{ width: pct(d.studied, d.total) + "%" }} /></div></td>
            <td>{d.mature}<div className="bar g"><i style={{ width: pct(d.mature, d.total) + "%" }} /></div></td>
            <td>{d.due}</td>
            <td>{(() => { const h = A.quiz[i]; if (!h?.length) return <span className="muted small">not taken</span>; const r = h[h.length - 1], p = pct(r.score, r.total); return <span className={"tag " + (p >= 85 ? "good" : "warn")}>{p}%</span>; })()}</td>
            <td>{d.seen ? <>{acc}% <span className="muted small">({d.right}/{d.seen})</span><div className={"bar " + (acc < 70 ? "w" : acc < 85 ? "m" : "g")}><i style={{ width: acc + "%" }} /></div></> : <span className="muted small">no data yet</span>}</td>
            <td><span className={"tag " + st[1]}>{st[0]}</span></td></tr>); })}
      </tbody></table></div>
      <p className="muted small">Status is my own rule of thumb, not NES's: under 70% on quiz and exam questions in a domain is "needs work", 70-84% is "getting there", 85%+ is "strong", and it needs at least 3 answers in the domain.</p>
      <div className="row"><span className={"tag " + (A.gate ? "good" : "warn")}>{A.gate ? "Meets my readiness gate" : "Not at my readiness gate yet"}</span>
        <span className="muted small">Gate (mine, not NES's): 90%+ on two full 100-question exams in a row, no domain under 80%. Repeated questions inflate scores.</span></div>
      {A.comps.length ? <><h3>Competencies you miss most</h3><ul>{A.comps.map((x) => <li key={x.c}><b>{x.c}</b> {sub.cn[x.c]}: missed {x.m} of {x.s} ({x.p}%)</li>)}</ul></> : <p className="muted">No competency has 3 or more answers with 25%+ missed yet. Take a practice exam so there is data.</p>}
    </div>
  );
}

export default function Dashboard() {
  const { get } = useStore();
  const [shown, setShown] = useState<SubjectId | null>(null);
  let best: { score: number; sub: Subject; dom: string; label: string } | null = null;
  SUBJECT_IDS.forEach((id) => {
    const sub = SUBJECTS[id];
    const srs = get<SrsData>(id, "srs", emptySrs()), tests = get<TestsData>(id, "tests", emptyTests());
    sub.doms.forEach((d, i) => {
      const c = counts(sub, srs, i); let right = 0, seen = 0;
      Object.values(tests.hist).flat().forEach((r) => { right += r.dom[i] || 0; seen += r.tot[i] || 0; });
      const acc = pct(right, seen), st = statusOf(c.studied, c.total, acc, seen);
      const w = parseInt(d.w.match(/(\d+)%/)?.[1] ?? "0");
      const score = st[2] * 1000 + (seen ? acc : 50) - w;
      if (!best || score < best.score) best = { score, sub, dom: d.name, label: st[0].toLowerCase() };
    });
  });
  const b = best as { sub: Subject; dom: string; label: string } | null;
  const reviewsToday = SUBJECT_IDS.reduce((a, id) => a + (get<SrsData>(id, "srs", emptySrs()).log[today()] || 0), 0);
  return (
    <div className="stack">
      <div><h1>Your progress</h1><p className="muted">{reviewsToday} flashcard reviews today.</p></div>
      {b && <div className="card"><h3>Suggested next step</h3><p>Work on <b>{b.dom}</b> for {b.sub.name} ({b.label}). Do its flashcards first, then a 25-question quick exam.</p><div className="row"><Link className="btn pri" to={`/${b.sub.id}/cards`}>Open flashcards</Link></div></div>}
      <div className="card"><h3>See your progress</h3>
        <p className="muted">Pick an exam to see how much you have studied, what needs work, and what you have gotten right.</p>
        <div className="row">{SUBJECT_IDS.map((id) => <button key={id} className={"btn" + (shown === id ? " pri" : "")} aria-pressed={shown === id} onClick={() => setShown(shown === id ? null : id)}>{SUBJECTS[id].name} progress</button>)}</div></div>
      {shown && <Section key={shown} sub={SUBJECTS[shown]} />}
      <div className="card"><h3>Reminder about the PPR</h3><p>TEA lists Aug 31, 2027 as the sunset of the PPR (T-TEP launches Sept 1, 2027, pending SBEC action). Confirm your deadline with SHSU and TEA.</p></div>
    </div>
  );
}
