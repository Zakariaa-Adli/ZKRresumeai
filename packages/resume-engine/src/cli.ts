#!/usr/bin/env node
/**
 * zkr-resume — command line interface for @zkr/resume-engine.
 *
 * Reads JSON Resume or the demo editor's record format, validates it, and
 * produces deterministic JSON/text/PDF/DOCX output entirely offline.
 */

import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { buildResumeDocxBuffer } from "./export/docx";
import { buildResumePdf } from "./export/pdf";
import {
  appResumeToJsonResume,
  JSON_RESUME_SCHEMA_URL,
  normalizeJsonResume,
  type JsonResume,
} from "./json-resume";
import { containsCjk, normalizeResume, sanitizeText, type ResumeDocument } from "./model";
import { loadNodeFontBytes, resolveFontDirectory } from "./node/fonts";
import { documentToPlainText } from "./plain-text";
import type { ResumeSectionData, ResumeWithSections } from "./records";
import { atsOptimize, scoreResume } from "./scoring";
import { DEFAULT_TEMPLATE_ID, getTemplateTheme, isTemplateId, TEMPLATE_IDS } from "./templates";

type EditableRecord = Pick<ResumeWithSections, "title" | "templateId" | "data" | "sections">;

type ResumeInput =
  | { kind: "json-resume"; json: JsonResume }
  | { kind: "record"; record: EditableRecord };

export interface ValidationReport {
  valid: boolean;
  kind: ResumeInput["kind"];
  name: string;
  errors: string[];
  warnings: string[];
}

class CliError extends Error {
  constructor(message: string, readonly code: number = 1) {
    super(message);
  }
}

interface ParsedArgs {
  command?: string;
  positional: string[];
  flags: Record<string, string | boolean>;
}

const HELP = `zkr-resume — portable resume engine CLI

Usage:
  zkr-resume <command> [input] [options]

Commands:
  validate <input>          Validate JSON Resume or an editor record
  normalize <input>         Print a canonical JSON Resume (or --format document)
  score <input>             ATS / quality report (--job <file> for keyword match)
  text <input>              Print plain resume text
  pdf <input>               Write a themed PDF
  docx <input>              Write a themed DOCX
  templates                 List template ids

Options:
  --out <file>              Output path (default: <input>.pdf/.docx/... in cwd)
  --template <id>           modern, corporate, elegant, creative, executive, minimal
  --fonts <dir>             Directory containing the bundled Noto .ttf files
  --job <file>              Job description for keyword matching
  --format <json-resume|document>  Output of "normalize" (default: json-resume)
  --json                    Machine-readable output for validate/score
  --force                   Overwrite an existing output file
  -h, --help                This help
  -v, --version             Package version

Input may be a file path or "-" for stdin.
Exit codes: 0 success, 1 invalid input/runtime error, 2 usage error.

Examples:
  zkr-resume validate resume.json --json
  zkr-resume normalize resume.json --out normalized.json
  zkr-resume score resume.json --job job.txt --json
  zkr-resume pdf resume.json --out cv.pdf --template elegant --fonts ./public/fonts
  zkr-resume docx resume.json --out cv.docx
`;

function parseArgs(argv: string[]): ParsedArgs {
  const parsed: ParsedArgs = { positional: [], flags: {} };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (["--json", "--force", "-h", "--help", "-v", "--version"].includes(arg)) {
      parsed.flags[arg.replace(/^-+/, "")] = true;
    } else if (arg.startsWith("--")) {
      const [key, inline] = arg.slice(2).split("=", 2);
      const value = inline ?? argv[++index];
      if (value === undefined) throw new CliError(`Missing value for --${key}`, 2);
      parsed.flags[key] = value;
    } else if (!parsed.command) {
      parsed.command = arg;
    } else {
      parsed.positional.push(arg);
    }
  }
  return parsed;
}

function stringFlag(flags: ParsedArgs["flags"], name: string): string | undefined {
  const value = flags[name];
  return typeof value === "string" ? value : undefined;
}

