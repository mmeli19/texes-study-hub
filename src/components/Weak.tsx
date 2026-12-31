import { useEffect, useMemo, useState } from "react";
import Why from "./Why";
import { useStore } from "../lib/store";
import { ADVICE, CAUSES, emptyTests, emptyWeak, pct, shuffle } from "../lib/logic";
import type { Q, Subject, TestsData, WeakData, WeakQ } from "../lib/types";

export default function Weak({ sub }: { sub: Subject }) {
  const { get, set } = useStore();
  const weak = get<WeakData>(sub.id, "weak", emptyWeak());
  const tests = get<TestsData>(sub.id, "tests", emptyTests());
  const byId = useMemo(() => Object.fromEntries(sub.pool.map((q) => [q.id, q])) as Record<string, Q>, [sub]);
  const [cur, setCur] = useState<string | null>(null);
  const [order, setOrder] = useState<number[]>([0, 1, 2, 3]);
  const [pickPos, setPickPos] = useState(-1);
  const [flt, setFlt] = useState("all");
  const [sure, setSure] = useState(false);

  const runs = Object.keys(tests.hist).flatMap((k) => tests.hist[k]);
  const nd = sub.doms.length, dom = new Array(nd).fill(0), tot = new Array(nd).fill(0);
  runs.forEach((r) => r.dom.forEach((v, d) => { if (d < nd) { dom[d] += v; tot[d] += r.tot[d] || 0; } }));
  const ents = Object.values(weak.q);
  const open = ents.filter((e) => e.m > 0 && e.k < 2 && byId[e.id]);
  const comps = Object.entries(weak.c).filter(([, x]) => x.s >= 3).map(([c, x]) => ({ c, m: x.m, s: x.s, p: pct(x.m, x.s) })).filter((x) => x.p >= 25).sort((a, b) => b.p - a.p || b.m - a.m).slice(0, 5);

  const next = (last?: string | null) => {
    if (!open.length) { setCur(null); return; }
    const sorted = open.slice().sort((a, b) => a.k - b.k || b.m - a.m);
    let pool = sorted.filter((e) => e.id !== last); if (!pool.length) pool = sorted;
    const top = pool.slice(0, Math.min(5, pool.length));
    setCur(top[Math.floor(Math.random() * top.length)].id); setPickPos(-1); setOrder(shuffle([0, 1, 2, 3]));
  };
  const curEntry: WeakQ | undefined = cur ? weak.q[cur] : undefined;
  const q = cur ? byId[cur] : undefined;
  useEffect(() => { if (open.length && (!curEntry || curEntry.k >= 2 || !q) && pickPos < 0) next(cur); }, [open.length, cur, curEntry?.k, pickPos]); // eslint-disable-line react-hooks/exhaustive-deps

  const answer = (pos: number) => {
    if (!curEntry || !q || pickPos >= 0) return;
    const ok = order[pos] === q.a;
    const e = { ...curEntry, s: curEntry.s + 1, k: ok ? curEntry.k + 1 : 0, m: ok ? curEntry.m : curEntry.m + 1 };
    set(sub.id, "weak", { ...weak, q: { ...weak.q, [e.id]: e } }); setPickPos(pos);
  };

  if (!runs.length) return (
    <section className="stack"><div className="card"><h2>Weak spots: what you miss, and why</h2>
      <p>Finish a practice exam and every question you miss is saved here, with the pattern behind your misses and a drill to fix them. Percents are raw percent correct on practice items, not scaled scores.</p></div>
      <div className="card"><h3>Nothing to analyze yet</h3><p>Take a practice exam (even a 25-question one) and submit it.</p></div></section>
  );

  const ord = sub.doms.map((_, d) => d).filter((d) => tot[d]).sort((a, b) => pct(dom[a], tot[a]) - pct(dom[b], tot[b]));
  const pat: string[] = [];
  comps.forEach((x) => pat.push(`Competency ${x.c} (${sub.cn[x.c] || ""}): missed ${x.m} of ${x.s} (${x.p}%).`));
  const rep = ents.filter((e) => e.m >= 2).length;
  if (rep) pat.push(`${rep} question${rep > 1 ? "s" : ""} you have missed more than once. These are your most stubborn gaps.`);
  const cc: Record<string, number> = {}; let tagged = 0;
  ents.forEach((e) => { if (e.cause) { cc[e.cause] = (cc[e.cause] || 0) + 1; tagged++; } });
  const untagged = ents.filter((e) => e.m > 0 && !e.cause).length;
  if (tagged >= 3) {
    const top = Object.keys(cc).sort((a, b) => cc[b] - cc[a])[0];
    pat.push(`Of ${tagged} misses you tagged, ${pct(cc[top], tagged)}% were "${CAUSES.find((c) => c[0] === top)![1].toLowerCase()}". ${ADVICE[top]}`);
  } else if (untagged) pat.push(`Tag the reason for your misses in the exam review (${untagged} not tagged yet). With about 3 or more tags I can tell whether the problem is knowledge or habits.`);

  const all = ents.filter((e) => e.m > 0 && byId[e.id]);
  const comps2 = Array.from(new Set(all.map((e) => byId[e.id].c))).sort();
  const last = runs.slice(-4).map((r) => pct(r.score, r.total) + "%").join(", ");

  return (
    <section className="stack">
      <div className="card"><h2>Weak spots: what you miss, and why</h2>
        <p className="muted">Percents are raw percent correct on practice items. They cannot be converted to a scaled score, so use them to find what to fix.</p></div>
      <div className="card"><h3>Your tests so far</h3>
        <p>{runs.length} finished test{runs.length > 1 ? "s" : ""}. Latest scores: {last}. My suggested readiness gate (my own rule, not NES's): 90% or higher on two fresh full timed tests in a row, with no domain under 80%.</p>
        <table><thead><tr><th>Domain (weakest first)</th><th>Correct</th><th /></tr></thead><tbody>
          {ord.map((d) => <tr key={d}><td>{sub.doms[d].name}</td><td>{pct(dom[d], tot[d])}% ({dom[d]}/{tot[d]})</td><td style={{ width: "34%" }}><div className="bar"><i style={{ width: pct(dom[d], tot[d]) + "%" }} /></div></td></tr>)}</tbody></table></div>
      <div className="card"><h3>Patterns I found</h3>
        {pat.length ? <ul>{pat.map((p, i) => <li key={i}>{p}</li>)}</ul> : <p>No clear pattern yet. A pattern needs about 3 or more misses in the same area. Keep testing.</p>}
        <p className="muted small">Counts are small early on, so treat these as leads, not verdicts.</p></div>
      <div className="card"><h3>Study these before you retest</h3>
        <ol>
          {ord.length > 0 && pct(dom[ord[0]], tot[ord[0]]) < 85 && <li>Weakest domain: {sub.doms[ord[0]].name}. Spend most of your card time there this week.</li>}
          {comps.slice(0, 3).map((x) => <li key={x.c}>Competency {x.c} ({sub.cn[x.c] || ""}): open Flashcards for that domain, read the matching part of the NES framework, then re-drill the missed questions below.</li>)}
          <li>Run the drill until your open misses reach 0 ({open.length} open now). A missed question closes after 2 right answers in a row.</li>
          <li>Then retake a full timed exam you have not seen, and compare.</li>
        </ol></div>
      <div className="card"><h3>Drill my misses</h3>
        {!open.length ? <p>No open misses. Take another test and any new misses will come here.</p> : q && curEntry ? (<>
          <div className="row between muted small"><span>{open.length} open · missed {curEntry.m}×, {curEntry.k} of 2 right in a row</span><span>Competency {q.c}</span></div>
          <p className="qtext">{q.q}</p>
          <div className="opts">{order.map((orig, pos) => (
            <button key={pos} disabled={pickPos >= 0} className={"opt" + (pickPos >= 0 ? (orig === q.a ? " right" : pos === pickPos ? " wrong" : "") : "")} onClick={() => answer(pos)}><b>{"ABCD"[pos]}</b><span>{q.o[orig]}</span></button>))}</div>
          {pickPos >= 0 && <><p><b className={order[pickPos] === q.a ? "okc" : "noc"}>{order[pickPos] === q.a ? "Correct." : "Not quite."}</b>{q.x ? "" : " " + q.e}</p>{q.x && <Why q={q} order={order} pick={order[pickPos]} />}<div className="row"><button className="btn pri" onClick={() => next(cur)}>Next</button></div></>}
        </>) : null}</div>
      <div className="card"><h3>Study sheet: every question I have missed</h3>
        {!all.length ? <p>Empty.</p> : <>
          <label>Show <select value={flt} onChange={(e) => setFlt(e.target.value)}><option value="all">All competencies</option>{comps2.map((c) => <option key={c} value={c}>{c} {sub.cn[c] || ""}</option>)}</select></label>
          {all.sort((a, b) => b.m - a.m).filter((e) => flt === "all" || byId[e.id].c === flt).map((e) => { const x = byId[e.id]; return (
            <div key={e.id} className="sheetrow"><div className="row between muted small"><span>Competency {x.c}</span><span>missed {e.m}×{e.k >= 2 ? " · now mastered" : ""}{e.cause ? " · " + CAUSES.find((c) => c[0] === e.cause)![1] : ""}</span></div>
              <p>{x.q}</p><p>Answer: <b>{"ABCD"[x.a]}.</b> {x.o[x.a]}</p><Why q={x} /></div>); })}</>}</div>
      <div className="row"><button className="btn" onClick={() => { if (sure) { set(sub.id, "weak", emptyWeak()); setSure(false); setCur(null); } else setSure(true); }}>{sure ? "Tap again to clear all weak-spot history" : "Clear weak-spot history"}</button></div>
    </section>
  );
}
