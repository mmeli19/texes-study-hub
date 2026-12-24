import type { ActiveExam, CardState, ExamQ, Q, SeenData, SrsData, Subject, TestsData, WeakData } from "./types";

export const IV = [0, 1, 3, 7, 14, 30];
export const NEWMAX = 15;
export const pct = (a: number, b: number) => (b ? Math.round((100 * a) / b) : 0);
export function today(): number { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 864e5); }
export function shuffle<T>(a: T[]): T[] { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; }
export const SRS_VERSION = 2;
export const emptySrs = (): SrsData => ({ v: SRS_VERSION, cards: {}, log: {}, newDay: 0, newCount: 0 });
// Cards were deleted from the decks (old positions in `removed`). Progress saved before that is keyed by the old
// position, so shift each key down by the number of deleted cards before it, and drop progress for deleted cards.
export function migrateSrs(srs: SrsData, removed: number[]): SrsData {
  if ((srs.v ?? 1) >= SRS_VERSION) return srs;
  const gone = new Set(removed), cards: SrsData["cards"] = {};
  for (const [k, st] of Object.entries(srs.cards ?? {})) {
    const old = Number(k);
    if (!Number.isInteger(old) || gone.has(old)) continue;
    cards[String(old - removed.filter((r) => r < old).length)] = st;
  }
  return { ...srs, v: SRS_VERSION, cards };
}
export const emptyTests = (): TestsData => ({ hist: {}, active: null });
export const emptyWeak = (): WeakData => ({ q: {}, c: {} });

// ---------- flashcards (spaced repetition) ----------
export interface Counts { total: number; fresh: number; due: number; learn: number; young: number; mature: number; tomorrow: number; studied: number }
export function counts(sub: Subject, srs: SrsData, dom: number): Counts {
  const t = today(), r: Counts = { total: 0, fresh: 0, due: 0, learn: 0, young: 0, mature: 0, tomorrow: 0, studied: 0 };
  sub.cards.forEach((c, i) => {
    if (dom >= 0 && c[0] !== dom) return;
    r.total++;
    const s = srs.cards[i];
    if (!s) { r.fresh++; return; }
    r.studied++;
    if (s.d <= t) r.due++; else if (s.d === t + 1) r.tomorrow++;
    if (s.b <= 1) r.learn++; else if (s.b <= 3) r.young++; else r.mature++;
  });
  return r;
}
export function buildQueue(sub: Subject, srs: SrsData, dom: number): { queue: number[]; srs: SrsData } {
  const t = today();
  const d: SrsData = srs.newDay !== t ? { ...srs, newDay: t, newCount: 0 } : srs;
  const due: number[] = [], fresh: number[] = [];
  sub.cards.forEach((c, i) => {
    if (dom >= 0 && c[0] !== dom) return;
    const s = d.cards[i];
    if (!s) fresh.push(i); else if (s.d <= t) due.push(i);
  });
  const allow = Math.max(0, NEWMAX - d.newCount);
  return { queue: shuffle(due.concat(shuffle(fresh).slice(0, allow))), srs: d };
}
export function nextDays(s: CardState | null, r: number): number {
  const b = s ? s.b : 0;
  if (r === 0) return 0;
  if (r === 1) { const nb = Math.max(b, 1); return Math.max(1, Math.round(IV[nb] * 0.5)); }
  if (r === 2) return IV[Math.min(5, b + 1)];
  return IV[Math.min(5, b + 2)];
}
export function rate(srs: SrsData, id: number, r: number): SrsData {
  const t = today();
  const prev = srs.cards[id];
  const days = nextDays(prev ?? null, r);
  let s: CardState = prev ? { ...prev } : { b: 0, d: t, n: 0, l: 0 };
  let newCount = srs.newCount, newDay = srs.newDay;
  if (!prev) { if (newDay !== t) { newDay = t; newCount = 0; } newCount++; }
  s.n++;
  if (r === 0) { s.b = 0; s.l++; s.d = t; }
  else if (r === 1) { s.b = Math.max(s.b, 1); s.d = t + days; }
  else if (r === 2) { s.b = Math.min(5, s.b + 1); s.d = t + days; }
  else { s.b = Math.min(5, s.b + 2); s.d = t + days; }
  return { ...srs, newDay, newCount, cards: { ...srs.cards, [id]: s }, log: { ...srs.log, [t]: (srs.log[t] || 0) + 1 } };
}
export function streak(srs: SrsData): number {
  const t = today(); let d = srs.log[t] ? t : t - 1, n = 0;
  while (srs.log[d]) { n++; d--; }
  return n;
}
export const dayLabel = (days: number) => (days <= 0 ? "now" : days === 1 ? "1 day" : days < 30 ? days + " days" : "1 month");

