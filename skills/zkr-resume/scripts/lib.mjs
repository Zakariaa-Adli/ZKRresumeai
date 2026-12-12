import { existsSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import * as engine from "../lib/engine.mjs";

/**
 * Self-contained CLI for the delivered skill.
 *
 * No network access, no environment variables, no child processes, no repository
 * paths and no binary assets. Core commands work with this file set alone;
 * PDF/DOCX are optional and require packages the agent already has plus a
 * font directory supplied by the user.
 */

export class SkillError extends Error {
  constructor(message, code = 1) {
    super(message);
    this.code = code;
  }
}

export const HELP = `zkr-resume skill — validate, analyse and export resumes offline

Usage:
  node scripts/zkr-resume.mjs <command> [input] [options]

Commands:
  validate <input>   Check JSON Resume or editor record structure
  normalize <input>  Print canonical JSON Resume (or --format document)
  score <input>      ATS/quality report (--job <file> for keyword matching)
  text <input>       Print plain resume text
  templates          List template ids and layouts
  pdf <input>        Write a PDF (needs optional packages + --fonts DIR)
  docx <input>       Write a DOCX (needs the optional docx package)

Options:
  --out <file>       Output path (default for pdf/docx: <input>.pdf/.docx)
  --template <id>    modern, corporate, elegant, creative, executive, minimal
  --job <file>       Job description text for keyword matching
  --format <json-resume|document>  Output of "normalize"
  --json             Machine-readable output for validate/score
  --force            Overwrite an existing output file
  --fonts <dir>      User-provided directory with the required Noto .ttf files
  -h, --help         This help

Input is a JSON Resume file, an editor record JSON, or "-" for stdin.
Core commands need only Node.js 18+ and the text files in this skill.
No files are overwritten unless --force is given.
`;

const FONT_NAMES = {
  sans: "NotoSans-Regular.ttf",
  sansBold: "NotoSans-Bold.ttf",
  serif: "NotoSerif-Regular.ttf",
  serifBold: "NotoSerif-Bold.ttf",
  arabic: "NotoSansArabic-Regular.ttf",
  arabicBold: "NotoSansArabic-Bold.ttf",
  hebrew: "NotoSansHebrew-Regular.ttf",
  cjk: "NotoSansSC.ttf",
};

export function parseArgs(argv) {
  const parsed = { command: undefined, positional: [], flags: {} };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (["--json", "--force", "-h", "--help"].includes(arg)) {
      parsed.flags[arg.replace(/^-+/, "")] = true;
    } else if (arg.startsWith("--")) {
      const [key, inline] = arg.slice(2).split("=", 2);
      const value = inline ?? argv[++index];
      if (value === undefined) throw new SkillError(`Missing value for --${key}`, 2);
      parsed.flags[key] = value;
    } else if (!parsed.command) {
      parsed.command = arg;
    } else {
      parsed.positional.push(arg);
    }
  }
  return parsed;
}

function stringFlag(flags, name) {
  return typeof flags[name] === "string" ? flags[name] : undefined;
}

function isTrue(flags, name) {
  return flags[name] === true;
}

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks).toString("utf8");
}

async function readText(file) {
  try {
    return file === "-" ? await readStdin() : await readFile(file, "utf8");
  } catch (error) {
    throw new SkillError(`Cannot read ${file}: ${error instanceof Error ? error.message : String(error)}`);
  }
}

function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parseResume(text, source) {
  let value;
  try {
    value = JSON.parse(text);
  } catch (error) {
    throw new SkillError(`Invalid JSON in ${source}: ${error instanceof Error ? error.message : String(error)}`);
  }
  if (!isRecord(value)) throw new SkillError(`${source} must contain a JSON object`);
  const hasSections = Array.isArray(value.sections) || (value.data && typeof value.data === "object");
  const hasJsonResume =
    (value.basics && typeof value.basics === "object") ||
    Array.isArray(value.work) ||
    Array.isArray(value.education) ||
    Array.isArray(value.skills) ||
    typeof value.$schema === "string";
  if (hasSections) return { kind: "record", record: value };
  if (hasJsonResume) return { kind: "json-resume", json: value };
  throw new SkillError(`${source} is neither JSON Resume nor an editor record`);
}

