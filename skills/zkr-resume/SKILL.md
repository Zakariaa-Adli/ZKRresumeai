---
name: zkr-resume
description: Validate, normalize, score and export resumes offline with JSON Resume. Use when asked to create, review, ATS-check, reformat, or export a resume/CV to PDF or DOCX.
---

# ZKR Resume Skill

Turn resume information into a valid JSON Resume document, review it against a
job description, and produce deterministic PDF/DOCX files. All work is local:
no API keys, no network calls, no database, and no account required.

## When to use

- The user wants a new resume/CV, an update to an existing one, or a different format.
- The user wants an ATS/keyword review against a job posting.
- The user wants a themed PDF or Word file, including Arabic or Chinese text.

## Prerequisites

Node.js 18.18 or newer. From the repository root, build the engine once:

```bash
npm install
npm run engine:build
```

Then either run the CLI from the repo root (`npm run zkr-resume -- ...`) or use
the wrappers in `scripts/`. If the skill folder is copied elsewhere, set:

- `ZKR_RESUME_CLI` — absolute path to `dist/cli.js` of `@zkr/resume-engine`
- `ZKR_RESUME_FONTS` — directory containing the bundled Noto `.ttf` files

The wrappers also find `@zkr/resume-engine/cli` via Node resolution and use
`public/fonts` in this repository by default.

## Workflow

1. **Gather facts.** Ask for the person's name, contact details, roles with
   dates and measurable results, education, skills and any target role. Do not
   invent employers, dates or metrics. For Arabic/Chinese input, keep the
   original script.
2. **Write a JSON Resume file.** Follow `references/json-resume.md` and copy
   `examples/sample-resume.json` (or `arabic-resume.json` / `cjk-resume.json`)
   as a starting point. Put temporary files under the skill's `examples/` or a
   temp directory; never overwrite a user's existing resume without asking.
3. **Validate.** `node scripts/zkr-resume.mjs validate <input> --json`. Fix all
   errors before continuing; report warnings to the user.
4. **Review.** If a job description is available, save it to a text file and
   run `node scripts/zkr-resume.mjs score <input> --job <job.txt> --json`.
   Suggest concrete, truthful edits for missing keywords and missing metrics;
   see `references/ats-guidance.md`.
5. **Export.** Use the generator: `node scripts/generate.mjs <input> --format pdf --out <file> --template modern`.
   Supported templates and layout guidance are in `references/formatting.md`.
   Tell the user the output path and any glyph warnings.
6. **Verify.** Check the file exists and has a PDF (`%PDF`) or DOCX (`PK`)
   header. The CLI prints the byte count after writing.

## Commands

```
zkr-resume validate <input> [--json]
zkr-resume normalize <input> [--format json-resume|document] [--out <file>]
zkr-resume score <input> [--job <file>] [--json]
zkr-resume text <input>
zkr-resume pdf <input> [--out <file>] [--template <id>] [--fonts <dir>]
zkr-resume docx <input> [--out <file>] [--template <id>]
zkr-resume templates
```

`<input>` is a JSON Resume file, the demo editor's record JSON, or `-` for
stdin. `--force` overwrites existing outputs. Exit codes: 0 success, 1 invalid
data/runtime error, 2 usage error. Templates: `modern`, `corporate`,
`elegant`, `creative`, `executive`, `minimal` (all deterministic).

## Files in this skill

- `SKILL.md` — this guide.
- `scripts/zkr-resume.mjs` — pass-through to the engine CLI with font defaults.
- `scripts/generate.mjs` — document generation (`--format pdf|docx|json-resume|text`).
- `scripts/lib.mjs` — CLI/font discovery shared by the wrappers.
- `references/json-resume.md` — schema fields, extensions and record mapping.
- `references/ats-guidance.md` — how scoring works and how to interpret it.
- `references/formatting.md` — templates, typography, Arabic/CJK and fonts.
- `examples/` — ready-to-copy English, Arabic and Chinese JSON Resume samples.

## Limits and safety

- The scoring and ATS logic is an explainable heuristic, not a guarantee of
  passing an ATS. Never claim otherwise.
- JSON Resume has no field for every section type; documented `x_` extensions
  preserve extra data (`x_period`, `x_title`, `x_sections`).
- PDF replaces glyphs it cannot render and reports a warning; DOCX keeps the
  original Unicode and lets Word shape it. CJK PDFs embed the full font and are
  about 11 MB by design.
- Do not publish or distribute this skill without review. Fonts are Noto under
  the SIL Open Font License (`public/fonts/LICENSE`).
