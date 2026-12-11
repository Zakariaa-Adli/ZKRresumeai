// @vitest-environment node
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import { buildResumePdf } from "@/lib/export/pdf";
import type { PdfFontBytes } from "@/lib/export/fonts";
import { normalizeResume } from "@/lib/resume-model";
import { TEMPLATES } from "@/data/templates";
import type { ResumeWithSections } from "@/types";

const fontDir = join(process.cwd(), "public", "fonts");
const read = (name: string) => new Uint8Array(readFileSync(join(fontDir, name)));

const FONTS: PdfFontBytes = {
  sans: read("NotoSans-Regular.ttf"),
  sansBold: read("NotoSans-Bold.ttf"),
  serif: read("NotoSerif-Regular.ttf"),
  serifBold: read("NotoSerif-Bold.ttf"),
  arabic: read("NotoSansArabic-Regular.ttf"),
  arabicBold: read("NotoSansArabic-Bold.ttf"),
  hebrew: read("NotoSansHebrew-Regular.ttf"),
  cjk: read("NotoSansSC.ttf"),
};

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
        content: {
          text: "Product engineer with 8 years of experience.\r\nSecond line\twith an expanded tab.\nThird line — accented: José, Müller, Łódź, Ελλάδα, Кириллица.",
        },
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
              description:
                "Built the billing platform.\n- Reduced latency by 40%\n- Led a team of five\n\nA second paragraph after a blank line.",
            },
          ],
        },
      },
      { id: "skills", type: "SKILLS", title: "Skills", order: 2, content: { items: ["TypeScript", "Node.js", "PostgreSQL"] } },
    ],
    ...overrides,
  };
}

function hash(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

describe("PDF export", () => {
  it("renders multiline text and tabs without throwing", async () => {
    const { bytes, warnings } = await buildResumePdf(normalizeResume(makeResume()), FONTS);
    expect(warnings).toEqual([]);
    expect(Buffer.from(bytes.slice(0, 5)).toString()).toBe("%PDF-");
    expect(bytes.length).toBeGreaterThan(2000);
  });

  it("renders accented Latin, Greek and Cyrillic text", async () => {
    const resume = makeResume({
      data: { fullName: "José Müller", email: "jose@example.com" },
      sections: [
        {
          id: "s",
          type: "SUMMARY",
          title: "Résumé",
          order: 0,
          content: { text: "Łódź — Ελληνικά — Кириллица — José — Müller" },
        },
      ],
    });
    const { warnings } = await buildResumePdf(normalizeResume(resume), FONTS);
    expect(warnings).toEqual([]);
  });

  it("renders Arabic text with real shaping and no missing glyphs", async () => {
    const resume = makeResume({
      data: { fullName: "محمد أحمد", email: "mohamed@example.com", location: "القاهرة، مصر" },
      sections: [
        {
          id: "s",
          type: "SUMMARY",
          title: "الملخص",
          order: 0,
          content: { text: "مصمم منتجات بخبرة ست سنوات في بناء واجهات المستخدم.\nيعمل مع فرق الهندسة عن قرب." },
        },
        {
          id: "e",
          type: "EXPERIENCE",
          title: "الخبرة",
          order: 1,
          content: { entries: [{ title: "مصمم أول", subtitle: "شركة أكمي", period: "2020 — الآن", description: "قدت تصميم منصة الفوترة." }] },
        },
      ],
    });
    const { bytes, warnings } = await buildResumePdf(normalizeResume(resume), FONTS);
    expect(warnings).toEqual([]);
    expect(bytes.length).toBeGreaterThan(2000);
  });

  it("renders CJK text when the CJK font is supplied", async () => {
    const resume = makeResume({
      data: { fullName: "李雷", email: "lilei@example.com" },
      sections: [
        { id: "s", type: "SUMMARY", title: "简介", order: 0, content: { text: "产品工程师，拥有八年经验。\n负责支付平台。" } },
      ],
    });
    const { bytes, warnings } = await buildResumePdf(normalizeResume(resume), FONTS);
    expect(warnings).toEqual([]);
    expect(bytes.length).toBeGreaterThan(2000);
  });

  it("warns instead of crashing when a glyph is unavailable (emoji)", async () => {
    const resume = makeResume({
      sections: [{ id: "s", type: "SUMMARY", title: "Summary", order: 0, content: { text: "Shipped 🚀 features." } }],
    });
    const { bytes, warnings } = await buildResumePdf(normalizeResume(resume), FONTS);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("can't be rendered in PDF");
    expect(bytes.length).toBeGreaterThan(2000);
  });

  it("breaks long content across pages", async () => {
    const entries = Array.from({ length: 14 }, (_, index) => ({
      title: `Role ${index + 1}`,
      subtitle: "Example Company",
      period: "2020 — 2024",
      description: "Delivered a project with measurable impact.\n- Improved a metric by 30%\n- Mentored engineers",
    }));
    const resume = makeResume({
      sections: [{ id: "e", type: "EXPERIENCE", title: "Experience", order: 0, content: { entries } }],
    });
    const { bytes } = await buildResumePdf(normalizeResume(resume), FONTS);
    const pdf = await PDFDocument.load(bytes);
    expect(pdf.getPageCount()).toBeGreaterThan(1);
  });

  it("is deterministic for the same resume and template", async () => {
    const first = await buildResumePdf(normalizeResume(makeResume()), FONTS);
    const second = await buildResumePdf(normalizeResume(makeResume()), FONTS);
    expect(hash(first.bytes)).toBe(hash(second.bytes));
  });

  it("produces a genuinely different document for every template", async () => {
    const hashes = new Set<string>();
    for (const template of TEMPLATES) {
      const { bytes } = await buildResumePdf(normalizeResume(makeResume({ templateId: template.id })), FONTS);
      hashes.add(hash(bytes));
    }
    expect(hashes.size).toBe(TEMPLATES.length);
  });
});
