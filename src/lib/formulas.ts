// Formula reference for Mathematics 4-8 (115).
// "sheet": items I read on the official NES "Definitions and Formulas" PDF.
// "check": items I could not read cleanly from the PDF, so confirm them on the official page.
// "memo": my own list of things the sheet does NOT give you. Not from NES.

export const OFFICIAL_SHEET_URL = "https://www.tx.nesinc.com/Content/StudyGuide/docs/TX_DefinitionsAndFormulas.pdf";
export const OFFICIAL_CALC_URL = "https://www.tx.nesinc.com/content/docs/calculator_tutorial.pdf";

export type FormulaKind = "sheet" | "check" | "memo";
export interface FormulaSection { kind: FormulaKind; title: string; items: string[] }

export const FORMULAS: FormulaSection[] = [
  { kind: "sheet", title: "Calculus", items: [
    "First derivative: f′(x) = dy/dx",
    "Second derivative: f″(x) = d²y/dx²",
  ] },
  { kind: "sheet", title: "Probability", items: [
    "P(A or B) = P(A) + P(B) − P(A and B)",
  ] },
  { kind: "sheet", title: "Algebra", items: [
    "i is the imaginary unit, i² = −1",
    "A⁻¹ is the inverse of matrix A",
    "Compound interest: A = P(1 + r/n)^(nt), where A = final value, P = principal, r = interest rate, t = term, n = number of divisions within the term",
    "Greatest integer function ⌊x⌋ = the integer n with n ≤ x < n + 1",
  ] },
  { kind: "sheet", title: "Geometry", items: [
    "Circle circumference: C = 2πr",
    "Circle area: A = πr²",
    "Sphere surface area: 4πr²",
    "Cylinder lateral surface area: 2πrh",
    "Triangle area: A = ½ · base · height",
    "Rhombus area: A = ½ · d₁ · d₂ (the two diagonals)",
    "Trapezoid area: A = ½ · height · (base₁ + base₂)",
    "Marks for congruent angles, congruent sides and parallel sides are shown on the sheet",
  ] },
  { kind: "sheet", title: "Volume", items: [
    "Prism: V = (area of base) · height",
    "Cylinder: V = (area of base) · height",
    "Cone: V = ⅓ · (area of base) · height",
    "Sphere: V = (4/3)πr³",
  ] },
  { kind: "sheet", title: "Trigonometry", items: [
    "Law of Sines: a / sin A = b / sin B = c / sin C",
    "Law of Cosines: c² = a² + b² − 2ab · cos C (same pattern for the other two sides)",
  ] },
  { kind: "check", title: "Read these on the real sheet (my copy was unclear)", items: [
    "Probability: the line for P(A and B) was garbled when I read the PDF. The usual rule is P(A and B) = P(A) · P(B | A). Confirm it on the official page.",
    "Matrices: the sheet names the inverse A⁻¹. I did not confirm that it gives the 2×2 determinant or inverse formulas, so memorize them (below).",
  ] },
  { kind: "memo", title: "Algebra and functions", items: [
    "Slope m = (y₂ − y₁)/(x₂ − x₁); y = mx + b; y − y₁ = m(x − x₁)",
    "Quadratic formula x = (−b ± √(b² − 4ac)) / (2a); vertex x = −b/(2a); discriminant b² − 4ac",
    "Vertex form y = a(x − h)² + k",
    "Arithmetic: aₙ = a₁ + (n − 1)d; Sₙ = n(a₁ + aₙ)/2",
    "Geometric: aₙ = a₁rⁿ⁻¹; Sₙ = a₁(1 − rⁿ)/(1 − r)",
    "Simple interest I = Prt; percent change = (new − old)/old × 100",
    "Remainder theorem: the remainder of f(x) ÷ (x − c) is f(c)",
    "2×2 matrix [a b; c d]: determinant = ad − bc; inverse = (1/(ad − bc)) · [d −b; −c a]",
  ] },
  { kind: "memo", title: "Geometry and measurement", items: [
    "Pythagorean theorem a² + b² = c²; special right triangles 45-45-90 (1 : 1 : √2) and 30-60-90 (1 : √3 : 2)",
    "SOH-CAH-TOA; sin²θ + cos²θ = 1; 180° = π radians",
    "Rectangle A = lw; parallelogram A = bh; polygon angle sum 180(n − 2); regular polygon interior angle 180(n − 2)/n",
    "Arc length = (θ/360) · 2πr; sector area = (θ/360) · πr²",
    "Pyramid volume (1/3)Bh; prism surface area = 2(lw + lh + wh)",
    "Distance √((x₂ − x₁)² + (y₂ − y₁)²); midpoint ((x₁ + x₂)/2, (y₁ + y₂)/2)",
    "Similar figures: lengths scale by k, areas by k², volumes by k³",
    "Euler: V − E + F = 2; Heron: A = √(s(s − a)(s − b)(s − c)), s = (a + b + c)/2",
    "1 ft² = 144 in²; 1 yd³ = 27 ft³; 1 m² = 10,000 cm²",
  ] },
  { kind: "memo", title: "Probability and statistics", items: [
    "Mean = sum ÷ n; z = (x − μ)/σ; IQR = Q3 − Q1; outlier fences Q1 − 1.5·IQR and Q3 + 1.5·IQR",
    "Standard deviation √(Σ(x − mean)²/n) (sample: divide by n − 1)",
    "Combinations C(n,r) = n!/(r!(n − r)!); permutations P(n,r) = n!/(n − r)!",
    "Binomial: C(n,k) pᵏ (1 − p)ⁿ⁻ᵏ; expected value = Σ(value × probability)",
    "Empirical rule 68-95-99.7; margin of error z·σ/√n (z = 1.96 for 95%)",
  ] },
];
