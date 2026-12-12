# Changelog

Milestones recorded from the Git history of this repository. No release dates
are invented, and no public GitHub release has been created by this work.

## Current package version: 2.0.0

- Stabilised the resume editor (React error #185) and made PDF, DOCX and JSON
  exports produce usable resumes — `e36a010`.
- Merged the demo rewrite checkpoint — `5e3e45d`, `48a41b2`.
- Extracted a framework-independent resume engine with shared templates and
  text handling — `ad8a532`.
- Added a Node CLI with disk font loading, validation, normalisation, scoring
  and PDF/DOCX output — `4b17660`.
- Added the Agensi Skill with instructions, references and examples —
  `524dfbf`; switched the website's JSON download to JSON Resume — `2e8fd79`.
- Made the Skill self-contained and text-only using generated engine bundles —
  `af35d5e`.
- Completed the local release verification, buyer documentation and listing
  copy — `2c86d25`, `cfb1ff9`, `bc734f8`.

## Versioning note

The package version in `package.json` is `2.0.0`. A matching Git tag such as
`v2.0.0` would be a sensible first release tag once the owner confirms the
release is ready; no tag or GitHub release has been created here.
