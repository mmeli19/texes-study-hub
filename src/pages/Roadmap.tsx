import { Link } from "react-router-dom";
import { useStore } from "../lib/store";
import { PASS_QUIZ, counts, emptySrs, emptyTests, pct } from "../lib/logic";
import { AFTER, PHASES, SECTIONS, currentWeek, fmt, weekEnd, weekStart } from "../lib/roadmap";
import { SUBJECTS, SUBJECT_IDS } from "../lib/subjects";
import type { QuizData, SrsData, SubjectId, TestsData } from "../lib/types";

export default function Roadmap() {
  const { get } = useStore();
  const wk = currentWeek();
  const data = (s: SubjectId) => ({ srs: get<SrsData>(s, "srs", emptySrs()), quiz: get<QuizData>(s, "quizzes", {}), tests: get<TestsData>(s, "tests", emptyTests()) });
  const D = { math: data("math"), ppr: data("ppr") };

  const started = (s: SubjectId, d: number) => pct(counts(SUBJECTS[s], D[s].srs, d).studied, SUBJECTS[s].cards.filter((c, i) => c[0] === d && !SUBJECTS[s].retired.has(i)).length);
  const quizPct = (s: SubjectId, d: number) => { const h = D[s].quiz[d]; if (!h?.length) return null; const r = h[h.length - 1]; return pct(r.score, r.total); };
  const sectionsDone = (s: SubjectId) => SUBJECTS[s].doms.every((_, d) => (quizPct(s, d) ?? 0) >= PASS_QUIZ);
  const runs = (s: SubjectId) => Object.values(D[s].tests.hist).flat();
  const fullRuns = (s: SubjectId) => runs(s).filter((r) => r.total >= 100);
  const gate = (s: SubjectId) => { const f = fullRuns(s).sort((a, b) => (a.date < b.date ? -1 : 1)).slice(-2); return f.length === 2 && f.every((r) => pct(r.score, r.total) >= 90 && r.tot.every((t, d) => !t || pct(r.dom[d], t) >= 80)); };

  const ok = (b: boolean) => <span className={"tag " + (b ? "good" : "mid")}>{b ? "Done" : "To do"}</span>;
  const phaseNow = PHASES.find((p) => wk >= p.from && wk <= p.to);
  const before = wk < 1;

  return (
    <div className="stack">
      <div><h1>Your roadmap to May</h1>
        <p className="muted">Plan: start Monday Dec 28, learn every section by mid-March, then drill and take full exams, and be confident and ready by May 30, 2027. You test in the summer, so June to August is a safety buffer. Dates are my suggestion, and the checks below fill in by themselves from what you do in the app.</p></div>
      <div className="card"><h3>{before ? "Starts Mon, Dec 28" : wk > 22 ? "You are past the planned May 30 date" : `This week: week ${wk}, ${fmt(weekStart(wk))} to ${fmt(weekEnd(wk))}`}</h3>
        {phaseNow && <p>Phase {phaseNow.id}: <b>{phaseNow.name}</b>. {phaseNow.goal}</p>}
        {SECTIONS.filter((s) => wk >= s.from && wk <= s.to).map((s) => (
          <p key={s.subject + s.dom}><b>{SUBJECTS[s.subject].short}:</b> {SUBJECTS[s.subject].doms[s.dom].name}. Cards started {started(s.subject, s.dom)}%{quizPct(s.subject, s.dom) != null ? `, last quiz ${quizPct(s.subject, s.dom)}%` : ", quiz not taken yet"}. {" "}
            <Link to={`/${s.subject}/cards`}>Cards</Link> · <Link to={`/${s.subject}/quiz`}>Quiz</Link></p>))}
        <div className="row"><Link className="btn pri" to="/math/cards">Math cards</Link><Link className="btn pri" to="/ppr/cards">PPR cards</Link></div></div>
      <div className="card"><h3>Every study day (about 75 to 90 minutes)</h3>
        <ul><li>10 to 15 minutes of flashcards for each exam, due cards first.</li><li>30 to 45 minutes on this week's section (new cards, then the quiz when you are ready).</li><li>Sunday: 15 minutes in Weak spots.</li></ul>
        <p className="muted small">If you fall behind, slide the schedule instead of skipping the quizzes. The quiz is what shows you whether you actually learned the section.</p></div>

      {PHASES.map((p) => {
        const secs = SECTIONS.filter((s) => s.to >= p.from && s.from <= p.to);
        return (
          <div className="card" key={p.id}>
            <div className="row between"><h2>Phase {p.id}: {p.name}</h2><span className="muted small">Weeks {p.from}-{p.to} · {fmt(weekStart(p.from))} to {fmt(weekEnd(p.to))}</span></div>
            <p>{p.goal}</p>
            <ul>{p.tasks.map((t, i) => <li key={i}>{t}</li>)}</ul>
            {p.id === 1 && <div className="scroll"><table><thead><tr><th>Weeks</th><th>Exam</th><th>Section</th><th>Cards started</th><th>Section quiz</th></tr></thead><tbody>
              {secs.sort((a, b) => a.from - b.from || a.subject.localeCompare(b.subject)).map((s) => { const q = quizPct(s.subject, s.dom), now = wk >= s.from && wk <= s.to; return (
                <tr key={s.subject + s.dom} style={now ? { background: "color-mix(in srgb, var(--accent) 12%, transparent)" } : undefined}>
                  <td>{s.from === s.to ? s.from : `${s.from}-${s.to}`}<br /><span className="muted small">{fmt(weekStart(s.from))} to {fmt(weekEnd(s.to))}</span></td>
                  <td>{SUBJECTS[s.subject].short}</td><td>{SUBJECTS[s.subject].doms[s.dom].name}</td>
                  <td>{started(s.subject, s.dom)}%</td><td>{q == null ? <span className="tag mid">Not taken</span> : <span className={"tag " + (q >= PASS_QUIZ ? "good" : "warn")}>{q}%</span>}</td></tr>); })}</tbody></table></div>}
            {p.id === 2 && <div className="row">{SUBJECT_IDS.map((s) => <span key={s}>{SUBJECTS[s].short}: all section quizzes 85%+ {ok(sectionsDone(s))}</span>)}</div>}
            {p.id === 3 && <div className="row">{SUBJECT_IDS.map((s) => <span key={s}>{SUBJECTS[s].short}: {fullRuns(s).length} of 3 full exams {ok(fullRuns(s).length >= 3)}</span>)}</div>}
            {p.id === 5 && <div className="row">{SUBJECT_IDS.map((s) => <span key={s}>{SUBJECTS[s].short}: readiness gate {ok(gate(s) && sectionsDone(s))}</span>)}</div>}
          </div>);
      })}
      <div className="card"><h3>After May</h3><p>{AFTER}</p></div>
    </div>
  );
}
