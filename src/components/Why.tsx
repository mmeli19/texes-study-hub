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

export default function Why({ q, order }: { q: Q | ExamQ; order?: number[] }) {
  const x = q.x;
  if (!x) return <p className="muted">{q.e}</p>;
  const idx = order ?? q.o.map((_, i) => i);
  return (
    <div className="why">
      {idx.map((orig, pos) => orig === q.a && (x[orig].startsWith("F|") || x[orig].startsWith("S|")) ? (
        <div key={pos} className="muted"><p><b>Option {"ABCD"[pos]} is correct</b></p><Steps text={x[orig]} /></div>
      ) : (
        <p key={pos} className="muted"><b>Option {"ABCD"[pos]} is {orig === q.a ? "correct" : "incorrect"}</b> because {x[orig]}</p>
      ))}
    </div>
  );
}
