import { describe, expect, it } from "vitest";
import {
  humanizeKey,
  isRtlText,
  normalizeResume,
  sanitizeText,
  splitLines,
  splitSectionsForSidebar,
  stripBullet,
} from "@/lib/resume-model";
import { TEMPLATE_THEMES, getTemplateTheme } from "@/lib/template-theme";
import type { ResumeWithSections } from "@/types";

function makeResume(overrides: Partial<ResumeWithSections> = {}): ResumeWithSections {
  return {
    id: "test-resume",
    title: "José Müller — CV",
    templateId: "modern",
    status: "DRAFT",
    isFavorite: false,
    data: {
      fullName: "José Müller",
      email: "jose@example.com",
      phone: "+49 30 1234",
      location: "Berlin, Germany",
      website: "josemuller.dev",
    },
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    sections: [
      {
        id: "summary",
        type: "SUMMARY",
        title: "Summary",
        order: 0,
        content: { text: "Product engineer.\r\nSecond line\twith tab." },
      },
      {
        id: "experience",
        type: "EXPERIENCE",
        title: "Experience",
        order: 1,
        content: {
          entries: [
            {
              title: "Senior Engineer",
              subtitle: "Acme",
              period: "2020 — Present",
              description: "Built things.\n- Reduced latency by 40%\n- Led a team of 5",
            },
          ],
        },
      },
      {
        id: "empty",
        type: "AWARDS",
        title: "Awards",
        order: 2,
        content: {},
      },
    ],
    ...overrides,
  };
}

describe("sanitizeText", () => {
  it("normalizes line endings and turns tabs into spacing", () => {
    const sanitized = sanitizeText("a\r\nb\tc");
    expect(sanitized).toBe("a\nb c");
    expect(sanitized).not.toContain("\t");
    expect(sanitized).not.toContain("\r");
  });

  it("removes control characters and zero-width joiners", () => {
    expect(sanitizeText("safe\u0000\u200Btext")).toBe("safetext");
  });

  it("trims each line and collapses runs of spaces", () => {
    expect(sanitizeText("  one    two  \n   three  ")).toBe("one two\nthree");
  });

  it("handles non-string input without printing objects", () => {
    expect(sanitizeText(42)).toBe("42");
    expect(sanitizeText({ title: "Readable" })).toBe("Readable");
    expect(sanitizeText(null)).toBe("");
  });
});

describe("splitLines / stripBullet", () => {
  it("drops blank lines", () => {
    expect(splitLines("one\n\n two \n")).toEqual(["one", "two"]);
  });

  it("recognizes common bullet markers", () => {
    expect(stripBullet("- Did a thing")).toEqual({ text: "Did a thing", bullet: true });
    expect(stripBullet("• Did a thing")).toEqual({ text: "Did a thing", bullet: true });
    expect(stripBullet("No bullet")).toEqual({ text: "No bullet", bullet: false });
  });
});

describe("normalizeResume", () => {
  it("builds a structured document from loosely typed section content", () => {
    const document = normalizeResume(makeResume());
    expect(document.name).toBe("José Müller");
    expect(document.contact).toEqual(["jose@example.com", "+49 30 1234", "Berlin, Germany", "josemuller.dev"]);

    const summary = document.sections.find((section) => section.type === "SUMMARY");
    expect(summary?.blocks).toEqual([{ kind: "text", text: "Product engineer.\nSecond line with tab." }]);

    const experience = document.sections.find((section) => section.type === "EXPERIENCE");
    const entries = experience?.blocks[0];
    expect(entries?.kind).toBe("entries");
    if (entries?.kind === "entries") {
      expect(entries.entries[0].title).toBe("Senior Engineer");
      expect(entries.entries[0].description.split("\n")).toHaveLength(3);
    }
  });

  it("drops empty sections instead of exporting placeholders", () => {
    const document = normalizeResume(makeResume());
    expect(document.sections.some((section) => section.type === "AWARDS")).toBe(false);
  });

  it("sorts sections by order", () => {
    const document = normalizeResume(makeResume());
    expect(document.sections.map((section) => section.type)).toEqual(["SUMMARY", "EXPERIENCE"]);
  });

  it("never emits raw field names or JSON for unknown content", () => {
    const document = normalizeResume(
      makeResume({
        sections: [
          {
            id: "custom",
            type: "PROJECTS",
            title: null,
            order: 0,
            content: { repoUrl: "https://example.com", nested: { title: "Readable value" } },
          },
        ],
      })
    );
    const texts = document.sections.flatMap((section) => section.blocks).map((block) => (block.kind === "text" ? block.text : ""));
    expect(texts.join("\n")).toContain("Repo Url: https://example.com");
    expect(texts.join("\n")).not.toContain("{");
    expect(texts.join("\n")).not.toContain("fullName");
  });

  it("uses the resume title as the name when no name is present", () => {
    const document = normalizeResume(makeResume({ data: {}, title: "My Resume" }));
    expect(document.name).toBe("My Resume");
  });

  it("keeps Arabic and CJK text intact", () => {
    const document = normalizeResume(
      makeResume({
        data: { fullName: "محمد أحمد", email: "m@example.com" },
        sections: [
          { id: "s", type: "SUMMARY", title: "ملخص", order: 0, content: { text: "مصمم منتجات. 李雷" } },
        ],
      })
    );
    expect(document.name).toBe("محمد أحمد");
    expect(document.sections[0].blocks[0]).toMatchObject({ kind: "text", text: "مصمم منتجات. 李雷" });
  });
});

describe("RTL detection", () => {
  it("detects Arabic-first text", () => {
    expect(isRtlText("محمد أحمد")).toBe(true);
    expect(isRtlText("Alex Rivera")).toBe(false);
    expect(isRtlText("2024")).toBe(false);
  });
});

describe("humanizeKey", () => {
  it("turns camelCase and snake_case into labels", () => {
    expect(humanizeKey("repoUrl")).toBe("Repo Url");
    expect(humanizeKey("start_date")).toBe("Start date");
  });
});

describe("template themes", () => {
  it("defines all six templates with distinct visual configurations", () => {
    const themes = Object.values(TEMPLATE_THEMES);
    expect(themes.map((theme) => theme.id).sort()).toEqual(
      ["corporate", "creative", "elegant", "executive", "minimal", "modern"].sort()
    );
    expect(new Set(themes.map((theme) => `${theme.layout}:${theme.font}:${theme.accent}`)).size).toBe(6);
    // Layouts must actually differ, not just colours.
    expect(new Set(themes.map((theme) => theme.layout)).size).toBeGreaterThanOrEqual(5);
  });

  it("falls back to modern for unknown ids", () => {
    expect(getTemplateTheme("does-not-exist").id).toBe("modern");
    expect(getTemplateTheme(null).id).toBe("modern");
  });

  it("splits sidebar sections for the creative template", () => {
    const document = normalizeResume(
      makeResume({
        sections: [
          { id: "s", type: "SKILLS", title: "Skills", order: 0, content: { items: ["Figma"] } },
          { id: "e", type: "EXPERIENCE", title: "Experience", order: 1, content: { entries: [{ title: "Designer" }] } },
        ],
      })
    );
    const split = splitSectionsForSidebar(document);
    expect(split.sidebar.map((section) => section.type)).toEqual(["SKILLS"]);
    expect(split.main.map((section) => section.type)).toEqual(["EXPERIENCE"]);
  });
});
