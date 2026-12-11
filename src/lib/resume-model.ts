/**
 * Compatibility shim.
 *
 * The resume engine lives in the standalone `@zkr/resume-engine` package under
 * `packages/resume-engine`, so it can be reused outside this Next.js app.
 * Existing app and test imports keep working through this file.
 */
export * from "@zkr/resume-engine/model";