// ---------- practice exams ----------
export function buildExam(sub: Subject, size: number, seen: SeenData): ExamQ[] {
  const lim = size >= 100 ? sub.groupCap : 1;
  let out: Q[] = [];
  sub.quota[size].forEach((n, d) => {
    const cand = shuffle(sub.pool.filter((q) => q.d === d)).sort((x, y) => (seen[x.id] || 0) - (seen[y.id] || 0));
    const pick: Q[] = [], rest: Q[] = [], gc: Record<string, number> = {};
    cand.forEach((q) => {
      if (pick.length < n && (gc[q.g] || 0) < lim) { pick.push(q); gc[q.g] = (gc[q.g] || 0) + 1; } else rest.push(q);
    });
    for (let i = 0; pick.length < n && i < rest.length; i++) pick.push(rest[i]);
    out = out.concat(pick);
  });
  return shuffle(out).map((q) => {
    const order = shuffle([0, 1, 2, 3]);
    return { id: q.id, d: q.d, c: q.c, q: q.q, o: order.map((k) => q.o[k]), a: order.indexOf(q.a), e: q.e, x: q.x && order.map((k) => q.x![k]) };
  });
}
export function newActive(test: number, qs: ExamQ[], limit: number): ActiveExam {
  return { test, qs, ans: qs.map(() => -1), flag: qs.map(() => false), cur: 0, remain: limit, limit, used: 0 };
}
export function fmtT(s: number): string {
  s = Math.max(0, Math.round(s));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60;
  return `${h}:${String(m).padStart(2, "0")}:${String(x).padStart(2, "0")}`;
}

// ---------- weak spots ----------
export const CAUSES: [string, string][] = [
  ["concept", "Concept gap"], ["careless", "Careless slip"], ["misread", "Misread the question"],
  ["calc", "Mixed up two options or arithmetic"], ["time", "Ran out of time"],
];
export const ADVICE: Record<string, string> = {
  concept: "Reteach yourself the idea with the flashcards for that competency, then redo the question in the drill.",
  careless: "Slow down on the last step: re-read what the question asks and check for words like NOT or EXCEPT.",
  misread: "Underline the ask (best, first, most appropriate) before choosing.",
  calc: "When two options both look right, compare them against the exact wording of the question and check your arithmetic.",
  time: "Practice at exam pace (about 2 min 51 s per question) and mark hard ones to return to.",
};
export function recordWeak(w: WeakData, qs: ExamQ[], ans: number[]): WeakData {
  const n: WeakData = { q: { ...w.q }, c: { ...w.c } };
  const day = new Date().toISOString().slice(0, 10);
  qs.forEach((q, i) => {
    const ok = ans[i] === q.a;
    const c = (n.c[q.c] = { ...(n.c[q.c] || { s: 0, m: 0 }) });
    c.s++;
    const e = n.q[q.id] ? { ...n.q[q.id] } : { id: q.id, m: 0, s: 0, k: 0, cause: "", last: "" };
    if (ok) { if (n.q[q.id]) { e.s++; e.k++; n.q[q.id] = e; } }
    else { c.m++; e.m++; e.s++; e.k = 0; e.last = day; n.q[q.id] = e; }
  });
  return n;
}

// ---------- section quizzes ----------
export const QUIZ_LEN = 20;
export function buildQuiz(sub: Subject, dom: number, seen: SeenData, n = QUIZ_LEN): ExamQ[] {
  // Unseen questions first (random among equals), capped per question type, then shuffled again.
  const cand = shuffle(sub.pool.filter((q) => q.d === dom)).sort((x, y) => (seen[x.id] || 0) - (seen[y.id] || 0));
  const pick: Q[] = [], rest: Q[] = [], gc: Record<string, number> = {};
  cand.forEach((q) => { if (pick.length < n && (gc[q.g] || 0) < 1) { pick.push(q); gc[q.g] = 1; } else rest.push(q); });
  for (let i = 0; pick.length < n && i < rest.length; i++) pick.push(rest[i]);
  return shuffle(pick).map((q) => {
    const order = shuffle([0, 1, 2, 3]);
    return { id: q.id, d: q.d, c: q.c, q: q.q, o: order.map((k) => q.o[k]), a: order.indexOf(q.a), e: q.e, x: q.x && order.map((k) => q.x![k]) };
  });
}
export const PASS_QUIZ = 85;
