// @vitest-environment node
import { describe, expect, it } from "vitest";
import { buildResumeJsonText } from "@/lib/resume-export";
import { JSON_RESUME_SCHEMA_URL, jsonResumeToRecord, type JsonResume } from "@zkr/resume-engine/json-resume";
import { normalizeResume } from "@zkr/resume-engine/model";

const resume = {
  title: "Ada Lovelace - Resume",
  templateId: "elegant",
  data: {
    fullName: "Ada Lovelace",
    headline: "Analytical Engineer",
    email: "ada@example.com",
    location: "London, UK",
  },
  sections: [
    { id: "s0", type: "SUMMARY" as const, title: "Summary", order: 0, content: { text: "Wrote the first algorithm." } },
    {
      id: "s1",
      type: "EXPERIENCE" as const,
      title: "Experience",
      order: 1,
      content: {
        entries: [
          {
            title: "Mathematician",
            subtitle: "Analytical Engine Project",
            period: "1842 - 1843",
            description: "Documented the engine.\n- Wrote the first published algorithm",
          },
        ],
      },
    },
    { id: "s2", type: "SKILLS" as const, title: "Skills", order: 2, content: { items: ["Analysis", "Mathematics"] } },
  ],
};

describe("browser JSON export", () => {
  it("emits valid JSON Resume instead of the internal record format", () => {
    const parsed = JSON.parse(buildResumeJsonText(resume)) as JsonResume;

    expect(parsed.$schema).toBe(JSON_RESUME_SCHEMA_URL);
    expect(parsed.basics).toMatchObject({
      name: "Ada Lovelace",
      label: "Analytical Engineer",
      email: "ada@example.com",
    });
    expect(parsed.work?.[0]).toMatchObject({
      name: "Analytical Engine Project",
      position: "Mathematician",
      highlights: ["Wrote the first published algorithm"],
    });
    expect(parsed.skills).toEqual([{ name: "Analysis" }, { name: "Mathematics" }]);
    expect(parsed).not.toHaveProperty("sections");
    expect(parsed).not.toHaveProperty("data");
  });

  it("is deterministic and round-trips into the engine document", () => {
    const first = buildResumeJsonText(resume);
    expect(first).toBe(buildResumeJsonText(resume));

    const json = JSON.parse(first) as JsonResume;
    const record = jsonResumeToRecord(json);
    const document = normalizeResume({ ...record, title: record.title, templateId: "elegant" });
    expect(document.name).toBe("Ada Lovelace");
    expect(document.sections.find((section) => section.type === "EXPERIENCE")?.blocks[0]).toMatchObject({
      kind: "entries",
      entries: [{ title: "Mathematician", subtitle: "Analytical Engine Project" }],
    });
  });
});
