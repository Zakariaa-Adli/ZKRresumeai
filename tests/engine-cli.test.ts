// @vitest-environment node
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * End-to-end tests for the standalone package. They compile the package with
 * its own tsconfig and invoke `dist/cli.js` in a fresh Node process, so nothing
 * here can accidentally use the Next.js app, Vitest aliases or jsdom globals.
 */

const REPO = process.cwd();
const PACKAGE = path.join(REPO, "packages", "resume-engine");
const CLI = path.join(PACKAGE, "dist", "cli.js");
const FONTS = path.join(REPO, "public", "fonts");

let work: string;
let sample: string;
let arabic: string;
let cjk: string;
let record: string;
let invalid: string;
let job: string;

const sampleJson = {
  $schema: "https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json",
  basics: {
    name: "Ada Lovelace",
    label: "Analytical Engineer",
    email: "ada@example.com",
    phone: "+44 20 0000 0000",
    url: "ada.example.com",
    summary: "Wrote the first published algorithm.",
    location: { city: "London", countryCode: "GB" },
  },
  work: [{
    name: "Analytical Engine Project",
    position: "Mathematician",
    startDate: "1842-01",
    endDate: "1843-12",
    summary: "Documented the engine.",
    highlights: ["Wrote the first published algorithm", "Translated Menabrea's notes"],
  }],
  education: [{ institution: "Private tuition", area: "Mathematics", studyType: "PhD", endDate: "1840" }],
  skills: [{ name: "Analysis", keywords: ["Algorithms", "Mathematics"] }],
  projects: [{ name: "Engine notes", description: "A detailed description of the engine.", keywords: ["Computing"] }],
  meta: { version: "v1.0.0" },
};

const arabicJson = {
  basics: {
    name: "أحمد خالد",
    label: "مهندس برمجيات",
    email: "ahmad@example.com",
    summary: "مهندس برمجيات بخبرة في تطوير الويب وتصميم الأنظمة.",
  },
  work: [{
    name: "شركة التقنية",
    position: "مهندس أول",
    startDate: "2020-01",
    summary: "قاد فريق تطوير وبنى أنظمة قابلة للتوسع.",
    highlights: ["تحسين الأداء بنسبة 40%", "تصميم واجهة مستخدم"],
  }],
  skills: [{ name: "تطوير الويب" }, { name: "الأنظمة الموزعة" }],
};

const cjkJson = {
  basics: {
    name: "张伟",
    label: "软件工程师",
    email: "zhang@example.com",
    summary: "负责用户界面设计与原型系统研究，推动产品从想法到上线。",
  },
  work: [{
    name: "科技有限公司",
    position: "高级工程师",
    startDate: "2020-01",
    summary: "主导用户界面设计系统的开发与维护。",
    highlights: ["用户增长百分之二十", "系统性能提升"],
  }],
  skills: [{ name: "用户界面设计" }, { name: "原型系统" }],
};

const recordJson = {
  id: "cli-record",
  title: "Record Resume",
  templateId: "corporate",
  status: "DRAFT",
  isFavorite: false,
  data: { fullName: "Grace Hopper", email: "grace@example.com", headline: "Computer Scientist" },
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  sections: [
    { id: "s0", type: "SUMMARY", title: "Summary", order: 0, content: { text: "Compiler pioneer." } },
    { id: "s1", type: "SKILLS", title: "Skills", order: 1, content: { items: ["COBOL", "Compilers"] } },
  ],
};

beforeAll(() => {
  const require = createRequire(import.meta.url);
  const tsc = require.resolve("typescript/bin/tsc");
  execFileSync(process.execPath, [tsc, "-p", "tsconfig.build.json"], {
    cwd: PACKAGE,
    timeout: 120_000,
  });

  work = mkdtempSync(path.join(tmpdir(), "zkr-cli-"));
  sample = path.join(work, "sample.json");
  arabic = path.join(work, "arabic.json");
  cjk = path.join(work, "cjk.json");
  record = path.join(work, "record.json");
  invalid = path.join(work, "invalid.json");
  job = path.join(work, "job.txt");
  writeFileSync(sample, JSON.stringify(sampleJson));
  writeFileSync(arabic, JSON.stringify(arabicJson));
  writeFileSync(cjk, JSON.stringify(cjkJson));
  writeFileSync(record, JSON.stringify(recordJson));
  writeFileSync(invalid, JSON.stringify({ basics: { email: 42 }, work: "not an array" }));
  writeFileSync(job, "React TypeScript GraphQL algorithms mathematics design systems");
}, 120_000);

