// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  appResumeToJsonResume,
  jsonResumeToRecord,
  normalizeJsonResume,
  parseJsonResume,
  type JsonResume,
} from "@zkr/resume-engine/json-resume";
import { normalizeResume } from "@zkr/resume-engine/model";
import type { ResumeWithSections } from "@zkr/resume-engine/records";

const appResume: Pick<ResumeWithSections, "title" | "templateId" | "data" | "sections"> = {
  title: "Ada Lovelace — Resume",
  templateId: "elegant",
  data: {
    fullName: "Ada Lovelace",
    headline: "Analytical Engine Programmer",
    email: "ada@example.com",
    phone: "+44 20 0000 0000",
    location: "London, UK",
    website: "ada.example.com",
    linkedin: "linkedin.com/in/ada",
  },
  sections: [
    { id: "s0", type: "SUMMARY", title: "Summary", order: 0, content: { text: "Wrote the first algorithm." } },
    {
      id: "s1",
      type: "EXPERIENCE",
      title: "Experience",
      order: 1,
      content: {
        entries: [
          {
            title: "Mathematician",
            subtitle: "Analytical Engine Project",
            period: "1842 — 1843",
            description: "Documented the engine.\n- Wrote the first published algorithm\n- Translated Menabrea's notes",
          },
        ],
      },
    },
    {
      id: "s2",
      type: "EDUCATION",
      title: "Education",
      order: 2,
      content: { entries: [{ title: "Mathematics", subtitle: "Private tuition", period: "1830 — 1840", description: "" }] },
    },
    { id: "s3", type: "SKILLS", title: "Skills", order: 3, content: { items: ["Analysis", "Mathematics"] } },
    { id: "s4", type: "LANGUAGES", title: "Languages", order: 4, content: { items: ["English (Native)"] } },
    { id: "s5", type: "AWARDS", title: "Awards", order: 5, content: { items: ["Royal Society Mention"] } },
  ],
};

describe("appResumeToJsonResume", () => {
  it("maps the editable record into JSON Resume", () => {
    const json = appResumeToJsonResume(appResume);

    expect(json.$schema).toContain("jsonresume");
    expect(json.basics?.name).toBe("Ada Lovelace");
    expect(json.basics?.label).toBe("Analytical Engine Programmer");
    expect(json.basics?.email).toBe("ada@example.com");
    expect(json.basics?.location?.address).toBe("London, UK");
    expect(json.basics?.profiles).toEqual([{ network: "LinkedIn", url: "linkedin.com/in/ada" }]);
    expect(json.basics?.summary).toBe("Wrote the first algorithm.");

    expect(json.work).toHaveLength(1);
    expect(json.work?.[0]).toMatchObject({
      name: "Analytical Engine Project",
      position: "Mathematician",
      x_period: "1842 — 1843",
      summary: "Documented the engine.",
      highlights: ["Wrote the first published algorithm", "Translated Menabrea's notes"],
    });

    expect(json.education?.[0]).toMatchObject({
      institution: "Private tuition",
      area: "Mathematics",
      x_period: "1830 — 1840",
    });
    expect(json.skills).toEqual([{ name: "Analysis" }, { name: "Mathematics" }]);
    expect(json.languages).toEqual([{ language: "English", fluency: "Native" }]);
    expect(json.awards).toEqual([{ title: "Royal Society Mention" }]);
    expect(json.meta?.x_title).toBe("Ada Lovelace — Resume");
  });

  it("is deterministic", () => {
    expect(JSON.stringify(appResumeToJsonResume(appResume))).toBe(
      JSON.stringify(appResumeToJsonResume(appResume))
    );
  });
});

