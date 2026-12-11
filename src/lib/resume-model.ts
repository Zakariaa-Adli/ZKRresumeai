/**
 * Compatibility shim.
 *
 * The resume engine now lives in `src/engine` so it can be reused outside the
 * Next.js app. Existing app and test imports keep working through this file.
 */
export * from "@/engine/model";
