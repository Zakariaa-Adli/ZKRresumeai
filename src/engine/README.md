# Resume engine

A framework-independent resume engine. Nothing here imports Next.js, React,
Zustand, DOM APIs or browser storage, so the same code runs in the browser, in
Node, in a CLI, or inside a future standalone Agent Skill.

The Next.js app is a consumer of this engine. `src/lib/*` keeps thin
compatibility shims (`export * from "@/engine/..."`) so app code and tests keep
their existing import paths.

## Pipeline

```
editable record ──normalizeResume──▶ ResumeDocument ──▶ PDF / DOCX / plain text
        │                                  ▲
        └──appResumeToJsonResume──▶ JSON Resume ──normalizeJsonResume──┘
```

## Modules

| Module | Responsibility |
|---|---|
| `records.ts` | Portable `ResumeWithSections` / `ResumeSectionData` types (the editable record shape). |
| `model.ts` | `normalizeResume` turns a loose record into the renderer-agnostic `ResumeDocument`; text sanitising, RTL/CJK detection, sidebar splitting. |
| `templates.ts` | The six template themes (`modern`, `corporate`, `elegant`, `creative`, `executive`, `minimal`) as data, shared by preview/PDF/DOCX. |
| `json-resume.ts` | [JSON Resume](https://jsonresume.org/schema) types, app record ⇄ JSON Resume adapters, `parseJsonResume`, `normalizeJsonResume`, `jsonResumeToRecord`. |
| `plain-text.ts` | Flattens a document to clean text for scoring and writing tools. |
| `scoring.ts` | Deterministic offline keyword extraction, ATS matching and resume scoring. |
| `text/` | Arabic shaping and a small bidi approximation (no dependencies). |
| `export/pdf.ts` | Themed PDF renderer (`pdf-lib`), returns bytes plus missing-glyph warnings. |
| `export/docx.ts` | Themed DOCX renderer (`docx`), full Unicode via Word shaping. |
| `export/fonts.ts` | Font embedding (`pdf-lib` + `fontkit`); the caller supplies font bytes. |

Font **fetching** is deliberately not here: the app adapter in
`src/lib/export/fonts.ts` knows the `/fonts/*` URLs and caches downloads. A
standalone skill can read the same bundled Noto fonts from disk and pass the
bytes to `buildResumePdf`.

## Usage

```ts
import { normalizeResume, buildResumePdf, buildResumeDocxBuffer, normalizeJsonResume, scoreResume } from "@/engine";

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
- **Offline-first:** every font and every algorithm ships with the repo.
- **Lossless interchange:** fields JSON Resume cannot express are kept in
  documented `x_` extensions (`x_period`, `x_title`, `x_sections`).
- **Portability:** `tests/engine-portability.test.ts` fails if an engine file
  starts importing the app or a browser-only global.
