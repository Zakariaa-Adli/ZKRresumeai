# ZKR Resume

A resume builder demo built with Next.js 15 (App Router) and Tailwind CSS, plus
a portable resume engine, a Node CLI and a self-contained Agensi Skill. The
website has **no backend** — no database, no authentication, and no external
API calls. Everything there runs in the browser.

## What this is

Two demo experiences, sharing the same branding, components, and design system:

1. **Client demo** — landing page, browsable template gallery with a detail page per template, a dashboard with a resume list, a resume editor with a live preview, deterministic offline writing tools, and PDF/DOCX/JSON export. Resume data is stored in `localStorage` via a persisted Zustand store, seeded with one realistic sample resume. The six templates are real: choosing one changes the preview, the PDF and the DOCX layout.
2. **Admin demo** — a separate `/admin` section (overview stats, users table, template catalog) showing what an admin screen could look like. All admin data is static/mock — it is not connected to the client demo's local data.

There is no login, no registration, no real user accounts, and no server-side persistence of any kind.

Alongside the website, this repository also contains `packages/resume-engine/`
(a framework-free engine), its Node CLI, and `skills/zkr-resume/` (the
self-contained Agensi release candidate). Original work is proprietary; see
`LICENSE`, `SECURITY.md`, `CHANGELOG.md` and `release/RELEASE-REPORT.md`.

## Tech stack

- **Framework:** Next.js 15 (App Router)
- **UI:** Tailwind CSS + Radix UI primitives (shadcn/ui style), Framer Motion
- **State:** Zustand, persisted to `localStorage` for the resume data only
- **Validation:** Zod (used for the contact form only)
- **Writing tools:** deterministic, offline heuristic functions in `src/lib/ai-tools.ts` — no API key, no network call, no cost
- **Exports:** `pdf-lib` (PDF) and `docx` (Word), built entirely client-side and downloaded via the browser
  - PDF embeds Noto fonts (`public/fonts/`, SIL OFL) with real Arabic shaping, Hebrew, and CJK support. Characters with no available glyph are replaced and reported as a warning. CJK PDFs embed the full Chinese font, so those files are noticeably larger (about 11 MB) than Latin-only exports.
  - DOCX uses real Word headings, bullet lists, right-aligned dates and RTL paragraphs; Word handles any Unicode text natively.
  - JSON downloads are valid [JSON Resume](https://jsonresume.org/schema) documents, produced by the same engine used by the CLI and the Agent Skill.

## Running locally

```bash
npm install
npm run dev
```

The app runs at `http://localhost:3000`. No environment variables, database, or API keys are required.

`.env.example` lists two optional, non-secret variables that only affect page metadata (app name/URL used in `<title>`, Open Graph tags, and the sitemap). You can ignore it entirely for local development.

## Verification

```bash
npm run lint        # ESLint — clean
npm run type-check  # TypeScript — clean
npm test            # Vitest — engine, CLI, Agensi release, exports, templates and store tests
npm run build       # Production build — all routes compile and prerender
```

## Standalone engine and CLI

`packages/resume-engine` is an independent, framework-free package. It builds
to CommonJS + type declarations and ships a `zkr-resume` CLI for validating,
normalizing, scoring and exporting resumes offline (Arabic and CJK included):

```bash
npm run engine:build
npm run zkr-resume -- validate resume.json --json
npm run zkr-resume -- pdf resume.json --out cv.pdf --template elegant --fonts ./public/fonts
```

See `packages/resume-engine/README.md` for the full API and CLI reference.
`skills/zkr-resume/` is the self-contained Agensi release: its text-only scripts
run the core workflows with no build step or dependencies. Release tooling lives
in `scripts/`, buyer-facing docs in `release/`, and the local ZIP is written to
the git-ignored `dist/` directory via `node scripts/package-agensi-skill.mjs`.

## Project structure

```
src/
  app/
    (dashboard)/dashboard/...   client demo: dashboard, resumes, resume editor, templates picker
    (admin)/admin/...           admin demo: overview, users, templates
    templates/                  public template gallery + per-template detail page
    contact/, pricing/          marketing pages (contact form and pricing are simulated, no backend)
  components/
    ui/                         design-system primitives (buttons, dialogs, inputs, etc.)
    layout/                     navbar, sidebar, mobile nav, footer, theme toggle
    resume/                     section editor, AI tools panel, resume preview
    shared/                     misc shared UI (empty states, animated container, etc.)
  data/                         all mock/demo data lives here (templates, demo resume, mock users/activity)
  hooks/                        thin hooks over the local resumes store
  stores/                       persisted Zustand store for demo resumes
  lib/                          app-facing helpers: ai-tools (writing tools), resume-export
                                (browser download facade), plus compatibility shims that
                                re-export the portable engine
packages/resume-engine/       standalone resume engine package: records, normalization,
JSON Resume adapters, template themes, scoring, Arabic/bidi text,
PDF + DOCX renderers, font embedding
tests/                          vitest suites for the model, engine, CLI, Agensi release, exports and store hooks
public/fonts/                   Noto fonts embedded in PDFs (see LICENSE)
skills/zkr-resume/              self-contained, text-only Agensi skill (SKILL.md, scripts, lib, references, examples)
release/                        buyer-facing listing draft and release report
scripts/                        release tooling (build skill bundles, package the ZIP)
dist/                           generated release artifacts (git-ignored)
```

## Documentation and policy

- `LICENSE` — proprietary, all rights reserved for original ZKRresumeai work; third-party licences are respected.
- `SECURITY.md` — private vulnerability reporting guidance.
- `CHANGELOG.md` — shipped milestones from Git history.
- `packages/resume-engine/README.md` — engine API and CLI reference.
- `skills/zkr-resume/SKILL.md` — buyer-facing Agent Skill instructions.
- `release/agensi-listing-draft.md` and `release/RELEASE-REPORT.md` — listing copy and release notes.

A proprietary notice does not make a public repository private: anyone who can view it may read it. The notice states usage rights, not secrecy.

## Extending this into a real product

If you want to turn this back into a full product with real accounts and persistence, the natural next steps are: add an auth provider, put the resume store behind real API routes backed by a database, and swap the heuristic AI functions in `src/lib/ai-tools.ts` for real LLM calls. None of that exists in this build by design — it's intentionally a clean, dependency-light UI demo.
