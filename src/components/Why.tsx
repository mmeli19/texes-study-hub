import type { ExamQ, Q } from "../lib/types";

// Explanation shown after answering. Questions with per-option notes (x) get one line per option,
// lettered the way the options were displayed; others fall back to the single explanation (e).
// A correct-option note may be structured: lines starting F| (formula), S| (step; "= …" lines continue the math), A| (answer).
function Steps({ text }: { text: string }) {
  let n = 0;
  return (
    <div className="steps">
      {text.split("\n").map((ln, i) => {
        const t = ln.slice(2);
        if (ln.startsWith("F|")) return <p key={i} className="sf"><b>Formula:</b> {t}</p>;
        if (ln.startsWith("A|")) return <p key={i} className="sa"><b>Answer:</b> {t}</p>;
        if (t.startsWith("= ")) return <p key={i} className="seq">{t}</p>;
        n += 1;
        return <p key={i} className="ss"><b>Step {n}.</b> {t}</p>;
      })}
    </div>
  );
}

export default function Why({ q, order, pick }: { q: Q | ExamQ; order?: number[]; pick?: number }) {
  const x = q.x;
  if (!x) return <p className="muted">{q.e}</p>;
  const idx = order ?? q.o.map((_, i) => i);
  const L = (orig: number) => "ABCD"[idx.indexOf(orig)];
  const wrongPick = pick !== undefined && pick >= 0 && pick !== q.a;
  const right = x[q.a];
  return (
    <div className="why">
      {wrongPick && <p className="muted"><b>Your answer ({L(pick!)}) is incorrect</b> because {x[pick!]}</p>}
      <div className="good">
        {right.startsWith("F|") || right.startsWith("S|")
          ? <><p><b>Correct answer ({L(q.a)}): {q.o[q.a]}</b></p><Steps text={right} /></>
          : <><p><b>Correct answer ({L(q.a)}): {q.o[q.a]}</b></p><p>This is right because {right}</p></>}
      </div>
    </div>
  );
}
