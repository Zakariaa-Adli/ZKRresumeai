# Agensi listing draft — ZKR Resume

**Listing name:** Resume Validator & ATS Report

**Summary:** Validates and normalizes resumes in JSON Resume format, produces an honest ATS keyword report, and exports clean JSON or plain text. Optional PDF and DOCX output when the agent already has the needed packages and fonts.

**What it does**
1. Checks a resume for structural errors and produces a machine-readable validation report.
2. Normalizes JSON Resume or editor record JSON into a canonical, portable format.
3. Scores structure, impact and keyword match against a job description, with factual suggestions only.
4. Writes clean plain text or JSON Resume files without overwriting existing files unless confirmed.
5. Optionally produces themed PDF or DOCX documents when the agent has the optional packages and the user supplies fonts.

**Who it's for:** Job seekers, career coaches and recruiters who need a resume checked, analysed and reformatted locally without accounts or API keys.

**Use cases**
- Validate a resume before sending it to an employer.
- Compare a resume with a job description and find missing keywords.
- Convert a resume into clean JSON Resume data for other tools.
- Produce a PDF or DOCX when the local environment supports it.
- Work with English, Arabic or Chinese resume text.

**Requires:** Node.js 18 or newer. PDF output additionally needs the optional Node packages pdf-lib and @pdf-lib/fontkit plus a user-provided font directory. DOCX output needs the optional Node package docx. No account, API key, server or network access is required.

**Known limitations:** The ATS score is a transparent heuristic, not a guarantee. No fonts are bundled. Arabic PDF uses local shaping; DOCX preserves Unicode. CJK PDFs are large because the full font is embedded. Missing optional packages or fonts produce a clear error instead of a damaged document.