function isTrue(flags: ParsedArgs["flags"], name: string): boolean {
  return flags[name] === true;
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function readText(file: string): Promise<string> {
  try {
    return file === "-" ? await readStdin() : await readFile(file, "utf8");
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new CliError(`Cannot read ${file}: ${detail}`);
  }
}

function parseResume(text: string, source: string): ResumeInput {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    throw new CliError(`Invalid JSON in ${source}: ${detail}`);
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new CliError(`${source} must contain a JSON object`);
  }
  const object = value as Record<string, unknown>;
  const hasSections = Array.isArray(object.sections) || (object.data && typeof object.data === "object");
  const hasJsonResume =
    (object.basics && typeof object.basics === "object") ||
    Array.isArray(object.work) ||
    Array.isArray(object.education) ||
    Array.isArray(object.skills) ||
    typeof object.$schema === "string";

  if (hasSections) return { kind: "record", record: object as unknown as EditableRecord };
  if (hasJsonResume) return { kind: "json-resume", json: object as unknown as JsonResume };
  throw new CliError(`${source} is neither JSON Resume nor an editor record`);
}

const JSON_ARRAY_FIELDS = [
  "work", "volunteer", "education", "awards", "certificates", "publications",
  "skills", "languages", "interests", "references", "projects",
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/** Structural validation only: no network schema fetch, deterministic and offline. */
export function validateInput(input: ResumeInput): ValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (input.kind === "json-resume") {
    const json = input.json;
    const basics = json.basics;
    if (!basics || typeof basics !== "object" || Array.isArray(basics)) {
      errors.push("basics must be an object");
    } else {
      if (typeof basics.name !== "string" || !basics.name.trim()) errors.push("basics.name is required");
      for (const field of ["label", "email", "phone", "url", "summary", "image"] as const) {
        if (basics[field] !== undefined && typeof basics[field] !== "string") {
          errors.push(`basics.${field} must be a string`);
        }
      }
      if (basics.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(basics.email)) {
        warnings.push("basics.email does not look like an email address");
      }
      if (basics.profiles !== undefined && !Array.isArray(basics.profiles)) {
        errors.push("basics.profiles must be an array");
      }
    }
    for (const field of JSON_ARRAY_FIELDS) {
      const value = (json as unknown as Record<string, unknown>)[field];
      if (value === undefined) continue;
      if (!Array.isArray(value)) {
        errors.push(`${field} must be an array`);
      } else {
        value.forEach((item, index) => {
          if (!isRecord(item)) errors.push(`${field}[${index}] must be an object`);
        });
      }
    }
    if (json.$schema !== undefined && (typeof json.$schema !== "string" || !json.$schema.includes("jsonresume"))) {
      warnings.push("$schema should point to the JSON Resume schema");
    }
    const contentFields = JSON_ARRAY_FIELDS.filter((field) => (json as unknown as Record<string, unknown>)[field]);
    if (contentFields.length === 0) warnings.push("Resume has no work, education, skills or projects");
    return {
      valid: errors.length === 0,
      kind: "json-resume",
      name: basics?.name?.trim() || "(unnamed)",
      errors,
      warnings,
    };
  }

  const record = input.record;
  if (!isRecord(record.data)) errors.push("data must be an object");
  if (!Array.isArray(record.sections)) {
    errors.push("sections must be an array");
  } else {
    record.sections.forEach((section: unknown, index: number) => {
      if (!isRecord(section)) {
        errors.push(`sections[${index}] must be an object`);
        return;
      }
      if (typeof section.id !== "string") errors.push(`sections[${index}].id must be a string`);
      if (typeof section.type !== "string") errors.push(`sections[${index}].type must be a string`);
      if (!isRecord(section.content)) errors.push(`sections[${index}].content must be an object`);
      if (typeof section.order !== "number") errors.push(`sections[${index}].order must be a number`);
    });
  }
  if (typeof record.title !== "string" && record.title !== undefined) errors.push("title must be a string");
  const name = String(record.data?.fullName ?? "").trim() || String(record.title ?? "").trim() || "(unnamed)";
  if (name === "(unnamed)") warnings.push("No full name in data.fullName or title");
  return { valid: errors.length === 0, kind: "record", name, errors, warnings };
}