afterAll(() => {
  if (work) rmSync(work, { recursive: true, force: true });
});

function run(args: string[]) {
  return spawnSync(process.execPath, [CLI, ...args], {
    cwd: REPO,
    encoding: "utf8",
    timeout: 120_000,
    maxBuffer: 20 * 1024 * 1024,
  });
}

function digest(file: string): string {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

describe("standalone CLI", () => {
  it("builds a runnable dist and reports help, version and templates", () => {
    expect(existsSync(CLI)).toBe(true);
    expect(run(["--version"]).stdout.trim()).toBe("0.1.0");
    expect(run(["--help"]).stdout).toContain("zkr-resume — portable resume engine CLI");

    const list = run(["templates"]);
    expect(list.status).toBe(0);
    for (const id of ["modern", "corporate", "elegant", "creative", "executive", "minimal"]) {
      expect(list.stdout).toContain(id);
    }
  });

  it("validates JSON Resume and editor records, rejecting malformed data", () => {
    const valid = run(["validate", sample, "--json"]);
    expect(valid.status).toBe(0);
    expect(JSON.parse(valid.stdout)).toMatchObject({
      valid: true,
      kind: "json-resume",
      name: "Ada Lovelace",
      errors: [],
    });

    const asRecord = run(["validate", record, "--json"]);
    expect(asRecord.status).toBe(0);
    expect(JSON.parse(asRecord.stdout)).toMatchObject({ valid: true, kind: "record", name: "Grace Hopper" });

    const bad = run(["validate", invalid, "--json"]);
    expect(bad.status).toBe(1);
    const report = JSON.parse(bad.stdout);
    expect(report.valid).toBe(false);
    expect(report.errors.join(" ")).toContain("basics.name");
    expect(report.errors.join(" ")).toContain("work must be an array");
  });

  it("normalizes JSON Resume with custom paths", () => {
    const out = path.join(work, "normalized.json");
    const result = run(["normalize", sample, "--out", out]);
    expect(result.status).toBe(0);
    const normalized = JSON.parse(readFileSync(out, "utf8"));
    expect(normalized.$schema).toContain("jsonresume");
    expect(normalized.basics.name).toBe("Ada Lovelace");
    expect(normalized.work[0]).toMatchObject({ position: "Mathematician", name: "Analytical Engine Project" });
    expect(normalized.skills[0].keywords).toContain("Algorithms");
    expect(Array.isArray(normalized.sections)).toBe(false);

    const asDocument = JSON.parse(run(["normalize", sample, "--format", "document"]).stdout);
    expect(asDocument.name).toBe("Ada Lovelace");
    expect(asDocument.sections.map((section: { type: string }) => section.type)).toContain("EXPERIENCE");
  });

  it("produces deterministic ATS/quality reports", () => {
    const args = ["score", sample, "--job", job, "--json"];
    const first = run(args);
    const second = run(args);
    expect(first.status).toBe(0);
    expect(first.stdout).toBe(second.stdout);
    const result = JSON.parse(first.stdout);
    expect(result.report.score).toBeGreaterThan(0);
    expect(result.report.feedback).toHaveProperty("keywords");
    expect(result.ats.matchedKeywords).toContain("algorithms");
    expect(result.ats.score).toBeGreaterThan(0);
    expect(run(["text", sample]).stdout).toContain("Wrote the first published algorithm.");
  });

  it("exports PDF and DOCX to custom paths with distinct, deterministic templates", () => {
    const modern = path.join(work, "modern.pdf");
    const elegant = path.join(work, "elegant.pdf");
    const docx = path.join(work, "cv.docx");

    const first = run(["pdf", sample, "--out", modern, "--template", "modern", "--fonts", FONTS]);
    expect(first.status).toBe(0);
    const bytes = readFileSync(modern);
    expect(bytes.subarray(0, 4).toString()).toBe("%PDF");
    expect(bytes.length).toBeGreaterThan(20_000);

    expect(run(["pdf", sample, "--out", elegant, "--template", "elegant", "--fonts", FONTS]).status).toBe(0);
    expect(digest(elegant)).not.toBe(digest(modern));

    const repeat = path.join(work, "modern-again.pdf");
    expect(run(["pdf", sample, "--out", repeat, "--template", "modern", "--fonts", FONTS]).status).toBe(0);
    expect(digest(repeat)).toBe(digest(modern));

    const word = run(["docx", sample, "--out", docx, "--template", "modern"]);
    expect(word.status).toBe(0);
    const wordBytes = readFileSync(docx);
    expect(wordBytes.subarray(0, 2).toString()).toBe("PK");
    expect(wordBytes.length).toBeGreaterThan(5_000);
  });

  it("exports Arabic and CJK PDFs using on-disk fonts", () => {
    const arabicPdf = path.join(work, "arabic.pdf");
    const arabicRun = run(["pdf", arabic, "--out", arabicPdf, "--template", "creative", "--fonts", FONTS]);
    expect(arabicRun.status).toBe(0);
    expect(readFileSync(arabicPdf).subarray(0, 4).toString()).toBe("%PDF");
    expect(arabicRun.stderr).not.toContain("warning:");

    const cjkPdf = path.join(work, "cjk.pdf");
    const cjkRun = run(["pdf", cjk, "--out", cjkPdf, "--fonts", FONTS]);
    expect(cjkRun.status).toBe(0);
    // The full CJK face is embedded (subsetting dropped glyphs in viewers).
    expect(readFileSync(cjkPdf).length).toBeGreaterThan(5_000_000);
    expect(cjkRun.stderr).not.toContain("warning:");
  }, 120_000);

  it("runs the skill wrappers against its bundled examples", () => {
    const skill = path.join(REPO, "skills", "zkr-resume");
    const example = path.join(skill, "examples", "sample-resume.json");
    const options = { cwd: REPO, encoding: "utf8" as const, timeout: 120_000 };

    const validation = spawnSync(
      process.execPath,
      [path.join(skill, "scripts", "zkr-resume.mjs"), "validate", example, "--json"],
      options
    );
    expect(validation.status).toBe(0);
    expect(JSON.parse(validation.stdout).valid).toBe(true);

    const output = path.join(work, "skill.pdf");
    const generated = spawnSync(
      process.execPath,
      [path.join(skill, "scripts", "generate.mjs"), example, "--format", "pdf", "--out", output, "--fonts", FONTS],
      options
    );
    expect(generated.status).toBe(0);
    expect(readFileSync(output).subarray(0, 4).toString()).toBe("%PDF");
  });

  it("refuses unknown templates, missing fonts and accidental overwrites", () => {
    const target = path.join(work, "guard.pdf");
    const unknown = run(["pdf", sample, "--out", target, "--template", "nope"]);
    expect(unknown.status).toBe(2);
    expect(unknown.stderr).toContain("Unknown template");

    const emptyFonts = path.join(work, "no-fonts");
    const missing = run(["pdf", sample, "--out", target, "--fonts", emptyFonts]);
    expect(missing.status).toBe(1);
    expect(missing.stderr).toContain("No font directory found");

    expect(run(["pdf", sample, "--out", target, "--fonts", FONTS]).status).toBe(0);
    const overwrite = run(["pdf", sample, "--out", target, "--fonts", FONTS]);
    expect(overwrite.status).toBe(1);
    expect(overwrite.stderr).toContain("already exists");
    expect(run(["pdf", sample, "--out", target, "--fonts", FONTS, "--force"]).status).toBe(0);
  });
});
