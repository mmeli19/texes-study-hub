import { useCallback, useEffect, useMemo, useState } from "react";
import { useStore } from "../lib/store";
import { buildQueue, counts, dayLabel, emptySrs, nextDays, rate, shuffle, streak, today, pct } from "../lib/logic";
import type { SrsData, Subject } from "../lib/types";

export default function Flashcards({ sub }: { sub: Subject }) {
  const { get, set } = useStore();
  const srs = get<SrsData>(sub.id, "srs", emptySrs());
  const [dom, setDom] = useState(-1);
  const [mode, setMode] = useState<"study" | "browse">("study");
  const [reversed, setReversed] = useState(false);
  const [queue, setQueue] = useState<number[]>([]);
  const [flipped, setFlipped] = useState(false);
  const [idx, setIdx] = useState(0);
  const [perm, setPerm] = useState<number[]>(() => sub.cards.map((_, i) => i).filter((i) => !sub.retired.has(i)));

  const rebuild = useCallback((d: number) => {
    const r = buildQueue(sub, srs, d);
    if (r.srs !== srs) set(sub.id, "srs", r.srs);
    setQueue(r.queue); setFlipped(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sub, set]);
  useEffect(() => { rebuild(dom); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [dom, sub.id]);

  const browse = useMemo(() => perm.filter((i) => dom < 0 || sub.cards[i][0] === dom), [perm, dom, sub]);
  const curId: number | null = mode === "study" ? (queue.length ? queue[0] : null) : browse.length ? browse[Math.min(idx, browse.length - 1)] : null;
  const card = curId != null ? sub.cards[curId] : null;
  const c = counts(sub, srs, dom), all = counts(sub, srs, -1);

  const doRate = useCallback((r: number) => {
    if (curId == null || !flipped) return;
    set(sub.id, "srs", rate(srs, curId, r));
    setFlipped(false);
    if (mode === "study") {
      setQueue((q) => { const rest = q.slice(1); if (r === 0) rest.splice(Math.min(3, rest.length), 0, curId); return rest; });
    } else setIdx((i) => (i + 1) % Math.max(1, browse.length));
  }, [curId, flipped, set, sub.id, srs, mode, browse.length]);
  const move = (d: number) => { if (!browse.length) return; setIdx((i) => (i + d + browse.length) % browse.length); setFlipped(false); };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (["INPUT", "SELECT", "TEXTAREA"].includes(t.tagName)) return;
      if (e.key === " ") { e.preventDefault(); if (card) setFlipped((f) => !f); }
      else if (flipped && "1234".includes(e.key) && e.key.length === 1) doRate(+e.key - 1);
      else if (mode === "browse" && e.key === "ArrowRight") move(1);
      else if (mode === "browse" && e.key === "ArrowLeft") move(-1);
    };
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  });

  const s = curId != null ? srs.cards[curId] ?? null : null;
  const t = today();
  const front = card ? (reversed ? card[2] : card[1]) : "", back = card ? (reversed ? card[1] : card[2]) : "";
  const doneToday = mode === "study" && queue.length === 0;

  return (
    <section className="stack">
      <div className="chips">
        {[{ i: -1, name: "All sections" }, ...sub.doms.map((d, i) => ({ i, name: d.name }))].map((d) => {
          const k = counts(sub, srs, d.i);
          return (
            <button key={d.i} className="chip" aria-pressed={dom === d.i} onClick={() => { setDom(d.i); setIdx(0); }}>
              {d.name} <small>{k.due + k.fresh > 0 ? [k.due ? `${k.due} due` : "", k.fresh ? `${k.fresh} new` : ""].filter(Boolean).join(" · ") : "done"}</small>
            </button>
          );
        })}
      </div>

      <div className="flash">
        {doneToday ? (
          <div className="card center">
            <h2>All done for now</h2>
            <p className="muted">No cards are due{c.fresh ? ` and today's new-card limit is reached (${c.fresh} still unseen)` : ""}. Switch to Browse to look through them, or come back tomorrow.</p>
          </div>
        ) : card ? (
          <button className="card flipcard" onClick={() => setFlipped((f) => !f)} aria-live="polite">
            <span className="muted small upper">{sub.doms[card[0]].name}</span>
            <span className={flipped ? "def" : "term"}>{flipped ? back : front}</span>
            <span className="muted small">{flipped ? "How well did you know it?" : `${mode === "study" ? queue.length + " left in today's queue · " : ""}${s ? "seen " + s.n + "×" : "new"}. Say it out loud, then flip (space).`}</span>
          </button>
        ) : <p className="muted">No cards in this section.</p>}
      </div>

      {flipped && card && curId != null && (
        <div className="row">
          {[["Missed", 0, "warn"], ["Hard", 1, ""], ["Good", 2, "good"], ["Easy", 3, "good"]].map(([label, r, cls]) => (
            <button key={label as string} className={`btn ${cls}`} onClick={() => doRate(r as number)}>
              {label} <small>{dayLabel(nextDays(s, r as number))}</small>
            </button>
          ))}
        </div>
      )}

      <div className="row">
        <button className="btn sm" aria-pressed={mode === "study"} onClick={() => { setMode("study"); setFlipped(false); rebuild(dom); }}>Study queue (spaced)</button>
        <button className="btn sm" aria-pressed={mode === "browse"} onClick={() => { setMode("browse"); setFlipped(false); setIdx(0); }}>Browse all</button>
        <button className="btn sm" onClick={() => setReversed((r) => !r)}>Showing: {reversed ? "definition" : "term"} first</button>
        {mode === "browse" && <>
          <button className="btn sm" onClick={() => move(-1)}>Previous</button>
          <button className="btn sm" onClick={() => move(1)}>Next</button>
          <button className="btn sm" onClick={() => { setPerm(shuffle(sub.cards.map((_, i) => i).filter((i) => !sub.retired.has(i)))); setIdx(0); }}>Reshuffle</button>
        </>}
      </div>
      <p className="muted small">Missed cards come back in a few cards and again tomorrow. Hard comes back sooner. Good and Easy push the next review to 1, 3, 7, 14 and 30 days. Keys: space to flip, 1-4 to rate.</p>

      <div className="card">
        <p><b>{srs.log[t] || 0}</b> reviews today · streak <b>{streak(srs)}</b> day{streak(srs) === 1 ? "" : "s"} · {all.due} due · {all.fresh} new</p>
        <p className="muted small">Well learned: {all.mature} of {all.total} ({pct(all.mature, all.total)}%)</p>
        <div className="bar"><i style={{ width: pct(all.mature, all.total) + "%" }} /></div>
        <div className="scroll"><table><thead><tr><th>Domain</th><th>Cards</th><th>Started</th><th>Well learned</th><th>Due</th></tr></thead>
          <tbody>{sub.doms.map((d, i) => { const k = counts(sub, srs, i); return <tr key={i}><td>{d.name}</td><td>{k.total}</td><td>{k.studied}</td><td>{k.mature}</td><td>{k.due}</td></tr>; })}</tbody></table></div>
        <button className="btn sm" onClick={() => { if (confirm("Erase all flashcard progress for this exam and start over?")) { set(sub.id, "srs", emptySrs()); setTimeout(() => rebuild(dom), 0); } }}>Clear flashcard progress</button>
      </div>
    </section>
  );
}
