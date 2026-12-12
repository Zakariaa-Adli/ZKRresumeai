import { readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Release tooling (not delivered to buyers). Generates plain-text JavaScript
 * bundles from the existing engine source so the Agensi Skill is self-contained
 * and needs no TypeScript compiler, node_modules or build step from buyers.
 */

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "packages", "resume-engine", "src");
const output = path.join(root, "skills", "zkr-resume", "lib");

async function bundle(entry, outfile, platform, external = []) {
  await build({
    entryPoints: [path.join(source, entry)],
    outfile: path.join(output, outfile),
    bundle: true,
    format: "esm",
    platform,
    target: platform === "node" ? "node18" : "es2020",
    external,
    legalComments: "none",
    logLevel: "warning",
  });
  // Remove build-machine source paths from the delivered text files.
  const text = await readFile(path.join(output, outfile), "utf8");
  await writeFile(
    path.join(output, outfile),
    text.replace(/^\/\/ packages\/resume-engine\/src\/.*$/gm, "// engine")
  );
}

await bundle("core.ts", "engine.mjs", "neutral");
await bundle("render-pdf.ts", "render-pdf.mjs", "node", ["pdf-lib", "docx", "@pdf-lib/fontkit"]);
await bundle("render-docx.ts", "render-docx.mjs", "node", ["pdf-lib", "docx", "@pdf-lib/fontkit"]);

console.log("Generated skills/zkr-resume/lib/engine.mjs, render-pdf.mjs and render-docx.mjs");
