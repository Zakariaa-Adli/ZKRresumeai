# JSON Resume reference

The engine's interchange format is [JSON Resume 1.0](https://jsonresume.org/schema).
It is plain JSON, has no UI or browser dependency, and is the recommended input
for this skill.

## Shape

```json
{
  "$schema": "https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json",
  "basics": {
    "name": "Ada Lovelace",
    "label": "Analytical Engineer",
    "email": "ada@example.com",
    "phone": "+44 20 0000 0000",
    "url": "ada.example.com",
    "summary": "Wrote the first published algorithm.",
    "location": { "city": "London", "countryCode": "GB" },
    "profiles": [{ "network": "LinkedIn", "url": "linkedin.com/in/ada" }]
  },
  "work": [{
    "name": "Analytical Engine Project",
    "position": "Mathematician",
    "startDate": "1842-01",
    "endDate": "1843-12",
    "summary": "Documented the engine.",
    "highlights": ["Wrote the first published algorithm"]
  }],
  "education": [{ "institution": "Private tuition", "area": "Mathematics", "studyType": "PhD", "endDate": "1840" }],
  "skills": [{ "name": "Analysis", "keywords": ["Algorithms", "Mathematics"] }],
  "projects": [{ "name": "Engine notes", "description": "Detailed notes.", "keywords": ["Computing"] }],
  "certificates": [{ "name": "Professional Certificate", "issuer": "Example Institute" }],
  "awards": [{ "title": "Best Paper", "awarder": "Example Society" }],
  "languages": [{ "language": "English", "fluency": "Native" }],
  "interests": [{ "name": "History of computing" }],
  "references": [{ "name": "Colleague", "reference": "Excellent collaborator." }],
  "meta": { "version": "v1.0.0" }
}
```

Only `basics.name` is required by this skill's validator. Other top-level
fields are optional arrays; each item must be an object. Dates may be `YYYY`,
`YYYY-MM` or `YYYY-MM-DD`; they are displayed as `Jan 1944 — Dec 1986`.

## Engine extensions

Fields the schema does not have are preserved in documented `x_` keys:

| Extension | Meaning |
|---|---|
| `work[].x_period`, `education[].x_period`, `projects[].x_period` | Human-readable date range such as `Mar 2022 — Present` when exact dates are unknown. |
| `meta.x_title` | Document title, used for filenames and heading fallback. |
| `meta.x_sections` | Custom sections from the editor that have no JSON Resume equivalent. |

## Editor record format

The browser demo stores `{ title, templateId, data, sections }`, where each
section has `{ id, type, title, order, content }`. The CLI detects this shape
automatically. Use `normalize <record.json>` to convert it to JSON Resume, or
`normalize <resume.json> --format document` to see the renderer-agnostic
`ResumeDocument` (blocks of `text`, `list` and `entries`).

## Normalization rules

- Input text is sanitised: control characters and zero-width joiners are
  removed, CRLF becomes LF, tabs become spaces and repeated spaces collapse.
- `basics.label` becomes the resume headline; contact is assembled from email,
  phone, location, URL and profile URLs in that order.
- Bullet-prefixed lines in `summary`/`highlights` survive a JSON Resume →
  document → record round trip as bullet lines.
- `normalize` is deterministic: the same input bytes always produce the same
  output bytes. PDF exports use fixed creation dates for the same reason.
