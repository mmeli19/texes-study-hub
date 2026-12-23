import type { Subject } from "../lib/types";
import { LEVEL_TEXT, MOVES } from "../lib/calcmoves";

// Shown after a question is answered, so the tag never gives anything away mid-question.
export default function CalcBadge({ sub, id }: { sub: Subject; id: string }) {
  const t = sub.calc?.[id];
  if (!t) return sub.calc ? <p className="calcnote small muted">Calculator: not needed, do this one by hand.</p> : null;
  return (
    <p className={"calcnote small" + (t[0] === 2 ? " use" : "")}>
      <b>{LEVEL_TEXT[t[0]]}</b> · {t[1]}. {MOVES[t[1]]}
    </p>
  );
}
