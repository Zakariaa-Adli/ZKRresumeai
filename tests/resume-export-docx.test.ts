// @vitest-environment node
import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { buildResumeDocxBuffer } from "@/lib/export/docx";
import { normalizeResume } from "@/lib/resume-model";
import { TEMPLATES } from "@/data/templates";
import type { ResumeWithSections } from "@/types";

async function documentXml(resume: ResumeWithSections): Promise<string> {
  const buffer = await buildResumeDocxBuffer(normalizeResume(resume));
  const zip = await JSZip.loadAsync(buffer);
  const file = zip.file("word/document.xml");
  if (!file) throw new Error("word/document.xml missing from DOCX");
  return file.async("string");
}

function makeResume(overrides: Partial<ResumeWithSections> = {}): ResumeWithSections {
  return {
    id: "test",
    title: "José Müller — CV",
    templateId: "modern",
    status: "DRAFT",
    isFavorite: false,
    data: {
      fullName: "José Müller",
      email: "jose@example.com",
      phone: "+49 30 1234",
      location: "Berlin, Germany",
    },
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    sections: [
      {
        id: "summary",
        type: "SUMMARY",
        title: "Summary",
        order: 0,
        content: { text: "Product engineer.\nSecond line with a tab\there." },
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
              subtitle: "Acme Corp",
              period: "2020 — Present",
              description: "Built things.\n- Reduced latency by 40%\n- Led a team of five",
            },
          ],
        },
      },
      { id: "skills", type: "SKILLS", title: "Skills", order: 2, content: { items: ["TypeScript", "Node.js"] } },
    ],
    ...overrides,
  };
}

describe("DOCX export", () => {
  it("contains real document content instead of raw field names", async () => {
    const xml = await documentXml(makeResume());
    expect(xml).toContain("José Müller");
    expect(xml).toContain("Senior Engineer");
    expect(xml).toContain("Reduced latency by 40%");
    expect(xml).not.toContain("fullName");
    expect(xml).not.toContain("&quot;entries&quot;");
  });

  it("splits multiline descriptions into separate paragraphs", async () => {
    const xml = await documentXml(makeResume());
    const blocks = xml.split("</w:p>");
    const paragraphWith = (text: string) => blocks.findIndex((block) => block.includes(text));

    expect(paragraphWith("Built things.")).toBeGreaterThanOrEqual(0);
    expect(paragraphWith("Reduced latency by 40%")).toBeGreaterThanOrEqual(0);
    expect(paragraphWith("Built things.")).not.toBe(paragraphWith("Reduced latency by 40%"));
  });

  it("keeps Arabic text and marks the paragraph as RTL", async () => {
    const resume = makeResume({
      data: { fullName: "محمد أحمد", email: "m@example.com" },
      sections: [
        {
          id: "s",
          type: "SUMMARY",
          title: "الملخص",
          order: 0,
          content: { text: "مصمم منتجات بخبرة ست سنوات." },
        },
      ],
    });
    const xml = await documentXml(resume);
    expect(xml).toContain("محمد أحمد");
    expect(xml).toContain("مصمم منتجات بخبرة ست سنوات.");
    expect(xml).toContain("w:bidi");
    expect(xml).toContain("w:rtl");
  });

  it("keeps CJK text intact (Word handles the font)", async () => {
    const resume = makeResume({
      data: { fullName: "李雷", email: "lilei@example.com" },
      sections: [{ id: "s", type: "SUMMARY", title: "简介", order: 0, content: { text: "产品工程师。" } }],
    });
    const xml = await documentXml(resume);
    expect(xml).toContain("李雷");
    expect(xml).toContain("产品工程师。");
  });

  it("produces different markup for every template", async () => {
    const documents = new Set<string>();
    for (const template of TEMPLATES) {
      documents.add(await documentXml(makeResume({ templateId: template.id })));
    }
    expect(documents.size).toBe(TEMPLATES.length);
  });
});
