#!/usr/bin/env node
/** Entry point for all skill commands. */
import { main } from "./lib.mjs";

await main(process.argv.slice(2));
