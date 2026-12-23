#!/usr/bin/env python3
"""Tag Math 4-8 (115) questions by how much the on-screen calculator helps.
Level 2 = use it, 1 = optional (quick either way). Questions not listed are better done by hand or need no calculator.
These tags are my own rule-based judgment from the question wording, not from NES."""
import json, re, sys
pool = json.load(open('src/data/math/pool.json'))
R = lambda p: re.compile(p, re.I)

RULES = [  # (type, level, pattern on question text, extra 'also needs digits')
 ("Statistics", 2, R(r"standard deviation|variance|regression|correlation|margin of error|confidence interval|line of best fit|least[- ]squares|interquartile|\bIQR\b|test statistic|standard error"), True),
 ("Statistics", 1, R(r"z-score|z score|residual|\bmean\b|average|median|quartile|\bmode\b|data set|data:"), True),
 ("Counting", 2, R(r"permutation|combination|\bnCr\b|\bnPr\b|\d+!|factorial|committee|arrangements|ways (can|to)|how many (different )?(ways|arrangements|outcomes|codes|passwords|license)"), True),
 ("Exponential and log", 2, R(r"\blog\b|\bln\b|logarithm|e\^|compound(ed)? (interest|continuous)|compounded|half-life|exponential (growth|decay|model)|doubling|continuously"), True),
 ("Trig (needs decimals)", 2, R(r"law of (sines|cosines)|(sin|cos|tan)\s*\(?\s*\d|nearest (tenth|hundredth|degree)|angle of (elevation|depression)|\b(sin|cos|tan)\b.*(=|of).*\d"), True),
 ("Radicals (exact form)", 2, R(r"√|radical|rationaliz|simplif\w* .*root|square root of \d|equivalent to .*root"), True),
 ("Messy decimals", 2, R(r"nearest (tenth|hundredth|thousandth|whole number)|approximately|rounded to|\d+\.\d{2,}|scientific notation|×\s*10|\d{1,3},\d{3}"), True),
 ("Large powers and numbers", 2, R(r"\d\^\d{2,}|\d{2,}\^|\b\d{5,}\b"), True),
 ("Sequences and series", 1, R(r"arithmetic (sequence|series)|geometric (sequence|series)|sum of the first|\d+(th|st|nd|rd) term|common (ratio|difference)|recursive|explicit formula"), True),
 ("Fractions and percents", 1, R(r"mixed number|\d+\s*/\s*\d+|fraction|simplest form|reciprocal|percent|%"), True),
 ("Function values (sto/table)", 1, R(r"f\(\s*[-−\d]|g\(\s*[-−\d]|evaluate|value of the (expression|function)|table of values|substitut|composite|f\(g\("), True),
 ("Geometry with π", 1, R(r"circumference|volume of|surface area|cylinder|sphere|cone|circle|arc length|sector|Pythagorean|hypotenuse|diagonal"), True),
 ("Probability and expected value", 1, R(r"probability|expected (value|net|gain|payoff)|odds|without replacement|with replacement|P\([A-Z]"), True),
]
NEEDS_DIGITS = re.compile(r"\d")
HAND = R(r"which (of the following )?(best|statement|describes|is true)|proof|counterexample|reasoning|explain|vocabulary|strategy|student(s)? (is|are|says|thinks|misconception)|teacher|lesson|instruction|manipulative|assessment|misconception|radian|degrees? to radians|in radians|expressed in terms of π")

out, cnt = {}, {}
for q in pool:
    text = q['q'] + " " + " ".join(q['o'])
    stem = q['q']
    if re.search(r"multiplied by .* (and then|then) .*added|added to (each|every)", q['q']): continue
    if q['d'] >= 4: continue   # competencies 015-019: reasoning, communication, teaching. No calculator.
    if not NEEDS_DIGITS.search(text): continue
    if HAND.search(stem) and not re.search(r"standard deviation|regression|correlation|log|ln|nearest", stem, re.I): continue
    for typ, lvl, pat, _ in RULES:
        if pat.search(stem) or (typ in ("Radicals (exact form)",) and pat.search(text)):
            out[q['id']] = [lvl, typ]; cnt[(lvl, typ)] = cnt.get((lvl, typ), 0) + 1
            break
json.dump(out, open('src/data/math/calc.json', 'w'), separators=(',', ':'), ensure_ascii=False)
print(len(out), "of", len(pool), "tagged")
for k, v in sorted(cnt.items(), key=lambda x: (-x[0][0], -x[1])): print(k, v)
if len(sys.argv) > 1:
    import random; random.seed(int(sys.argv[1]))
    ids = list(out); random.shuffle(ids)
    byid = {q['id']: q for q in pool}
    for i in ids[:int(sys.argv[2]) if len(sys.argv) > 2 else 20]:
        print(out[i], "|", byid[i]['q'][:150].replace("\n", " "))
