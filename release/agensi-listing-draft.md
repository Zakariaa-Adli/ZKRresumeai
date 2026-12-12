# Agensi listing draft — ZKR Resume

**Listing name:** Offline Resume Builder & ATS Checker

**Summary:** An offline-first Resume/CV Skill that validates, structures, improves and analyses professional resumes, then exports them when your agent has the optional packages. Your facts stay local — no account, API key or upload.

**What it does**
1. Validates and normalizes resumes in JSON Resume format, or converts editor record JSON into portable data.
2. Scores structure, impact and keyword match against a job description, and turns gaps into factual wording suggestions.
3. Flattens resumes into clean text and exports valid JSON Resume, so other tools can consume the result.
4. Writes themed PDF or DOCX documents when the agent has the optional packages; six template themes are available.
5. Handles English, Arabic and Chinese resume text, with format-specific requirements stated up front.

**Quick start for buyers**
1. Give the Skill your resume facts or an existing JSON Resume file, and a target job description when you have one.
2. Supply the facts in the JSON Resume template, or ask the agent to draft one from them; the Skill validates the result and reports any errors.
3. Ask for an ATS report and fact-preserving wording improvements. Every suggestion is labelled — your verified facts are never changed without your approval.
4. Request text or JSON Resume output, or a PDF/DOCX file if the prerequisites below are met. Output paths are yours to choose; existing files are never overwritten unless you explicitly approve `--force`.

**What works offline:** validation, normalization, scoring, text and JSON Resume output need only Node.js 18+ and the Skill's text files. No network access, account, API key, server or installation is required for those workflows.

**Optional formats and prerequisites:** PDF needs `pdf-lib`, `@pdf-lib/fontkit` and a directory of Noto `.ttf` fonts you provide (including `NotoSansSC.ttf` for Chinese). DOCX needs only the `docx` package and no fonts. Agensi does not install packages or deliver fonts. If a dependency is missing, the Skill explains what is needed and writes no damaged file.

**Languages and templates:** Arabic and Chinese work fully in validation, analysis, text, JSON and DOCX. Arabic PDF uses local shaping; CJK PDF embeds the full Chinese font and is large. Six templates are available: modern, corporate, elegant, creative, executive and minimal.

**Known limitations:** Scoring is a transparent heuristic, not a prediction of any employer's ATS. No guarantee of ATS success, interviews or employment. No promise of compatibility with every agent. No fonts are bundled.

**Pricing recommendation (proposal only — not set, not published):** $7 one-time. Reasonable range: $5–$9. A resume check plus job-match analysis and clean exports is useful repeatedly, while the optional PDF/DOCX prerequisites justify a practical entry price rather than a premium one.