function documentFromInput(input: ResumeInput, template?: string): ResumeDocument {
  const report = validateInput(input);
  if (!report.valid) {
    throw new CliError(`Invalid resume:\n${report.errors.map((error) => `  - ${error}`).join("\n")}`);
  }

  const document =
    input.kind === "json-resume"
      ? normalizeJsonResume(input.json)
      : normalizeResume({
          title: String(input.record.title ?? ""),
          templateId: typeof input.record.templateId === "string" ? input.record.templateId : null,
          data: input.record.data,
          sections: input.record.sections as ResumeSectionData[],
        });

  if (template !== undefined) {
    if (!isTemplateId(template)) {
      throw new CliError(`Unknown template "${template}". Use one of: ${TEMPLATE_IDS.join(", ")}`, 2);
    }
    document.templateId = template;
  } else if (!isTemplateId(document.templateId)) {
    document.templateId = DEFAULT_TEMPLATE_ID;
  }
  return document;
}

function canonicalJsonResume(input: ResumeInput, template?: string): JsonResume {
  if (input.kind === "record") {
    return appResumeToJsonResume({
      ...input.record,
      ...(template !== undefined ? { templateId: template } : {}),
    });
  }
  // JSON Resume is already the interchange format: normalise its text and
  // metadata without collapsing fields the engine does not model (for example
  // skill keywords or volunteer history) into the editable record shape.
  const cleanStrings = (value: unknown): unknown => {
    if (typeof value === "string") return sanitizeText(value);
    if (Array.isArray(value)) return value.map(cleanStrings);
    if (value && typeof value === "object") {
      return Object.fromEntries(
        Object.entries(value).filter(([, item]) => item !== undefined).map(([key, item]) => [key, cleanStrings(item)])
      );
    }
    return value;
  };
  return {
    ...(cleanStrings(input.json) as JsonResume),
    $schema: JSON_RESUME_SCHEMA_URL,
  };
}

function outputPath(source: string, explicit: string | undefined, extension: string): string {
  if (explicit) return path.resolve(explicit);
  const base = source === "-" ? "resume" : path.basename(source, path.extname(source));
  return path.resolve(`${base}.${extension}`);
}

async function writeOutput(bytes: Uint8Array | string, file: string, force: boolean): Promise<void> {
  if (existsSync(file) && !force) {
    throw new CliError(`${file} already exists. Pass --force to overwrite.`);
  }
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, bytes);
  const size = typeof bytes === "string" ? Buffer.byteLength(bytes) : bytes.length;
  process.stdout.write(`Wrote ${file} (${size} bytes)\n`);
}

function reportWarnings(warnings: string[]): void {
  for (const warning of warnings) process.stderr.write(`warning: ${warning}\n`);
}

