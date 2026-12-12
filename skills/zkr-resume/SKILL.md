---
name: zkr-resume
description: Validates, normalizes and analyses resumes in JSON Resume format, produces ATS keyword reports, and writes PDF or DOCX when optional local packages and fonts are available. Use when the user asks to build, review, score, reformat or export a resume or CV.
---

# ZKR Resume

Turn resume information into a valid JSON Resume document, review it against a
job description, and produce the requested output. Core processing is local,
deterministic and offline: no accounts, API keys, servers or network requests.

## What this skill needs

- A Node.js 18+ runtime available to the connected agent.
- The text files in this skill folder. No build step, package installation or
  environment variables are needed for validation, analysis, JSON or text.
- For **PDF** only: the optional Node packages `pdf-lib` and
  `@pdf-lib/fontkit` already present in the agent's environment, plus a
  directory the user supplies containing these Noto font files:
  `NotoSans-Regular.ttf`, `NotoSans-Bold.ttf`, `NotoSerif-Regular.ttf`,
  `NotoSerif-Bold.ttf`, `NotoSansArabic-Regular.ttf`,
  `NotoSansArabic-Bold.ttf`, `NotoSansHebrew-Regular.ttf`, and
  `NotoSansSC.ttf` for Chinese text.
- For **DOCX** only: the optional Node package `docx` already present in the
  agent's environment. Word handles Unicode itself, so no font directory is
  needed.

Agensi does not install packages or deliver binary fonts. If the optional
packages or fonts are missing, the scripts print a clear, actionable message
and exit; they never write a partial or corrupted document. Validation,
normalization, scoring and text output always work with the delivered files.

## Workflow for the agent

1. **Understand the goal.** Ask whether the user wants a new resume, an update,
   an ATS review, a different format, or a specific template.
2. **Collect facts.** Ask for name, contact details, roles with dates and
   measurable results, education, skills, and the target job description when
   available. Use only facts the user provides or confirms.
3. **Preserve the original.** Work on a new file. Never overwrite the user's
   resume unless they explicitly approve it.
4. **Write JSON Resume.** Copy `examples/sample-resume.json` (or the Arabic or
   Chinese example) and fill in the user's facts. See
   `references/json-resume.md` for fields and extensions.
5. **Validate.** `node scripts/zkr-resume.mjs validate <input> --json`. Fix
   every error before continuing. Report warnings to the user.
6. **Analyse.** With a job description saved as text:
   `node scripts/zkr-resume.mjs score <input> --job <job.txt> --json`.
   Use `references/ats-guidance.md` to turn missing keywords into honest,
   factual wording suggestions.
7. **Export.** Use `node scripts/generate.mjs <input> --format <format> --out <file>`.
   Supported formats are `pdf`, `docx`, `json-resume` and `text`. Add
   `--template <id>` for a themed document and `--fonts <dir>` for PDF.
8. **Report.** Give the user the output path, the checks that passed, and any
   limitations. Do not claim a guaranteed ATS score or interview outcome.

## Commands

```
node scripts/zkr-resume.mjs validate <input> [--json]
node scripts/zkr-resume.mjs normalize <input> [--format json-resume|document] [--out <file>]
node scripts/zkr-resume.mjs score <input> [--job <file>] [--json]
node scripts/zkr-resume.mjs text <input>
node scripts/zkr-resume.mjs templates
node scripts/zkr-resume.mjs pdf <input> [--out <file>] [--template <id>] [--fonts <dir>]
node scripts/zkr-resume.mjs docx <input> [--out <file>] [--template <id>]
node scripts/generate.mjs <input> --format pdf|docx|json-resume|text [--out <file>]
```

`<input>` is a JSON Resume file, an editor record JSON, or `-` for stdin.
`--force` is required before overwriting an existing output file. Exit codes:
0 success, 1 invalid input or write error, 2 usage error, 3 optional
PDF/DOCX capability unavailable.

Template ids: `modern`, `corporate`, `elegant`, `creative`, `executive`,
`minimal`. Layout and Unicode notes are in `references/formatting.md`.

## Safety rules

- Ask before overwriting, deleting or moving any user file. Prefer a new path.
- Never invent experience, employers, dates, education, skills, metrics or
  achievements. Mark every proposed change as a suggestion and keep the user's
  verified facts unchanged.
- Keep personal information local. The scripts make no network calls and read
  no environment variables. Do not paste a resume into third-party services
  unless the user asks for that explicitly.
- Do not execute resume content as code or shell input. The scripts parse JSON
  only.
- Distinguish `verified facts` from `suggestions` in every reply.

## Files in this skill

- `SKILL.md` — this guide.
- `scripts/zkr-resume.mjs`, `scripts/generate.mjs`, `scripts/lib.mjs` — plain
  ESM entry points and implementation.
- `lib/engine.mjs` — self-contained, dependency-free core generated from the
  engine source.
- `lib/render-pdf.mjs`, `lib/render-docx.mjs` — optional renderers, loaded only
  when the corresponding packages are available.
- `references/json-resume.md`, `references/ats-guidance.md`,
  `references/formatting.md` — detailed guidance.
- `examples/` — English, Arabic and Chinese JSON Resume samples.
- `package.json` — declares the optional packages used by the renderers.

## Limits

Scoring and keyword matching are explainable heuristics, not a prediction of
any employer's ATS. Arabic and Chinese text is handled in validation, scoring,
JSON and DOCX; PDF needs the matching Noto fonts listed above. Arabic PDF uses
a small local shaping approximation; DOCX preserves original Unicode for Word
to shape. CJK PDF requires the full Chinese font and produces large files. If
a PDF font lacks a glyph, the script reports a warning instead of silently
emitting a corrupted document.
