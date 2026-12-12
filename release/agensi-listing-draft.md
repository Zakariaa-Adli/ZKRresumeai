# Agensi listing draft — ZKR Resume

**Listing name:** Resume Validator & ATS Report

**Summary:** Validates, normalizes and analyses resumes in JSON Resume format, produces an honest ATS keyword report, and exports clean JSON or text. Optional PDF and DOCX output when the agent has the needed packages.

**What it does**
1. Checks resume structure and produces a validation report.
2. Normalizes JSON Resume or editor record JSON into portable data.
3. Scores structure, impact and keyword match against a job description, with suggestions based only on the user's facts.
4. Writes plain text or JSON Resume files; existing files are replaced only with an explicit `--force` after user confirmation.
5. Optionally produces themed PDF or DOCX documents when the local environment supports them.

**Who it's for:** Job seekers, career coaches and recruiters who want a resume checked, analysed and reformatted locally, without accounts or API keys.

**Supported workflows and formats:** validate, normalize, score against a job description, plain text, JSON Resume, and optional themed PDF or DOCX. English, Arabic and Chinese resume text is supported in validation, analysis, text and JSON; DOCX preserves Unicode for Word to shape.

**Works offline:** validation, normalization, scoring, text and JSON Resume need only Node.js 18+ and the delivered text files. No network access, account, API key, server or installation is required for these workflows.

**Requires for optional output:** PDF needs `pdf-lib`, `@pdf-lib/fontkit` and a user-provided directory of Noto `.ttf` fonts (including `NotoSansSC.ttf` for Chinese). DOCX needs only the `docx` package. Agensi does not install packages or deliver fonts; if they are missing, the skill reports the limitation instead of writing a damaged file.

**Known limitations:** The ATS score is a transparent heuristic, not a guarantee of any result. No fonts are bundled. Arabic PDF uses local shaping; CJK PDFs are large. No claim of guaranteed interviews, employment, ATS success or compatibility with every agent.

**Suggested price range (proposal only — not set, not published):** $5–$9 one-time.
