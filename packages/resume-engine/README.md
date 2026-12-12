# @zkr/resume-engine

A portable, deterministic resume engine. Nothing in this package imports
Next.js, React, Zustand, DOM APIs or browser storage, so the same code runs in
the browser, in Node, in a CLI, or inside an Agent Skill.

The Next.js app in the repository root is a consumer of this package. It uses
patched path aliases (`@zkr/resume-engine`) so the app and its tests compile the
same source.

## Build

```bash
npm install        # inside this folder, or use the repo root node_modules
npm run build      # tsc -> dist/ (CommonJS + .d.ts)
```

`dist/` is generated and git-ignored. The repo root also exposes
`npm run engine:build`.

## CLI

After building, `dist/cli.js` is runnable directly (and is the `zkr-resume`
bin). From the repo root, `npm run zkr-resume -- <args>` does the same.

```bash
node dist/cli.js validate resume.json --json
node dist/cli.js normalize resume.json --out normalized.json
node dist/cli.js score resume.json --job job.txt --json
node dist/cli.js pdf resume.json --out cv.pdf --template elegant --fonts ../../public/fonts
node dist/cli.js docx resume.json --out cv.docx
```

`validate`, `normalize`, `score`, `text`, `pdf`, `docx` and `templates` are the
available commands. Input is a JSON Resume file, the demo editor's record JSON,
or `-` for stdin. `--out`, `--template`, `--fonts`, `--job`, `--format`,
`--json` and `--force` are supported; exit codes are 0 (ok), 1 (invalid data or
runtime error) and 2 (usage error).

Font resolution order: `--fonts`, then `ZKR_FONT_DIR`, then `assets/fonts`
inside this package, then `public/fonts` in the repository root, then
`public/fonts` in the current directory. Pass `--fonts` explicitly when using
the package outside this repository. CJK fonts are only read when the document
contains CJK text.

## Pipeline

```
editable record ──normalizeResume──▶ ResumeDocument ──▶ PDF / DOCX / plain text
        │                                  ▲
        └──appResumeToJsonResume──▶ JSON Resume ──normalizeJsonResume──┘
```

## Modules

| Module | Responsibility |
|---|---|
| `records` | Portable `ResumeWithSections` / `ResumeSectionData` types (the editable record shape). |
| `model` | `normalizeResume` turns a loose record into the renderer-agnostic `ResumeDocument`; text sanitising, RTL/CJK detection, sidebar splitting. |
| `templates` | The six template themes (`modern`, `corporate`, `elegant`, `creative`, `executive`, `minimal`) as data. |
| `json-resume` | [JSON Resume](https://jsonresume.org/schema) types, record ⇄ JSON Resume adapters, `parseJsonResume`, `normalizeJsonResume`, `jsonResumeToRecord`. |
| `plain-text` | Flattens a document to clean text for scoring and writing tools. |
| `scoring` | Deterministic offline keyword extraction, ATS matching and resume scoring. |
| `text/` | Arabic shaping and a small bidi approximation (no dependencies). |
| `export/pdf` | Themed PDF renderer (`pdf-lib`), returns bytes plus missing-glyph warnings. |
| `export/docx` | Themed DOCX renderer (`docx`), full Unicode via Word shaping. |
| `export/fonts` | Font embedding (`pdf-lib` + `fontkit`); the caller supplies font bytes. |

Font **fetching** is deliberately not here. The browser adapter in the app
(`src/lib/export/fonts.ts`) knows the `/fonts/*` URLs; a Node CLI reads the same
bundled Noto TTFs from disk and passes the bytes to `buildResumePdf`.

## Library usage

```ts
const {
  normalizeResume,
  normalizeJsonResume,
  parseJsonResume,
  documentToPlainText,
  scoreResume,
  buildResumePdf,
  buildResumeDocxBuffer,
} = require("@zkr/resume-engine");

const document = normalizeResume(resumeRecord);
const { bytes, warnings } = await buildResumePdf(document, fontBytes);
const docx = await buildResumeDocxBuffer(document);

const fromJson = normalizeJsonResume(parseJsonResume(jsonText), { templateId: "elegant" });
const review = scoreResume({ resumeText: documentToPlainText(fromJson) });
```

## Guarantees

- **Deterministic:** no clock reads, randomness or network access in the
  renderers. PDFs use fixed creation dates, so identical input yields identical
  bytes.
- **Offline-first:** every font and every algorithm ships with the repository.
- **Lossless interchange:** fields JSON Resume cannot express are kept in
  documented `x_` extensions (`x_period`, `x_title`, `x_sections`).
- **Portability:** the repository test suite scans this folder and fails if an
  engine file imports the app, Next.js, React, Zustand, an `@/` alias or a
  browser-only global.
