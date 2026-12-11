/**
 * Public API of the portable resume engine.
 *
 * Everything reachable from this barrel is framework-independent: no Next.js,
 * React, Zustand, DOM or browser storage. The Next.js app imports these modules
 * directly (or through the compatibility shims in `src/lib`), and a future
 * standalone Agent Skill can copy `src/engine` as-is.
 *
 * Data flow:
 *
 *   editable record ──normalizeResume──▶ ResumeDocument ──▶ PDF / DOCX / text
 *           │                                   ▲
 *           └──appResumeToJsonResume──▶ JSON Resume ──normalizeJsonResume──┘
 */

export * from "./records";
export * from "./model";
export * from "./templates";
export * from "./plain-text";
export * from "./json-resume";
export * from "./scoring";

export * from "./text/arabic";
export * from "./text/bidi";

export * from "./export/fonts";
export * from "./export/pdf";
export * from "./export/docx";
