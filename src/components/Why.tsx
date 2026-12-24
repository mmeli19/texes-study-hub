import type { ExamQ, Q } from "../lib/types";

// Explanation shown after answering. Questions with per-option notes (x) get one line per option,
// lettered the way the options were displayed; others fall back to the single explanation (e).
export default function Why({ q, order }: { q: Q | ExamQ; order?: number[] }) {
  const x = q.x;
  if (!x) return <p className="muted">{q.e}</p>;
  const idx = order ?? q.o.map((_, i) => i);
  return (
    <div className="why">
      {idx.map((orig, pos) => (
        <p key={pos} className="muted"><b>Option {"ABCD"[pos]} is {orig === q.a ? "correct" : "incorrect"}</b> because {x[orig]}</p>
      ))}
    </div>
  );
}
