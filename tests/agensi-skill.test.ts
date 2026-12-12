// @vitest-environment node
import { execFileSync, spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import JSZip from "jszip";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Phase 5 release checks. The portability tests run against a copy containing
 * ONLY the files that Agensi delivers (text files from the skill folder), in a
 * temporary directory outside this repository.
 */

const ROOT = process.cwd();
const SKILL = path.join(ROOT, "skills", "zkr-resume");
const SCRIPT = path.join(SKILL, "scripts", "zkr-resume.mjs");

let temp: string;
let isolated: string;
let extracted: string;

function allFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    return statSync(full).isDirectory() ? allFiles(full) : [full];
  });
}

function run(script: string, args: string[], cwd: string) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd,
    encoding: "utf8",
    timeout: 120_000,
    maxBuffer: 20 * 1024 * 1024,
  });
}

beforeAll(() => {
  temp = mkdtempSync(path.join(tmpdir(), "zkr-agensi-"));
  isolated = path.join(temp, "zkr-resume");
  cpSync(SKILL, isolated, { recursive: true });
}, 30_000);

afterAll(() => {
  for (const dir of [extracted, temp]) {
    if (dir) rmSync(dir, { recursive: true, force: true });
  }
});

describe("Agensi skill structure", () => {
  it("has valid cross-agent frontmatter and a matching folder name", () => {
    const markdown = readFileSync(path.join(SKILL, "SKILL.md"), "utf8");
    expect(markdown.startsWith("---\n")).toBe(true);
    const frontmatter = markdown.slice(4, markdown.indexOf("\n---", 4));
    expect(frontmatter).toMatch(/^name: zkr-resume$/m);
    expect(frontmatter).toMatch(/^description: .+/m);
    expect(path.basename(SKILL)).toBe("zkr-resume");
    expect(markdown).not.toMatch(/https?:\/\//);
  });

  it("contains only deliverable text files and no repo-only or unsafe patterns", () => {
    const files = allFiles(SKILL).map((file) => path.relative(SKILL, file).replace(/\\/g, "/"));
    expect(files.filter((name) => name.toLowerCase() === "skill.md")).toHaveLength(1);
    expect(files.length).toBeLessThan(100);
    expect(files.every((name) => /\.(md|mjs|json)$/.test(name))).toBe(true);
    expect(files.some((name) => /(^|\/)(node_modules|\.git|dist|cache)(\/|$)/i.test(name))).toBe(false);

    for (const name of files.filter((file) => file.startsWith("scripts/") && file.endsWith(".mjs"))) {
      const source = readFileSync(path.join(SKILL, name), "utf8");
      for (const pattern of [
        /process\.env/,
        /child_process/,
        /\bspawn\b/,
        /\bfetch\(/,
        /\beval\(/,
        /new Function\(/,
        /\brmSync\b/,
        /\bunlink\b/,
        /https?:\/\//,
        /packages\/resume-engine/,
        /public\/fonts/,
      ]) {
        expect(source, `${name} matches ${pattern}`).not.toMatch(pattern);
      }
    }
    for (const name of files.filter((file) => file.startsWith("lib/") && file.endsWith(".mjs"))) {
      const source = readFileSync(path.join(SKILL, name), "utf8");
      for (const pattern of [/process\.env/, /child_process/, /node:http/, /packages\/resume-engine/, /public\/fonts/, /repoRoot/]) {
        expect(source, `${name} matches ${pattern}`).not.toMatch(pattern);
      }
    }
  });
});

describe("isolated buyer copy", () => {
  const example = () => path.join(isolated, "examples", "sample-resume.json");

  it("validates, normalizes, scores and prints text with no dependencies", () => {
    const script = path.join(isolated, "scripts", "zkr-resume.mjs");
    const input = example();

    const validation = run(script, ["validate", input, "--json"], temp);
    expect(validation.status).toBe(0);
    expect(JSON.parse(validation.stdout)).toMatchObject({
      valid: true,
      kind: "json-resume",
      name: "Ada Lovelace",
    });

    const output = path.join(temp, "normalized.json");
    const normalization = run(script, ["normalize", input, "--out", output], temp);
    expect(normalization.status).toBe(0);
    const normalized = JSON.parse(readFileSync(output, "utf8"));
    expect(normalized.$schema).toContain("jsonresume");
    expect(normalized.basics.name).toBe("Ada Lovelace");

    const job = path.join(temp, "job.txt");
    writeFileSync(job, "Algorithms mathematics engineering");
    const score = run(script, ["score", input, "--job", job, "--json"], temp);
    expect(score.status).toBe(0);
    const report = JSON.parse(score.stdout);
    expect(report.report.score).toBeGreaterThan(0);
    expect(report.ats.matchedKeywords).toContain("algorithms");

    expect(run(script, ["text", input], temp).stdout).toContain("Wrote the first published algorithm");
    expect(run(script, ["templates"], temp).stdout).toContain("modern");
  });

  it("handles Arabic and CJK text without external files", () => {
    const script = path.join(isolated, "scripts", "zkr-resume.mjs");
    for (const [file, name] of [
      ["arabic-resume.json", "أحمد خالد"],
      ["cjk-resume.json", "张伟"],
    ]) {
      const result = run(script, ["score", path.join(isolated, "examples", file), "--json"], temp);
      expect(result.status).toBe(0);
      expect(JSON.parse(result.stdout).name).toBe(name);
    }
  });

  it("fails clearly when optional PDF/DOCX capabilities are unavailable", () => {
    const script = path.join(isolated, "scripts", "zkr-resume.mjs");
    const docxOut = path.join(temp, "fallback.docx");
    const pdfOut = path.join(temp, "fallback.pdf");

    const docx = run(script, ["docx", example(), "--out", docxOut], temp);
    expect(docx.status).toBe(3);
    expect(docx.stderr).toContain("not available in this delivered skill");
    expect(existsSync(docxOut)).toBe(false);

    const pdf = run(
      script,
      ["pdf", example(), "--out", pdfOut, "--fonts", path.join(temp, "missing-fonts")],
      temp
    );
    expect(pdf.status).toBe(3);
    expect(pdf.stderr).toContain("optional Node packages");
    expect(existsSync(pdfOut)).toBe(false);
  });

  it("never overwrites an existing output without confirmation", () => {
    const script = path.join(isolated, "scripts", "zkr-resume.mjs");
    const output = path.join(temp, "no-overwrite.json");
    expect(run(script, ["normalize", example(), "--out", output], temp).status).toBe(0);
    const before = readFileSync(output, "utf8");
    const second = run(script, ["normalize", example(), "--out", output], temp);
    expect(second.status).toBe(1);
    expect(second.stderr).toContain("already exists");
    expect(readFileSync(output, "utf8")).toBe(before);
  });
});

describe("release candidate", () => {
  it("packages a small text-only ZIP and runs from the extracted copy", async () => {
    execFileSync(process.execPath, [path.join(ROOT, "scripts", "package-agensi-skill.mjs")], {
      cwd: ROOT,
      encoding: "utf8",
      timeout: 120_000,
    });
    const zipPath = path.join(ROOT, "dist", "zkr-resume-agensi.zip");
    const bytes = readFileSync(zipPath);
    expect(bytes.length).toBeLessThan(5 * 1024 * 1024);

    const zip = await JSZip.loadAsync(bytes);
    const names = Object.keys(zip.files).filter((name) => !zip.files[name].dir);
    expect(names.length).toBeLessThan(100);
    expect(names.filter((name) => name === "SKILL.md")).toHaveLength(1);
    expect(names.every((name) => /\.(md|mjs|json)$/.test(name))).toBe(true);
    expect(names.some((name) => /(^|\/)(node_modules|\.git|dist|cache)(\/|$)/i.test(name))).toBe(false);
    for (const artifact of ["agensi-listing-draft.md", "RELEASE-REPORT.md"]) {
      expect(existsSync(path.join(ROOT, "dist", artifact))).toBe(true);
    }

    extracted = mkdtempSync(path.join(tmpdir(), "zkr-agensi-zip-"));
    const extractedSkill = path.join(extracted, "zkr-resume");
    for (const name of names) {
      const target = path.join(extractedSkill, name);
      mkdirSync(path.dirname(target), { recursive: true });
      writeFileSync(target, await zip.files[name].async("nodebuffer"));
    }
    const script = path.join(extractedSkill, "scripts", "zkr-resume.mjs");
    const result = run(script, ["validate", path.join(extractedSkill, "examples", "sample-resume.json"), "--json"], extracted);
    expect(result.status).toBe(0);
    expect(JSON.parse(result.stdout).name).toBe("Ada Lovelace");
  }, 120_000);

  it("generates PDF and DOCX when optional packages and fonts exist in this workspace", () => {
    // Capability check only: this uses the development workspace, so it is NOT
    // evidence of buyer-side portability (covered by the isolated tests above).
    const pdfOut = path.join(temp, "capability.pdf");
    const docxOut = path.join(temp, "capability.docx");
    const arabic = path.join(SKILL, "examples", "arabic-resume.json");
    const sample = path.join(SKILL, "examples", "sample-resume.json");

    const pdf = run(SCRIPT, ["pdf", arabic, "--out", pdfOut, "--fonts", path.join(ROOT, "public", "fonts")], ROOT);
    expect(pdf.status).toBe(0);
    expect(readFileSync(pdfOut).subarray(0, 4).toString()).toBe("%PDF");

    const docx = run(SCRIPT, ["docx", sample, "--out", docxOut], ROOT);
    expect(docx.status).toBe(0);
    expect(readFileSync(docxOut).subarray(0, 2).toString()).toBe("PK");
  }, 120_000);
});
