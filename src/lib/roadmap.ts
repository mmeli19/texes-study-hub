import type { SubjectId } from "./types";

// Week 1 starts Monday, Dec 28, 2026. Ready-by date: end of week 22 (Sunday, May 30, 2027).
export const START = new Date(2026, 11, 28);
export const weekStart = (w: number) => new Date(START.getFullYear(), START.getMonth(), START.getDate() + 7 * (w - 1));
export const weekEnd = (w: number) => new Date(START.getFullYear(), START.getMonth(), START.getDate() + 7 * w - 1);
export const fmt = (d: Date) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
export const currentWeek = (now = new Date()) => Math.floor((now.getTime() - START.getTime()) / (7 * 864e5)) + 1;

export interface Focus { subject: SubjectId; dom: number }
export interface Phase { id: number; name: string; from: number; to: number; goal: string; tasks: string[] }

// Section schedule: which domain to learn in which weeks (cards, then the section quiz).
export const SECTIONS: { subject: SubjectId; dom: number; from: number; to: number }[] = [
  { subject: "math", dom: 0, from: 1, to: 2 }, { subject: "math", dom: 1, from: 3, to: 4 },
  { subject: "math", dom: 2, from: 5, to: 6 }, { subject: "math", dom: 3, from: 7, to: 8 },
  { subject: "math", dom: 4, from: 9, to: 9 }, { subject: "math", dom: 5, from: 10, to: 11 },
  { subject: "ppr", dom: 0, from: 1, to: 3 }, { subject: "ppr", dom: 1, from: 4, to: 4 },
  { subject: "ppr", dom: 2, from: 5, to: 7 }, { subject: "ppr", dom: 3, from: 8, to: 9 },
];

export const PHASES: Phase[] = [
  { id: 1, name: "Learn each section", from: 1, to: 11, goal: "Finish every section's flashcards, then pass its 20-question quiz at 85% or better before you move on.",
    tasks: ["Flashcards every day: do what is due first, then up to 15 new cards per exam.", "When a section's cards are mostly started, take its section quiz. Under 85%: redo that section's cards and weak spots, then take a fresh quiz.", "Sunday: 15 minutes in Weak spots, tag why you missed each question."] },
  { id: 2, name: "Consolidate", from: 12, to: 14, goal: "Every section quiz at 85% or better, and no pile of due flashcards.",
    tasks: ["Retake any section quiz still under 85%.", "One 50-question practice exam per subject each week, untimed or at a relaxed pace.", "Spend your time on the Weak spots tab and the cards due."] },
  { id: 3, name: "Full-length exams", from: 15, to: 17, goal: "Three full 100-question exams per subject, at exam pace, trending up.",
    tasks: ["One full 100-question exam per subject each week at 4 h 45 min (do them on different days).", "Week 15: do the official NES sample questions cold for each exam. Do them again in week 17.", "Review every miss the same day and tag the cause."] },
  { id: 4, name: "Final polish", from: 18, to: 19, goal: "Close your last weak areas with the official practice materials.",
    tasks: ["Only weak spots and due cards. No new topics.", "Take NES's own practice exam for each subject if one is offered (the PPR page lists a paid interactive practice exam).", "Read NES's Day of the Exam page and check your ID and test center."] },
  { id: 5, name: "Confidence check", from: 20, to: 22, goal: "Meet the readiness gate, then book your exams.",
    tasks: ["Gate (my rule, not NES's): 90% or higher on two fresh full exams in a row, no domain under 80%, every section quiz 85% or better.", "Light review only: due cards and a short weak-spot drill each day.", "Meet the gate in both subjects? Book the exams for June or July. Book the PPR before the August 31, 2027 sunset."] },
];

export const AFTER = "June to August: 20 minutes of due flashcards a day to keep everything fresh, one full exam a month, then test. The PPR must be taken before Aug 31, 2027, so confirm the date with SHSU and TEA.";
