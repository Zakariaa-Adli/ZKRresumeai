import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ResumePreview } from "@/components/resume/resume-preview";
import { TEMPLATES } from "@/data/templates";
import { getTemplateTheme } from "@/lib/template-theme";
import type { ResumeWithSections } from "@/types";

const resume: ResumeWithSections = {
  id: "preview",
  title: "Product Designer Resume",
  templateId: "modern",
  status: "DRAFT",
  isFavorite: false,
  data: {
    fullName: "Alex Rivera",
    email: "alex.rivera@example.com",
    phone: "(415) 555-0182",
    location: "San Francisco, CA",
  },
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  sections: [
    { id: "s", type: "SUMMARY", title: "Summary", order: 0, content: { text: "Line one.\nLine two." } },
    {
      id: "e",
      type: "EXPERIENCE",
      title: "Experience",
      order: 1,
      content: {
        entries: [
          {
            title: "Senior Product Designer",
            subtitle: "Fenwick & Co.",
            period: "2022 — Present",
            description: "Redesigned onboarding.\n- Cut drop-off by 22%",
          },
        ],
      },
    },
    { id: "k", type: "SKILLS", title: "Skills", order: 2, content: { items: ["Figma", "Design Systems"] } },
  ],
};

afterEach(cleanup);

describe("ResumePreview", () => {
  it("renders a distinct layout marker for every template", () => {
    const layouts = new Set<string>();
    for (const template of TEMPLATES) {
      const { container, unmount } = render(<ResumePreview resume={{ ...resume, templateId: template.id }} />);
      const root = container.querySelector(`[data-template="${template.id}"]`);
      expect(root, `missing preview for ${template.id}`).not.toBeNull();
      const layout = root?.getAttribute("data-layout");
      expect(layout).toBe(getTemplateTheme(template.id).layout);
      layouts.add(layout ?? "");
      unmount();
    }
    expect(layouts.size).toBe(TEMPLATES.length);
  });

  it("moves skills into the sidebar for the creative template", () => {
    const { container } = render(<ResumePreview resume={{ ...resume, templateId: "creative" }} />);
    const aside = container.querySelector("aside");
    expect(aside).not.toBeNull();
    expect(aside?.textContent).toContain("Skills");
    expect(aside?.textContent).not.toContain("Senior Product Designer");
  });

  it("renders multiline descriptions as separate lines", () => {
    const { container } = render(<ResumePreview resume={{ ...resume, templateId: "minimal" }} />);
    expect(container.textContent).toContain("Redesigned onboarding.");
    expect(container.textContent).toContain("Cut drop-off by 22%");
    expect(container.textContent).toContain("Line one.");
    expect(container.textContent).toContain("Line two.");
  });

  it("never renders raw field names", () => {
    const { container } = render(<ResumePreview resume={resume} />);
    expect(container.textContent).not.toContain("fullName");
    expect(container.textContent).not.toContain("templateId");
  });

  it("lets the browser pick text direction for Arabic content", () => {
    const arabic = {
      ...resume,
      data: { ...resume.data, fullName: "أحمد خالد", location: "دبي، الإمارات" },
    };
    const { container } = render(<ResumePreview resume={arabic} />);
    const name = container.querySelector("h1");
    expect(name?.getAttribute("dir")).toBe("auto");
    expect(name?.textContent).toBe("أحمد خالد");
    expect(container.querySelectorAll('[dir="auto"]').length).toBeGreaterThan(2);
  });
});
