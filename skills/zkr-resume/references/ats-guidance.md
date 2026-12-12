# ATS guidance

`score` and `atsOptimize` are local, deterministic heuristics. They help a
human reviewer spot gaps; they do not predict any employer's actual ATS.

## What the score measures

| Component | Rule |
|---|---|
| Structure | Starts at 60, +20 above 150 words, +10 above 300 words, capped at 100. |
| Impact | 85 if the text contains a digit, otherwise 55. |
| Formatting | 82 above 50 words, otherwise 60. |
| Keywords | Defaults to 70; with `--job`, the percentage of the job's top 15 keywords found in the resume. |

The overall score is the rounded mean of the four components.

## Keyword extraction

- Lowercases text, keeps `a-z`, digits, `+`, `.`, `#` and spaces.
- Drops words of two characters or fewer and a small stop-word list.
- Ranks by frequency; ties keep first-occurrence order. The ATS command uses
  the top 15 job keywords and reports matched and missing lists.
- Matching is plain substring containment, so `design` matches `designing`.
  This is intentionally simple and fully explainable.

## Suggestions

The command suggests three things when applicable:

- Start bullets with strong action verbs (Led, Built, Launched).
- Add measurable results and numbers to quantify impact.
- Add detail if the resume is shorter than 150 words.

## How to use the report responsibly

1. Only add keywords that truthfully describe the person's experience.
2. Prefer rewriting an existing bullet over adding an unsubstantiated claim.
3. Use `--job <file>` with the exact posting text; generic job descriptions
   produce generic advice.
4. Treat missing keywords as a review prompt, not an instruction to stuff terms.
5. Re-run `score` after each edit to confirm the report changed as expected.

## Example

```bash
node scripts/zkr-resume.mjs score examples/sample-resume.json --job job.txt --json
```

The JSON includes `report.score`, `report.feedback`, `report.suggestions` and,
when a job file was supplied, `ats.matchedKeywords` / `ats.missingKeywords`.
