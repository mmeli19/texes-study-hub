import type { Card, Dom, Q, Subject, SubjectId } from "./types";
import mathCards from "../data/math/cards.json";
import mathPool from "../data/math/pool.json";
import mathCalc from "../data/math/calc.json";
import pprCards from "../data/ppr/cards.json";
import pprPool from "../data/ppr/pool.json";
import mathPlan from "../content/math-plan.html?raw";
import pprPlan from "../content/ppr-plan.html?raw";

export const SUBJECTS: Record<SubjectId, Subject> = {
  math: {
    id: "math", name: "Mathematics 4-8 (115)", short: "Math 4-8 (115)",
    doms: mathCards.doms as Dom[], cards: mathCards.cards as Card[], retired: new Set<number>(mathCards.retired), pool: mathPool as Q[],
    quota: { 100: [16, 21, 21, 16, 10, 16], 50: [8, 11, 10, 8, 5, 8], 25: [4, 5, 5, 4, 2, 5] },
    groupCap: 2, planHtml: mathPlan, calc: mathCalc as unknown as Record<string, [number, string]>,
    cn: {
      "001": "number systems", "002": "operations and algorithms", "003": "number theory and modeling",
      "004": "patterns and relationships", "005": "linear functions", "006": "nonlinear functions",
      "007": "foundations of calculus", "008": "measurement", "009": "Euclidean geometry",
      "010": "figures and formulas", "011": "transformations and trigonometry", "012": "describing data",
      "013": "probability", "014": "statistical inference", "015": "reasoning and problem solving",
      "016": "connections and communication", "017": "how students learn math", "018": "planning and instruction",
      "019": "assessment",
    },
  },
  ppr: {
    id: "ppr", name: "PPR EC-12 (160)", short: "PPR EC-12 (160)",
    doms: pprCards.doms as Dom[], cards: pprCards.cards as Card[], retired: new Set<number>(pprCards.retired), pool: pprPool as Q[],
    quota: { 100: [34, 13, 33, 20], 50: [17, 7, 16, 10], 25: [8, 3, 8, 6] },
    groupCap: 2, planHtml: pprPlan,
    cn: {
      "001": "human development", "002": "student variety", "003": "designing instruction and assessment",
      "004": "learning processes", "005": "classroom climate", "006": "organization and behavior",
      "007": "communication", "008": "engaging students", "009": "technology", "010": "assessment and feedback",
      "011": "families", "012": "professional community", "013": "legal, ethical and structural",
    },
  },
};
export const SUBJECT_IDS: SubjectId[] = ["math", "ppr"];
