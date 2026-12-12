#!/usr/bin/env node
/**
 * Document generation wrapper.
 *
 * Usage:
 *   node scripts/generate.mjs <input> [--format pdf|docx|json-resume|text] [--out <file>] [--template <id>]
 */
import { run } from "./lib.mjs";

const [input, ...rest] = process.argv.slice(2);
if (!input || input.startsWith("--")) {
  process.stderr.write("Usage: generate.mjs <input> [--format pdf|docx|json-resume|text] [engine options]\n");
  process.exitCode = 2;
} else {
  let format = "pdf";
  const formatIndex = rest.indexOf("--format");
  if (formatIndex >= 0) {
    format = rest[formatIndex + 1] ?? "pdf";
    rest.splice(formatIndex, 2);
  } else {
    const inline = rest.find((arg) => arg.startsWith("--format="));
    if (inline) {
      format = inline.slice("--format=".length);
      rest.splice(rest.indexOf(inline), 1);
    }
  }

  const commands = {
    pdf: "pdf",
    docx: "docx",
    "json-resume": "normalize",
    text: "text",
  };
  const command = commands[format];
  if (!command) {
    process.stderr.write(`Unknown format "${format}". Use pdf, docx, json-resume or text.\n`);
    process.exitCode = 2;
  } else {
    run([command, input, ...rest], { injectFonts: command === "pdf" });
  }
}