async function runCommand(parsed: ParsedArgs): Promise<void> {
  const command = parsed.command;
  if (isTrue(parsed.flags, "version") || isTrue(parsed.flags, "v")) {
    const manifest = JSON.parse(
      await readFile(path.join(__dirname, "..", "package.json"), "utf8")
    ) as { version: string };
    process.stdout.write(`${manifest.version}\n`);
    return;
  }
  if (!command || isTrue(parsed.flags, "help") || isTrue(parsed.flags, "h")) {
    process.stdout.write(HELP);
    return;
  }

  if (command === "templates") {
    for (const id of TEMPLATE_IDS) {
      const theme = getTemplateTheme(id);
      process.stdout.write(`${id.padEnd(10)} ${theme.layout.padEnd(9)} ${theme.accent}\n`);
    }
    return;
  }

  const known = ["validate", "normalize", "score", "text", "pdf", "docx"];
  if (!known.includes(command)) {
    throw new CliError(`Unknown command "${command}".\n${HELP}`, 2);
  }
  const source = parsed.positional[0];
  if (!source) throw new CliError(`Command "${command}" needs an input file (or "-").`, 2);
  if (parsed.positional.length > 1) throw new CliError(`Unexpected argument "${parsed.positional[1]}"`, 2);

  const input = parseResume(await readText(source), source);
  const template = stringFlag(parsed.flags, "template");
  const force = isTrue(parsed.flags, "force");

  switch (command) {
    case "validate": {
      const report = validateInput(input);
      if (isTrue(parsed.flags, "json")) {
        process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
      } else {
        process.stdout.write(
          `${report.kind}: ${report.name}: ${report.valid ? "VALID" : "INVALID"}\n` +
            report.errors.map((error) => `  error: ${error}\n`).join("") +
            report.warnings.map((warning) => `  warning: ${warning}\n`).join("")
        );
      }
      if (!report.valid) process.exitCode = 1;
      return;
    }
    case "normalize": {
      const format = stringFlag(parsed.flags, "format") ?? "json-resume";
      if (!["json-resume", "document"].includes(format)) {
        throw new CliError(`Unknown --format "${format}" (use json-resume or document)`, 2);
      }
      const result = format === "document" ? documentFromInput(input, template) : canonicalJsonResume(input, template);
      const text = `${JSON.stringify(result, null, 2)}\n`;
      const out = stringFlag(parsed.flags, "out");
      if (out) await writeOutput(text, path.resolve(out), force);
      else process.stdout.write(text);
      return;
    }
    case "score": {
      const document = documentFromInput(input, template);
      const resumeText = documentToPlainText(document);
      const jobFile = stringFlag(parsed.flags, "job");
      const jobDescription = jobFile ? await readText(jobFile) : undefined;
      const result = {
        name: document.name,
        templateId: document.templateId,
        report: scoreResume({ resumeText, jobDescription }),
        ats: jobDescription ? atsOptimize({ resumeText, jobDescription }) : null,
      };
      if (isTrue(parsed.flags, "json")) {
        process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
      } else {
        const { score, feedback, suggestions } = result.report;
        process.stdout.write(
          `Overall score: ${score}/100\n` +
            `  Structure ${feedback.structure}  Keywords ${feedback.keywords}  Impact ${feedback.impact}  Formatting ${feedback.formatting}\n` +
            (result.ats ? `ATS keyword match: ${result.ats.score}% (${result.ats.matchedKeywords.length} matched, ${result.ats.missingKeywords.length} missing)\n` : "") +
            (suggestions.length > 0 ? `Suggestions:\n${suggestions.map((item) => `  - ${item}\n`).join("")}` : "")
        );
      }
      return;
    }
    case "text": {
      process.stdout.write(`${documentToPlainText(documentFromInput(input, template))}\n`);
      return;
    }
    case "pdf":
    case "docx": {
      const document = documentFromInput(input, template);
      const needsCjk = containsCjk(JSON.stringify(document));
      const resolved = resolveFontDirectory(stringFlag(parsed.flags, "fonts"));
      if (!resolved.dir) {
        throw new CliError(
          `No font directory found. Pass --fonts <dir> or set ZKR_FONT_DIR.\nTried: ${resolved.candidates.join(", ")}`
        );
      }
      const fonts = await loadNodeFontBytes(resolved.dir, { cjk: needsCjk });
      let bytes: Uint8Array;
      if (command === "pdf") {
        const result = await buildResumePdf(document, fonts);
        bytes = result.bytes;
        reportWarnings(result.warnings);
      } else {
        bytes = await buildResumeDocxBuffer(document);
      }
      await writeOutput(bytes, outputPath(source, stringFlag(parsed.flags, "out"), command), force);
      return;
    }
  }
}

async function main(): Promise<void> {
  try {
    await runCommand(parseArgs(process.argv.slice(2)));
  } catch (error) {
    if (error instanceof CliError) {
      process.stderr.write(`error: ${error.message}\n`);
      process.exitCode = error.code;
    } else {
      process.stderr.write(`error: ${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
      process.exitCode = 1;
    }
  }
}

void main();
