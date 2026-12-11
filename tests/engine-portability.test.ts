// @vitest-environment node
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { documentToPlainText } from "@zkr/resume-engine/plain-text";
import { normalizeResume } from "@zkr/resume-engine/model";
import type { ResumeWithSections } from "@zkr/resume-engine/records";

/**
 * Guards the engine boundary: `src/engine` must stay usable from plain Node and
 * future standalone Agent Skills, so it may not import the Next.js app, browser
 * globals, or any React/Zustand code. Third-party pure libraries (pdf-lib,
 * docx, fontkit) are allowed.
 */

const ENGINE_DIR = join(process.cwd(), "packages", "resume-engine", "src");

function engineFiles(dir = ENGINE_DIR): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    return statSync(path).isDirectory() ? engineFiles(path) : path.endsWith(".ts") ? [path] : [];
  });
}

const FORBIDDEN_IMPORTS = [
  /from\s+["']next(\/|["'])/,
  /from\s+["']react(-\w+)?["']/,
  /from\s+["']zustand(\/|["'])/,
  /from\s+["']@\//,
  /from\s+["']@zkr\/resume-engine/,
];

const FORBIDDEN_GLOBALS = [
  /\bwindow\./,
  /\bdocument\.(getElementById|querySelector|querySelectorAll|createElement|body\b|documentElement|addEventListener)/,
  /\blocalStorage\b/,
  /\bsessionStorage\b/,
  /\bnavigator\./,
];

describe("resume engine portability", () => {
  it("contains files and no JSX", () => {
    const files = engineFiles();
    expect(files.length).toBeGreaterThan(5);
    expect(files.some((file) => file.endsWith(".tsx"))).toBe(false);
  });

  it("does not import Next.js, React, Zustand, app modules or browser globals", () => {
    const violations: string[] = [];
    for (const file of engineFiles()) {
      const source = readFileSync(file, "utf8");
      const name = relative(process.cwd(), file);
      if (/^\s*["']use client["']/m.test(source)) violations.push(`${name}: "use client" directive`);
      for (const pattern of FORBIDDEN_IMPORTS) {
        const match = source.match(pattern);
        if (match) violations.push(`${name}: forbidden import ${match[0]}`);
      }
      for (const pattern of FORBIDDEN_GLOBALS) {
        const match = source.match(pattern);
        if (match) violations.push(`${name}: browser global ${match[0]}`);
      }
    }
    expect(violations).toEqual([]);
  });

  it("declares only engine dependencies in its package manifest", () => {
    const manifest = JSON.parse(
      readFileSync(join(process.cwd(), "packages", "resume-engine", "package.json"), "utf8")
    ) as {
      name: string;
      main: string;
      types: string;
      dependencies: Record<string, string>;
      exports: Record<string, unknown>;
    };

    expect(manifest.name).toBe("@zkr/resume-engine");
    expect(manifest.main).toBe("./dist/index.js");
    expect(manifest.types).toBe("./dist/index.d.ts");
    expect(Object.keys(manifest.dependencies).sort()).toEqual(["@pdf-lib/fontkit", "docx", "pdf-lib"]);
    expect(manifest.exports["."]).toBeDefined();
  });

  it("runs in plain Node without the app", async () => {
    const resume: ResumeWithSections = {
      id: "portable",
      title: "Portable Resume",
      templateId: "modern",
      status: "DRAFT",
      isFavorite: false,
      data: { fullName: "Ada Lovelace", email: "ada@example.com", headline: "Engineer" },
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      sections: [
        { id: "s", type: "SUMMARY", title: "Summary", order: 0, content: { text: "Analytical engine pioneer." } },
      ],
    };

    const document = normalizeResume(resume);
    const text = documentToPlainText(document);
    expect(text).toContain("Ada Lovelace");
    expect(text).toContain("Analytical engine pioneer.");

    const engine = await import("@zkr/resume-engine/model");
    expect(typeof engine.sanitizeText).toBe("function");
  });
});
