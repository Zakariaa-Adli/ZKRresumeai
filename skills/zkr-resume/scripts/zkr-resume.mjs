#!/usr/bin/env node
/** Pass-through wrapper: locates the built engine CLI and injects font defaults. */
import { run } from "./lib.mjs";

const args = process.argv.slice(2);
if (args.length === 0) {
  process.stderr.write("Usage: zkr-resume.mjs <command> [input] [options]\n");
  process.exitCode = 2;
} else {
  run(args, { injectFonts: args[0] === "pdf" });
}
