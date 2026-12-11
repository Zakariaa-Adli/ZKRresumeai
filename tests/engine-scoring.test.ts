// @vitest-environment node
import { describe, expect, it } from "vitest";
import { atsOptimize, extractKeywords, scoreResume } from "@zkr/resume-engine/scoring";
import { atsOptimize as appAtsOptimize, scoreResume as appScoreResume } from "@/lib/ai-tools";

describe("extractKeywords", () => {
  it("orders by frequency and drops stop words", () => {
    const keywords = extractKeywords("We built a compiler The compiler built with math and logic", 3);
    expect(keywords).toEqual(["built", "compiler", "math"]);
  });

  it("is deterministic for equal counts", () => {
    expect(extractKeywords("alpha beta gamma", 2)).toEqual(["alpha", "beta"]);
    expect(extractKeywords("alpha beta gamma", 2)).toEqual(extractKeywords("alpha beta gamma", 2));
  });
});

describe("atsOptimize", () => {
  it("reports matched and missing job keywords", () => {
    const result = atsOptimize({
      resumeText: "TypeScript React Node developer",
      jobDescription: "React TypeScript GraphQL",
    });

    expect(result.matchedKeywords).toEqual(["react", "typescript"]);
    expect(result.missingKeywords).toEqual(["graphql"]);
    expect(result.score).toBe(67);
    expect(result.optimizedText).toBe("TypeScript React Node developer");
  });
});

describe("scoreResume", () => {
  const text = "Led a team. Built a design system. Launched 3 products and reduced latency by 40%.";

  it("is deterministic and includes measurable impact", () => {
    const first = scoreResume({ resumeText: text });
    const second = scoreResume({ resumeText: text });
    expect(first).toEqual(second);
    expect(first.feedback.impact).toBe(85);
    expect(first.score).toBeGreaterThan(0);
    expect(first.suggestions.join(" ")).toContain("short");
  });

  it("suggests keywords when a job description is supplied", () => {
    const result = scoreResume({
      resumeText: "Product designer with 6 years of experience.",
      jobDescription: "Figma prototyping design systems",
    });
    expect(result.feedback.keywords).toBeGreaterThanOrEqual(0);
    expect(result.feedback.keywords).toBeLessThanOrEqual(100);
  });
});

describe("engine/app parity", () => {
  it("re-exports the engine implementation instead of duplicating it", () => {
    const dto = { resumeText: "React TypeScript Node", jobDescription: "React GraphQL" };
    expect(appAtsOptimize(dto)).toEqual(atsOptimize(dto));
    expect(appScoreResume(dto)).toEqual(scoreResume(dto));
  });
});
