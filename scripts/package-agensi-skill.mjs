import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import JSZip from "jszip";

/**
 * Release tooling (not delivered to buyers).
 * Builds a clean buyer-facing directory and the Agensi upload ZIP.
 */

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const skill = path.join(root, "skills", "zkr-resume");
const release = path.join(root, "release");
const dist = path.join(root, "dist");
const stage = path.join(dist, "agensi-release", "zkr-resume");
const ALLOWED = /\.(md|mjs|json)$/;

function listFiles(dir) {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    return statSync(full).isDirectory() ? listFiles(full) : [full];
  });
}

rmSync(path.join(dist, "agensi-release"), { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
cpSync(skill, stage, { recursive: true });

const files = listFiles(stage);
const relative = files.map((file) => path.relative(stage, file).replace(/\\/g, "/"));
const forbidden = relative.filter(
  (name) =>
    !ALLOWED.test(name) ||
    /(^|\/)(node_modules|\.git|dist|cache|__pycache__)(\/|$)/i.test(name) ||
    /(^|\/)SKILL\.md$/i.test(name) === false && name.toLowerCase().endsWith("skill.md")
);
if (forbidden.length > 0) throw new Error(`Non-deliverable files found: ${forbidden.join(", ")}`);
if (relative.filter((name) => name === "SKILL.md").length !== 1) {
  throw new Error("The release must contain exactly one root SKILL.md");
}
if (files.length > 100) throw new Error(`Too many files: ${files.length} (limit 100)`);

const zip = new JSZip();
for (const file of files) {
  zip.file(path.relative(stage, file).replace(/\\/g, "/"), readFileSync(file));
}
const buffer = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
if (buffer.length > 5 * 1024 * 1024) throw new Error(`ZIP too large: ${buffer.length} bytes (limit 5 MB)`);

mkdirSync(dist, { recursive: true });
writeFileSync(path.join(dist, "zkr-resume-agensi.zip"), buffer);

const stats =
  `\n---\n\nRelease candidate generated locally. ZIP: ${files.length} files, ${buffer.length} bytes ` +
  `(${(buffer.length / 1024).toFixed(1)} KiB). Not submitted to Agensi.\n`;
for (const [source, target] of [
  ["agensi-listing-draft.md", "agensi-listing-draft.md"],
  ["RELEASE-REPORT.md", "RELEASE-REPORT.md"],
]) {
  const sourcePath = path.join(release, source);
  if (!existsSync(sourcePath)) throw new Error(`Missing release document: ${sourcePath}`);
  writeFileSync(path.join(dist, target), readFileSync(sourcePath, "utf8").trimEnd() + stats);
}

console.log(`Packaged ${files.length} files into dist/zkr-resume-agensi.zip (${buffer.length} bytes)`);
