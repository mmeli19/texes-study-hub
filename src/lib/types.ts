export type SubjectId = "math" | "ppr";
export type Card = [number, string, string];
export interface Q { d: number; c: string; q: string; o: string[]; a: number; e: string; id: string; g: string; x?: string[] }
export interface Dom { name: string; w: string }
export interface Subject {
  id: SubjectId; name: string; short: string; doms: Dom[]; cards: Card[]; removed: number[]; pool: Q[];
  quota: Record<number, number[]>; calc?: Record<string, [number, string]>; cn: Record<string, string>; planHtml: string; groupCap: number;
}
export interface CardState { b: number; d: number; n: number; l: number }
export interface SrsData { v?: number; cards: Record<string, CardState>; log: Record<string, number>; newDay: number; newCount: number }
export interface ExamQ { id: string; d: number; c: string; q: string; o: string[]; a: number; e: string; x?: string[] }
export interface RunRec { score: number; total: number; date: string; used: number; limit: number; dom: number[]; tot: number[] }
export interface ActiveExam {
  test: number; qs: ExamQ[]; ans: number[]; flag: boolean[]; cur: number; remain: number; limit: number; used: number;
}
export interface TestsData { hist: Record<string, RunRec[]>; active: ActiveExam | null }
export interface WeakQ { id: string; m: number; s: number; k: number; cause: string; last: string }
export interface WeakData { q: Record<string, WeakQ>; c: Record<string, { s: number; m: number }> }
export type SeenData = Record<string, number>;

export interface QuizRec { date: string; score: number; total: number }
export type QuizData = Record<string, QuizRec[]>;
