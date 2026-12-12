#!/usr/bin/env node
/** Convenience wrapper for document generation. */
import { main } from "./lib.mjs";

const [input, ...rest] = process.argv.slice(2);
if (!input || input.startsWith("--")) {
  process.stderr.write("Usage: generate.mjs <input> [--format pdf|docx|json-resume|text] [options]\n");
  process.exitCode = 2;
} else {
  let format = "pdf";
  const index = rest.indexOf("--format");
  if (index >= 0) {
    format = rest[index + 1] ?? "pdf";
    rest.splice(index, 2);
  } else {
    const inline = rest.find((arg) => arg.startsWith("--format="));
    if (inline) {
      format = inline.slice("--format=".length);
      rest.splice(rest.indexOf(inline), 1);
    }
  }
  const commands = { pdf: "pdf", docx: "docx", "json-resume": "normalize", text: "text" };
  const command = commands[format];
  if (!command) {
    process.stderr.write(`Unknown format "${format}". Use pdf, docx, json-resume or text.\n`);
    process.exitCode = 2;
  } else {
    await main([command, input, ...rest]);
  }
}
