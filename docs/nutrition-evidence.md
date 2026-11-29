# Nutrition targets: what they are and why

Every number the app shows as a target comes from `src/lib/calc.ts`. This page lists each rule, the formula, and the source it rests on. Nutrition values for individual foods (`src/data/meals.ts`) are estimates for common Swiss products, not lab values; packaging labels win.

## 1. Maintenance calories (TDEE)

```
BMR  = 10 × weight(kg) + 6.25 × height(cm) − 5 × age + s      s: male +5, female −161, unset −78 (the midpoint)
TDEE = BMR × activity      activity: 1–2×/week 1.375 · 3–4×/week 1.55 · 5+×/week 1.725
```

- **Mifflin-St Jeor** predicted resting metabolic rate within 10% of measured values in more people, obese and non-obese, than any other equation tested, and had the narrowest error range (Frankenfield et al. 2005).
- The ±10% error still applies to an individual, about ±250 kcal for a 75 kg adult. That is the main reason calorie targets are ranges, judged over a week (section 3).
- Age left blank → 25 is used, and the Goals tab says so.

## 2. Calorie windows per strategy

| Strategy | Daily target (7-day average) | Formula in code |
|---|---|---|
| Lean bulk | maintenance **+5% to +15%** | `[tdee × 1.05, tdee × 1.15]` |
| Bulk | maintenance **+10% to +20%** | `[tdee × 1.10, tdee × 1.20]` |
| Cut | lose **0.5–1% of body weight per week** | `[tdee − w × 11, tdee − w × 5.5]` |

All values are rounded to the nearest 50 kcal.

- **Surplus.** For bodybuilders in the off-season, Iraki et al. (2019) recommend eating ~10–20% above maintenance, aiming for ~0.25–0.5% body-weight gain per week. They advise trained (intermediate/advanced) lifters to stay at the low end, since a larger surplus mostly adds fat once the rate of muscle gain is limited. The review also cites trained athletes doing better on a 200–300 kcal surplus than on a larger one.
  - **Bulk** uses the full 10–20% range.
  - **Lean bulk** is centred on the low end (10%), ±5%. Its top overlaps the bottom of bulk on purpose: they are points on one scale, not separate regimes.
- **Deficit.** For natural bodybuilders cutting, Helms et al. (2014) recommend losing ~0.5–1% of body weight per week to keep as much muscle as possible. They set intake to hit that rate rather than giving a fixed deficit.
  - The app turns the rate into calories with ~7,700 kcal per kg of body fat: daily deficit = w × (0.5–1%) × 7,700 ÷ 7 = **w × 5.5 to w × 11 kcal**.
  - For 75 kg that is a 410–825 kcal/day deficit.

Example: 75 kg, 176 cm, male, 25 y, 3–4×/week → TDEE ≈ 2,680 kcal.

| Strategy | Old window | New window |
|---|---|---|
| Lean bulk | 2,900–3,000 (100 kcal wide) | **2,800–3,100** (300) |
| Bulk | 3,150–3,300 (150) | **2,950–3,200** (250) |
| Cut | 2,100–2,300 (200) | **1,850–2,250** (400) |

## 3. Why the calorie check is a 7-day average

- **Small daily differences cancel out.** Body-weight change follows energy balance over weeks, so a 300 kcal surplus one day and a 200 kcal deficit the next come to nearly the same result.
- **Daily logs are noisy.** Food labels and canteen portions often differ from the real values by 10–20%, and TDEE carries the ±10% error from section 1.
- **What the app checks.** The Log tab rates calories on the average of the days logged in the last 7 days. Protein is still checked per day, because each day's intake matters for muscle protein synthesis.
- **The final check is body weight.** If the 2–3-week weight trend misses the intended rate, move intake by ~5% of maintenance.

## 4. Protein

| Strategy | Target (g per kg body weight per day) |
|---|---|
| Lean bulk | 1.8–2.0 |
| Bulk | 1.8–2.2 |
| Cut | 2.0–2.3 |

- In a meta-analysis of resistance training studies (Morton et al. 2018), the extra gain in fat-free mass levelled off at ~1.6 g/kg/day, with the 95% confidence interval reaching ~2.2 g/kg/day.
  - The surplus targets sit at and above that point, so most people clear the level where gains flatten out.
- In a deficit, higher intakes help preserve lean mass. Helms et al. (2014) suggest 2.3–3.1 g/kg of *lean* body mass, which for typical body-fat levels is about 2.0–2.6 g/kg of total body weight. The app uses the lower part of that range.

## 5. Per-meal protein cap when a meal is skipped

When a meal is skipped, its protein is spread over the meals still ahead, up to **50 g per meal** (40 g for the extra block, 25 g for snacks).

- **Why spread it out.** Schoenfeld & Aragon (2018) suggest ~0.4 g/kg per meal over at least four meals as a practical way to reach daily targets. For 75 kg that is ~30 g per meal, so 50 g leaves room to catch up.
- **Why 50 g is not a physiological limit.** Trommelen et al. (2023) found that 100 g of protein after exercise gave a larger and longer anabolic response than 25 g, with no upper limit observed. The cap is there for comfort and digestion, not because more protein would be wasted.
- **Why the leftover isn't moved.** Whatever the caps can't absorb is left out rather than piled into the last meal of the day.

## 6. Expected monthly change (Goals tab)

The per-strategy rates of body-weight and skeletal-muscle change are rough planning figures for an intermediate lifter, not predictions.

- **Weight.** It follows calories, so it scales with the surplus or deficit above.
- **Muscle.** Gain is capped by training age, sleep and programme quality, not by calories.
- **Muscle readings.** Bioimpedance (InBody) readings move 0.5–1 kg with hydration alone, so judge trends over 2–3 months.

## Sources

- Frankenfield D, Roth-Yousey L, Compher C. Comparison of predictive equations for resting metabolic rate in healthy nonobese and obese adults: a systematic review. *J Am Diet Assoc* 2005;105(5):775–789. https://pure.psu.edu/en/publications/comparison-of-predictive-equations-for-resting-metabolic-rate-in-/
- Iraki J, Fitschen P, Espinar S, Helms E. Nutrition recommendations for bodybuilders in the off-season: a narrative review. *Sports* 2019;7(7):154. https://www.mdpi.com/2075-4663/7/7/154
- Helms ER, Aragon AA, Fitschen PJ. Evidence-based recommendations for natural bodybuilding contest preparation: nutrition and supplementation. *JISSN* 2014;11:20. https://pmc.ncbi.nlm.nih.gov/articles/PMC4033492/
- Morton RW, et al. A systematic review, meta-analysis and meta-regression of the effect of protein supplementation on resistance training-induced gains in muscle mass and strength in healthy adults. *Br J Sports Med* 2018;52(6):376–384. https://pubmed.ncbi.nlm.nih.gov/28698222/
- Schoenfeld BJ, Aragon AA. How much protein can the body use in a single meal for muscle-building? Implications for daily protein distribution. *JISSN* 2018;15:10. https://pubmed.ncbi.nlm.nih.gov/29497353/
- Trommelen J, et al. The anabolic response to protein ingestion during recovery from exercise has no upper limit in magnitude and duration in vivo in humans. *Cell Rep Med* 2023;4(12):101324. https://pubmed.ncbi.nlm.nih.gov/38118410/