const ARRAY_FIELDS = [
  "work", "volunteer", "education", "awards", "certificates", "publications",
  "skills", "languages", "interests", "references", "projects",
];

export function validateInput(input) {
  const errors = [];
  const warnings = [];
  if (input.kind === "json-resume") {
    const basics = input.json.basics;
    if (!isRecord(basics)) {
      errors.push("basics must be an object");
    } else {
      if (typeof basics.name !== "string" || !basics.name.trim()) errors.push("basics.name is required");
      for (const field of ["label", "email", "phone", "url", "summary", "image"]) {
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
    for (const field of ARRAY_FIELDS) {
      const value = input.json[field];
      if (value === undefined) continue;
      if (!Array.isArray(value)) {
        errors.push(`${field} must be an array`);
      } else {
        value.forEach((item, index) => {
          if (!isRecord(item)) errors.push(`${field}[${index}] must be an object`);
        });
      }
    }
    if (input.json.$schema !== undefined && (typeof input.json.$schema !== "string" || !input.json.$schema.includes("jsonresume"))) {
      warnings.push("$schema should point to the JSON Resume schema");
    }
    if (!ARRAY_FIELDS.some((field) => input.json[field])) {
      warnings.push("Resume has no work, education, skills or projects");
    }
    return { valid: errors.length === 0, kind: "json-resume", name: basics?.name?.trim() || "(unnamed)", errors, warnings };
  }

  const record = input.record;
  if (!isRecord(record.data)) errors.push("data must be an object");
  if (!Array.isArray(record.sections)) {
    errors.push("sections must be an array");
  } else {
    record.sections.forEach((section, index) => {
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

function documentFromInput(input, template) {
  const report = validateInput(input);
  if (!report.valid) {
    throw new SkillError(`Invalid resume:\n${report.errors.map((error) => `  - ${error}`).join("\n")}`);
  }
  const document =
    input.kind === "json-resume"
      ? engine.normalizeJsonResume(input.json)
      : engine.normalizeResume({
          title: String(input.record.title ?? ""),
          templateId: typeof input.record.templateId === "string" ? input.record.templateId : null,
          data: input.record.data,
          sections: input.record.sections,
        });
  if (template !== undefined) {
    if (!engine.isTemplateId(template)) {
      throw new SkillError(`Unknown template "${template}". Use: ${engine.TEMPLATE_IDS.join(", ")}`, 2);
    }
    document.templateId = template;
  } else if (!engine.isTemplateId(document.templateId)) {
    document.templateId = engine.DEFAULT_TEMPLATE_ID;
  }
  return document;
}

function cleanStrings(value) {
  if (typeof value === "string") return engine.sanitizeText(value);
  if (Array.isArray(value)) return value.map(cleanStrings);
  if (isRecord(value)) {
    return Object.fromEntries(
      Object.entries(value).filter(([, item]) => item !== undefined).map(([key, item]) => [key, cleanStrings(item)])
    );
  }
  return value;
}

function canonicalJsonResume(input) {
  if (input.kind === "record") return engine.appResumeToJsonResume(input.record);
  return { ...cleanStrings(input.json), $schema: engine.JSON_RESUME_SCHEMA_URL };
}

async function writeOutput(bytes, file, force) {
  const target = path.resolve(file);
  if (existsSync(target) && !force) {
    throw new SkillError(`${target} already exists. Pass --force to overwrite after confirming with the user.`);
  }
  await mkdir(path.dirname(target), { recursive: true });
  await writeFile(target, bytes);
  const size = typeof bytes === "string" ? Buffer.byteLength(bytes) : bytes.length;
  process.stdout.write(`Wrote ${target} (${size} bytes)\n`);
}

function outputPath(source, explicit, extension) {
  if (explicit) return path.resolve(explicit);
  const base = source === "-" ? "resume" : path.basename(source, path.extname(source));
  return path.resolve(`${base}.${extension}`);
}

async function loadOptional(entry, kind) {
  try {
    return await import(`../lib/${entry}.mjs`);
  } catch {
    throw new SkillError(
      `${kind} export is not available in this delivered skill. It needs optional Node packages ` +
        `(${kind === "PDF" ? "pdf-lib, @pdf-lib/fontkit" : "docx"}) already present in the agent's environment. ` +
        "Core validation, analysis, JSON Resume and text output work without them.",
      3
    );
  }
}

async function loadFonts(dir, cjk) {
  if (!dir) {
    throw new SkillError(
      "PDF export needs --fonts DIR: a directory you provide containing the Noto .ttf files. " +
        "No binary fonts are bundled with this skill.",
      3
    );
  }
  const fonts = {};
  for (const [key, filename] of Object.entries(FONT_NAMES)) {
    if (key === "cjk" && !cjk) continue;
    try {
      const buffer = await readFile(path.join(dir, filename));
      fonts[key] = new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
    } catch {
      throw new SkillError(
        `Font ${filename} was not found in ${dir}. Provide a directory with the required Noto fonts; ` +
          "no fonts are bundled and system fonts are not auto-detected.",
        3
      );
    }
  }
  return fonts;
}

export async function runCommand(argv) {
  const parsed = parseArgs(argv);
  const command = parsed.command;

  if (isTrue(parsed.flags, "help") || isTrue(parsed.flags, "h") || !command) {
    process.stdout.write(HELP);
    return;
  }
  if (command === "templates") {
    for (const id of engine.TEMPLATE_IDS) {
      const theme = engine.getTemplateTheme(id);
      process.stdout.write(`${id.padEnd(10)} ${theme.layout.padEnd(9)} ${theme.accent}\n`);
    }
    return;
  }

  const known = ["validate", "normalize", "score", "text", "pdf", "docx"];
  if (!known.includes(command)) throw new SkillError(`Unknown command "${command}".\n${HELP}`, 2);
  const source = parsed.positional[0];
  if (!source) throw new SkillError(`Command "${command}" needs an input file (or "-").`, 2);
  if (parsed.positional.length > 1) throw new SkillError(`Unexpected argument "${parsed.positional[1]}"`, 2);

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
        throw new SkillError(`Unknown --format "${format}" (use json-resume or document)`, 2);
      }
      const result = format === "document" ? documentFromInput(input, template) : canonicalJsonResume(input);
      const text = `${JSON.stringify(result, null, 2)}\n`;
      const out = stringFlag(parsed.flags, "out");
      if (out) await writeOutput(text, out, force);
      else process.stdout.write(text);
      return;
    }
    case "score": {
      const document = documentFromInput(input, template);
      const resumeText = engine.documentToPlainText(document);
      const jobFile = stringFlag(parsed.flags, "job");
      const jobDescription = jobFile ? await readText(jobFile) : undefined;
      const result = {
        name: document.name,
        templateId: document.templateId,
        report: engine.scoreResume({ resumeText, jobDescription }),
        ats: jobDescription ? engine.atsOptimize({ resumeText, jobDescription }) : null,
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
      process.stdout.write(`${engine.documentToPlainText(documentFromInput(input, template))}\n`);
      return;
    }
    case "pdf": {
      const document = documentFromInput(input, template);
      const renderer = await loadOptional("render-pdf", "PDF");
      const fonts = await loadFonts(stringFlag(parsed.flags, "fonts"), engine.containsCjk(JSON.stringify(document)));
      const result = await renderer.buildResumePdf(document, fonts);
      for (const warning of result.warnings) process.stderr.write(`warning: ${warning}\n`);
      await writeOutput(result.bytes, outputPath(source, stringFlag(parsed.flags, "out"), "pdf"), force);
      return;
    }
    case "docx": {
      const document = documentFromInput(input, template);
      const renderer = await loadOptional("render-docx", "DOCX");
      const buffer = await renderer.buildResumeDocxBuffer(document);
      await writeOutput(
        new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength),
        outputPath(source, stringFlag(parsed.flags, "out"), "docx"),
        force
      );
      return;
    }
  }
}

/** Entry point used by both scripts. */
export async function main(argv) {
  try {
    await runCommand(argv);
  } catch (error) {
    if (error instanceof SkillError) {
      process.stderr.write(`error: ${error.message}\n`);
      process.exitCode = error.code;
    } else {
      process.stderr.write(`error: ${error instanceof Error ? error.message : String(error)}\n`);
      process.exitCode = 1;
    }
  }
}