describe("normalizeJsonResume", () => {
  const json: JsonResume = {
    basics: {
      name: "Grace Hopper",
      label: "Computer Scientist",
      email: "grace@example.com",
      phone: "555-0100",
      url: "grace.example.com",
      summary: "Compiler pioneer.",
      location: { city: "New York", region: "NY", countryCode: "US" },
      profiles: [{ network: "GitHub", url: "github.com/grace" }],
    },
    work: [
      {
        name: "US Navy",
        position: "Rear Admiral",
        startDate: "1944-01",
        endDate: "1986-12",
        summary: "Led computing research.",
        highlights: ["Built the first compiler"],
      },
    ],
    education: [{ institution: "Yale", area: "Mathematics", studyType: "PhD", endDate: "1934" }],
    skills: [{ name: "Compilers", keywords: ["COBOL", "FLOW-MATIC"] }, { name: "Leadership" }],
    languages: [{ language: "English", fluency: "Native" }],
    projects: [{ name: "Compiler", description: "A compiler.", keywords: ["Parsing"] }],
    certificates: [{ name: "Presidential Medal of Freedom" }],
    awards: [{ title: "National Medal of Technology", awarder: "USA" }],
    interests: [{ name: "Teaching" }],
    references: [{ name: "Colleague", reference: "Excellent." }],
  };

  it("produces a renderer-agnostic document", () => {
    const document = normalizeJsonResume(json, { title: "Grace", templateId: "corporate" });

    expect(document.name).toBe("Grace Hopper");
    expect(document.headline).toBe("Computer Scientist");
    expect(document.templateId).toBe("corporate");
    expect(document.contact).toEqual([
      "grace@example.com",
      "555-0100",
      "New York, NY, US",
      "grace.example.com",
      "github.com/grace",
    ]);

    const byType = new Map(document.sections.map((section) => [section.type, section]));
    expect(byType.get("SUMMARY")?.blocks[0]).toEqual({ kind: "text", text: "Compiler pioneer." });
    expect(byType.get("EXPERIENCE")?.blocks[0]).toMatchObject({
      kind: "entries",
      entries: [
        {
          title: "Rear Admiral",
          subtitle: "US Navy",
          period: "Jan 1944 — Dec 1986",
          description: "Led computing research.\n- Built the first compiler",
        },
      ],
    });
    expect(byType.get("EDUCATION")?.blocks[0]).toMatchObject({
      kind: "entries",
      entries: [{ title: "PhD in Mathematics", subtitle: "Yale", period: "1934" }],
    });
    expect(byType.get("SKILLS")?.blocks[0]).toEqual({
      kind: "list",
      items: ["Compilers: COBOL, FLOW-MATIC", "Leadership"],
    });
    expect(byType.get("PROJECTS")?.blocks).toBeDefined();
    expect(byType.get("CERTIFICATIONS")?.blocks[0]).toMatchObject({ kind: "list" });
    expect(byType.get("INTERESTS")?.blocks[0]).toMatchObject({ kind: "list" });
    expect(byType.get("REFERENCES")?.blocks[0]).toMatchObject({ kind: "entries" });
  });

  it("is deterministic and parseable from text", () => {
    const first = normalizeJsonResume(json);
    const second = normalizeJsonResume(parseJsonResume(JSON.stringify(json)));
    expect(JSON.stringify(first)).toBe(JSON.stringify(second));
  });

  it("rejects non-object JSON", () => {
    expect(() => parseJsonResume("[]")).toThrow(/must be an object/);
    expect(() => parseJsonResume('"text"')).toThrow(/must be an object/);
  });
});

describe("jsonResumeToRecord round trip", () => {
  it("preserves name, sections and entries through JSON Resume", () => {
    const json = appResumeToJsonResume(appResume);
    const record = jsonResumeToRecord(json, { id: "roundtrip", templateId: "minimal" });
    const document = normalizeResume({ ...record, ...{} });

    expect(record.title).toBe("Ada Lovelace — Resume");
    expect(record.templateId).toBe("minimal");
    expect(document.name).toBe("Ada Lovelace");
    expect(document.headline).toBe("Analytical Engine Programmer");

    const experience = document.sections.find((section) => section.type === "EXPERIENCE");
    expect(experience?.blocks[0]).toMatchObject({
      kind: "entries",
      entries: [{ title: "Mathematician", subtitle: "Analytical Engine Project" }],
    });

    const experienceRecord = record.sections.find((section) => section.type === "EXPERIENCE");
    expect(experienceRecord?.content.entries).toHaveLength(1);
    expect(experienceRecord?.id).toBe("roundtrip-1");
  });

  it("keeps both entries and keyword lists on import", () => {
    const record = jsonResumeToRecord({
      basics: { name: "Ada" },
      projects: [{ name: "Engine", description: "Notes.", keywords: ["Math", "Logic"] }],
    });

    const projects = record.sections.find((section) => section.type === "PROJECTS");
    expect(Array.isArray(projects?.content.entries)).toBe(true);
    expect(projects?.content.items).toEqual(["Math", "Logic"]);
  });
});
