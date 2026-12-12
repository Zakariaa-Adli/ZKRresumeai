# Phase 5 release report — ZKR Resume Agensi Skill

Status: locally prepared and verified release candidate. **Not published, not submitted, not priced, no Creator Mode or payout changes.** This report does not claim that Agensi's own security review has passed.

## Official requirements checked

- What you can sell: one Skill is one ZIP containing one SKILL.md plus supporting files. Text files only; MCP servers, installers and off-platform dependencies are not allowed.
- Submit from your agent: **100 files and 5 MB per upload**; listing text may not link to other websites; at least three plain-language things the skill does.
- Security: valid SKILL.md frontmatter and folder layout; no node_modules, .git, caches, binaries, compiled code or bundled dependencies; scan for dangerous commands, secrets, environment harvesting, network access, obfuscation and prompt injection.
- Terms: skills are delivered only through the agent connection; no off-platform links, sign-ups or hosted servers; accurate claims about functionality.
- Frontmatter specification: required `name` and `description`; `name` must match the parent folder; description should say what the skill does and when to use it.

**Discrepancy resolved with the stricter limit:** the security page states 50 MB / 1,000 files, while the current submission page states 5 MB / 100 files. This release targets **5 MB and 100 files**.

## Compatibility issues found and fixed

1. The delivered skill called a CLI in `packages/resume-engine/dist`, which is not delivered. Fixed by generating `lib/engine.mjs`, a dependency-free text bundle of the existing engine, and running commands directly in `scripts/lib.mjs`.
2. Scripts read `ZKR_RESUME_CLI` / `ZKR_RESUME_FONTS` and resolved the creator's repository and `public/fonts`. Removed: no environment variables or repository paths remain.
3. The skill spawned a child process and depended on a build step. Removed: plain Node ESM, no child processes, no install or build needed for core commands.
4. Binary Noto fonts were assumed to reach buyers. Removed: PDF now requires a font directory supplied by the user and fails clearly when absent; DOCX needs no fonts.
5. SKILL.md told buyers to use the creator's repository and linked to websites. Rewritten as buyer-facing instructions with no external links.
6. No explicit safety rules existed. Added: ask before overwriting, preserve the original, never invent facts, mark suggestions clearly, no network or execution of resume content.
7. Core and renderers were bundled together. Split into `lib/engine.mjs`, `lib/render-pdf.mjs` and `lib/render-docx.mjs` so DOCX can work with only `docx`, and core always works alone.

## Buyer-facing structure

```
zkr-resume/
  SKILL.md
  package.json
  scripts/{lib,zkr-resume,generate}.mjs
  lib/{engine,render-pdf,render-docx}.mjs
  references/{json-resume,ats-guidance,formatting}.md
  examples/{sample,arabic,cjk}-resume.json
```

All files are text (`.md`, `.mjs`, `.json`). No fonts, images, binaries, node_modules, caches or git data are included.

## Node / PDF / DOCX compatibility

- Core commands run from an isolated copy containing only buyer-delivered files, with Node 18+ and no dependencies: validate, normalize, score, text and templates.
- PDF and DOCX use dynamically loaded optional renderers. If `pdf-lib`, `docx` or `@pdf-lib/fontkit` are unavailable, the script exits with code 3 and an actionable message; it never writes a partial file.
- PDF needs a user-supplied font directory with the required Noto `.ttf` files. System fonts are not guessed, because the wrong face can drop glyphs silently.
- In a development environment with the optional packages and fonts present, PDF (including Arabic) and DOCX generation were verified against the delivered skill scripts. CJK PDF support was verified in earlier phases with the same renderer; the isolated buyer copy verifies Unicode handling for text/analysis and the honest fallback when fonts are absent.

## Security review of delivered scripts

- No network calls, no telemetry, no secret or environment-variable reads, no child processes, no dynamic evaluation of resume content, no destructive file operations; writes are guarded by `--force`.
- No hardcoded credentials or private keys. The only URL in delivered data is the `$schema` identifier inside example/reference JSON, used as example data, not a link for buyers.

## Dependency findings (existing npm audit)

19 findings: 10 moderate, 5 high, 4 critical. No blind upgrades or breaking changes were made.

- Standalone engine runtime dependencies (`pdf-lib`, `docx`, `@pdf-lib/fontkit`): **no findings**. They are optional for the delivered skill and are declared, not bundled.
- Next.js app: `next` (critical, direct, fix available), `zod` (high, direct, fix requires major 4.x), plus transitive `postcss`, `sharp`, `source-map-js` (high) and `postcss-selector-parser` (moderate). Not changed in this phase.
- Development-only: `vitest` (critical, direct, fix requires major 5.x), transitive `vite`, `esbuild`, `tinypool`, `@vitest/mocker`, `vite-node`, `cross-spawn`, `@typescript-eslint/*`, `minimatch`, `postcss-selector-parser`. These are not delivered to buyers. Major upgrades were not attempted because they risk breaking the verified app and test harness.

## Remaining blockers before submission

- Agensi Creator Mode, payout setup, pricing and the actual submission are intentionally untouched and require the creator's review and approval.
- The automated scan and human review results are unknown until a real submission; this is a local release candidate only.
- Buyers without the optional Node packages cannot produce PDF/DOCX; the listing states this plainly.

## Phase 6 final review

**Verdict:** ready for owner review as a local release candidate. No submission, publication, pricing, payout or Creator Mode changes were made.

**Buyer-facing fixes:** SKILL.md now lists the exact Noto font files required for PDF, states that DOCX needs no fonts, and clarifies that Arabic and Chinese work fully outside PDF. The listing draft now separates offline workflows from optional-output requirements, states overwrite behaviour explicitly, and includes a price range as a proposal only.

**Dependency review refinement:** installed Next.js `15.5.29` is already above the upper bound (`<=15.5.28`) of every direct Next.js advisory in the existing audit, so no Next upgrade was applied. The remaining aggregated `next` critical entry is driven by its transitive `postcss` finding; that affects build-time CSS processing, has no user-controlled CSS path in this static demo, and a clean fix would require a Next major upgrade or a dependency override — both deferred. `zod` (high, direct, client contact form) and `vitest` (critical, dev-only) require major upgrades; deferred for compatibility reasons. No dependency or lockfile changes were made in Phase 6.

## Final listing and pricing review

- **Final listing title:** Offline Resume Builder & ATS Checker. Chosen for plain words and search terms covering both resume preparation and ATS analysis.
- **Copy changes:** added a buyer quick start, stated JSON Resume support and fact-preserving improvements explicitly, listed the six templates, and moved prerequisites and limitations before any purchase decision. No claims of guaranteed ATS results, interviews, employment, universal agent compatibility, or Agensi approval.
- **Pricing recommendation:** $7 one-time (range $5–$9). The skill provides repeat use for validation, job-match analysis and clean exports, with zero ongoing cost; optional PDF/DOCX prerequisites keep expectations realistic, so a mid-range entry price is appropriate. Price was not configured, and nothing was published or submitted.
- **Buyer limitations remain:** Node.js 18+ is required; PDF needs optional packages plus user-provided Noto fonts; DOCX needs an optional package but no fonts; no fonts are bundled; ATS scoring is heuristic.
- **Release ZIP unchanged:** this review changed only listing/report text, not any buyer-delivered Skill file. The 14-file, 37,478-byte ZIP from Phase 6 remains the release candidate.
