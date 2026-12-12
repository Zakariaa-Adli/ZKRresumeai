/**
 * Dependency-free core surface of the engine.
 *
 * Used to generate the self-contained text bundle delivered in the Agensi
 * Skill (`skills/zkr-resume/lib/engine.mjs`). It intentionally excludes the
 * PDF/DOCX renderers and their third-party dependencies.
 */

export * from "./records";
export * from "./model";
export * from "./templates";
export * from "./json-resume";
export * from "./plain-text";
export * from "./scoring";
export * from "./text/arabic";
export * from "./text/bidi";
