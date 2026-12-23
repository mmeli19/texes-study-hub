// Which Math 4-8 (115) question types the on-screen calculator speeds up, and the keys to press.
// The tags in src/data/math/calc.json are my own rule-based judgment from each question's wording (scripts/tag_calc.py), not from NES.
export const MOVES: Record<string, string> = {
  "Statistics": "2nd data (stat), pick 1-Var or 2-Var. Type the numbers into data first. Gives n, mean, Sx, σx, sums, r.",
  "Radicals (exact form)": "2nd x² opens a √ box. The answer stays exact. ◂▸ switches it to a decimal.",
  "Messy decimals": "×10ⁿ for scientific notation. mode sets decimal places (FIX) or SCI.",
  "Counting": "prb opens nPr, nCr and !. Type n, pick the item, type r.",
  "Exponential and log": "log, ln, ^ for powers. 2nd log is 10ˣ and 2nd ln is eˣ.",
  "Large powers and numbers": "^ opens an exponent box. ▶ leaves it.",
  "Trig (needs decimals)": "sin, cos, tan. 2nd gives the inverse. Check mode says DEG.",
  "Probability and expected value": "n/d for fractions, prb for nCr, ◂▸ for the decimal.",
  "Geometry with π": "π key and x². Round only at the end.",
  "Fractions and percents": "n/d is a fraction, 2nd n/d is a mixed number, ◂▸ gives the decimal.",
  "Sequences and series": "table with f(x) = your rule shows many terms at once. Or use ^.",
  "Function values (sto/table)": "table, type f(x), then read rows. Or sto▸ a value into x and type the rule with the x key.",
};
export const LEVEL_TEXT: Record<number, string> = { 2: "Use the calculator", 1: "Calculator is optional" };
