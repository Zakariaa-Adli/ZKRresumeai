import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Shared CLI/font discovery for the skill wrappers. */

export const skillRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const repoRoot = path.resolve(skillRoot, "..", "..");

export function locateCli() {
  if (process.env.ZKR_RESUME_CLI) {
    if (!existsSync(process.env.ZKR_RESUME_CLI)) {
      throw new Error(`ZKR_RESUME_CLI does not exist: ${process.env.ZKR_RESUME_CLI}`);
    }
    return process.env.ZKR_RESUME_CLI;
  }
  try {
    return createRequire(import.meta.url).resolve("@zkr/resume-engine/cli");
  } catch {
    // Fall through to the repository build.
  }
  const local = path.join(repoRoot, "packages", "resume-engine", "dist", "cli.js");
  if (existsSync(local)) return local;
  throw new Error(
    "Resume engine CLI not found. Run `npm run engine:build` in the repository, " +
      "install @zkr/resume-engine, or set ZKR_RESUME_CLI."
  );
}

export function defaultFonts() {
  if (process.env.ZKR_RESUME_FONTS) {
    return existsSync(process.env.ZKR_RESUME_FONTS) ? process.env.ZKR_RESUME_FONTS : undefined;
  }
  return [
    path.join(repoRoot, "public", "fonts"),
    path.join(skillRoot, "assets", "fonts"),
  ].find((candidate) => existsSync(candidate));
}

export function run(args, options = {}) {
  const full = [...args];
  if (options.injectFonts && !full.includes("--fonts")) {
    const fonts = defaultFonts();
    if (fonts) full.push("--fonts", fonts);
  }
  const result = spawnSync(process.execPath, [locateCli(), ...full], {
    cwd: repoRoot,
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}
