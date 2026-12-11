import {
  humanizeSectionType,
  sanitizeText,
  splitLines,
  stripBullet,
  type ResumeBlock,
  type ResumeDocument,
  type ResumeEntry,
  type ResumeSectionModel,
} from "./model";
import type { ResumeSectionData, ResumeWithSections, SectionType } from "./records";
import { DEFAULT_TEMPLATE_ID } from "./templates";

/**
 * JSON Resume (https://jsonresume.org/schema) types and adapters.
 *
 * This is the portable interchange format for the engine: it is schema-based,
 * plain JSON, and independent of any UI. Fields prefixed with `x_` are our
 * small, documented extensions used to preserve information the schema has no
 * slot for (for example a free-text date period like "Mar 2022 — Present").
 */

export interface JsonResumeLocation {
  address?: string;
  postalCode?: string;
  city?: string;
  countryCode?: string;
  region?: string;
}

export interface JsonResumeProfile {
  network?: string;
  username?: string;
  url?: string;
}

export interface JsonResumeBasics {
  name?: string;
  label?: string;
  image?: string;
  email?: string;
  phone?: string;
  url?: string;
  summary?: string;
  location?: JsonResumeLocation;
  profiles?: JsonResumeProfile[];
}

export interface JsonResumeWork {
  name?: string;
  position?: string;
  url?: string;
  startDate?: string;
  endDate?: string;
  summary?: string;
  highlights?: string[];
  /** Extension: human-readable period when dates are not ISO-formatted. */
  x_period?: string;
}

export interface JsonResumeVolunteer {
  organization?: string;
  position?: string;
  url?: string;
  startDate?: string;
  endDate?: string;
  summary?: string;
  highlights?: string[];
  x_period?: string;
}

export interface JsonResumeEducation {
  institution?: string;
  url?: string;
  area?: string;
  studyType?: string;
  startDate?: string;
  endDate?: string;
  score?: string;
  courses?: string[];
  x_period?: string;
}

export interface JsonResumeAward {
  title?: string;
  date?: string;
  awarder?: string;
  summary?: string;
}

export interface JsonResumeCertificate {
  name?: string;
  date?: string;
  issuer?: string;
  url?: string;
}

export interface JsonResumePublication {
  name?: string;
  publisher?: string;
  releaseDate?: string;
  url?: string;
  summary?: string;
}

export interface JsonResumeSkill {
  name?: string;
  level?: string;
  keywords?: string[];
}

export interface JsonResumeLanguage {
  language?: string;
  fluency?: string;
}

export interface JsonResumeInterest {
  name?: string;
  keywords?: string[];
}

export interface JsonResumeReference {
  name?: string;
  reference?: string;
}

export interface JsonResumeProject {
  name?: string;
  description?: string;
  highlights?: string[];
  keywords?: string[];
  startDate?: string;
  endDate?: string;
  url?: string;
  roles?: string[];
  entity?: string;
  type?: string;
  x_period?: string;
}

export interface JsonResumeMeta {
  canonical?: string;
  version?: string;
  lastModified?: string;
  /** Extension: document title used for export filenames. */
  x_title?: string;
  /**
   * Extension: sections with no JSON Resume equivalent, kept verbatim so a
   * round-trip through JSON Resume never silently drops custom content.
   */
  x_sections?: Array<{ type: string; title: string | null; content: Record<string, unknown> }>;
}

export interface JsonResume {
  $schema?: string;
  basics?: JsonResumeBasics;
  work?: JsonResumeWork[];
  volunteer?: JsonResumeVolunteer[];
  education?: JsonResumeEducation[];
  awards?: JsonResumeAward[];
  certificates?: JsonResumeCertificate[];
  publications?: JsonResumePublication[];
  skills?: JsonResumeSkill[];
  languages?: JsonResumeLanguage[];
  interests?: JsonResumeInterest[];
  references?: JsonResumeReference[];
  projects?: JsonResumeProject[];
  meta?: JsonResumeMeta;
}

export const JSON_RESUME_SCHEMA_URL = "https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Formats `YYYY`, `YYYY-MM` or `YYYY-MM-DD` for display; leaves other text as-is. */
export function formatJsonDate(value: string | undefined): string {
  const text = sanitizeText(value);
  if (!text) return "";
  const match = text.match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/);
  if (!match) return text;
  const [, year, month] = match;
  const index = month ? Number(month) - 1 : -1;
  return index >= 0 && index < 12 ? `${MONTHS[index]} ${year}` : year;
}

export function jsonDateRange(startDate?: string, endDate?: string, fallback?: string): string {
  const start = formatJsonDate(startDate);
  const end = formatJsonDate(endDate);
  if (!start && !end) return sanitizeText(fallback);
  if (start && end) return `${start} — ${end}`;
  return start ? `${start} — Present` : end;
}

function sectionsByType(resume: Pick<ResumeWithSections, "sections">) {
  const map = new Map<SectionType, ResumeSectionData>();
  for (const section of resume.sections) map.set(section.type, section);
  return map;
}

function sectionText(section: ResumeSectionData | undefined): string {
  if (!section) return "";
  const content = section.content ?? {};
  return sanitizeText(content.text);
}

function sectionItems(section: ResumeSectionData | undefined): string[] {
  if (!section) return [];
  const items = section.content?.items;
  if (!Array.isArray(items)) return [];
  return items.map((item) => sanitizeText(item)).filter(Boolean);
}

interface SourceEntry {
  title: string;
  subtitle: string;
  period: string;
  description: string;
}

function sectionEntries(section: ResumeSectionData | undefined): SourceEntry[] {
  const entries = section?.content?.entries;
  if (!Array.isArray(entries)) return [];
  return entries
    .map((value) => (value && typeof value === "object" ? (value as Record<string, unknown>) : null))
    .filter((value): value is Record<string, unknown> => value !== null)
    .map((record) => ({
      title: sanitizeText(record.title ?? record.role ?? record.name ?? record.degree),
      subtitle: sanitizeText(
        record.subtitle ?? record.organization ?? record.company ?? record.institution ?? record.issuer
      ),
      period: sanitizeText(record.period ?? record.date ?? record.dates ?? record.year),
      description: sanitizeText(record.description ?? record.summary ?? record.details ?? record.text),
    }))
    .filter((entry) => entry.title || entry.subtitle || entry.description);
}

function splitDescription(description: string): { summary: string; highlights: string[] } {
  const highlights: string[] = [];
  const plain: string[] = [];
  for (const line of splitLines(description)) {
    const { text, bullet } = stripBullet(line);
    if (!text) continue;
    if (bullet) highlights.push(text);
    else plain.push(text);
  }
  return { summary: plain.join("\n"), highlights };
}

function isoDates(period: string): { startDate?: string; endDate?: string } {
  const matches = period.match(/\b\d{4}(?:-\d{2})?(?:-\d{2})?\b/g) ?? [];
  const [startDate, endDate] = matches;
  return { startDate, endDate };
}

function unique(values: Array<string | undefined>): string[] {
  const result: string[] = [];
  for (const value of values) {
    const text = sanitizeText(value);
    if (text && !result.includes(text)) result.push(text);
  }
  return result;
}

/**
 * Converts the demo's editable record into a JSON Resume document.
 *
 * Unknown/custom sections without a JSON Resume equivalent are kept as
 * `x_sections` on the meta object so nothing is silently dropped.
 */
export function appResumeToJsonResume(resume: Pick<ResumeWithSections, "title" | "templateId" | "data" | "sections">): JsonResume {
  const data = resume.data ?? {};
  const byType = sectionsByType(resume);
  const text = (key: string) => sanitizeText(data[key]);
  const summary = sectionText(byType.get("SUMMARY")) || text("summary");

  const profiles: JsonResumeProfile[] = [];
  for (const [network, key] of [
    ["LinkedIn", "linkedin"],
    ["GitHub", "github"],
  ] as const) {
    const url = text(key);
    if (url) profiles.push({ network, url });
  }

  const location: JsonResumeLocation = {};
  const locationText = text("location");
  if (locationText) location.address = locationText;

  const work = sectionEntries(byType.get("EXPERIENCE")).map((entry) => {
    const { summary: body, highlights } = splitDescription(entry.description);
    return {
      name: entry.subtitle || undefined,
      position: entry.title || undefined,
      ...isoDates(entry.period),
      x_period: entry.period || undefined,
      summary: body || undefined,
      highlights: highlights.length > 0 ? highlights : undefined,
    } satisfies JsonResumeWork;
  });

  const education = sectionEntries(byType.get("EDUCATION")).map((entry) => {
    const { summary: body, highlights } = splitDescription(entry.description);
    return {
      institution: entry.subtitle || undefined,
      area: entry.title || undefined,
      ...isoDates(entry.period),
      x_period: entry.period || undefined,
      score: body || undefined,
      courses: highlights.length > 0 ? highlights : undefined,
    } satisfies JsonResumeEducation;
  });

  const projectEntries = sectionEntries(byType.get("PROJECTS"));
  const projectItems = sectionItems(byType.get("PROJECTS"));
  const projects: JsonResumeProject[] = projectEntries.map((entry) => {
    const { summary: body, highlights } = splitDescription(entry.description);
    return {
      name: entry.title || undefined,
      description: body || undefined,
      highlights: highlights.length > 0 ? highlights : undefined,
      ...isoDates(entry.period),
      x_period: entry.period || undefined,
      entity: entry.subtitle || undefined,
    } satisfies JsonResumeProject;
  });
  if (projectItems.length > 0) {
    projects.push({ name: "Projects", keywords: projectItems });
  }

  const skills = sectionItems(byType.get("SKILLS")).map((item) => ({ name: item }));
  const languages = sectionItems(byType.get("LANGUAGES")).map((item) => {
    const match = item.match(/^(.*?)\s*\((.*)\)$/);
    return match ? { language: match[1].trim(), fluency: match[2].trim() } : { language: item };
  });
  const interests = sectionItems(byType.get("INTERESTS")).map((item) => ({ name: item }));
  const certificates = sectionItems(byType.get("CERTIFICATIONS")).map((item) => ({ name: item }));
  const awards = sectionItems(byType.get("AWARDS")).map((item) => ({ title: item }));
  const references = sectionEntries(byType.get("REFERENCES")).map((entry) => ({
    name: entry.title || undefined,
    reference: entry.description || undefined,
  }));

  const knownTypes = new Set<SectionType>([
    "PERSONAL_INFO",
    "SUMMARY",
    "EXPERIENCE",
    "EDUCATION",
    "SKILLS",
    "LANGUAGES",
    "PROJECTS",
    "CERTIFICATIONS",
    "AWARDS",
    "INTERESTS",
    "REFERENCES",
  ]);
  const customSections = resume.sections
    .filter((section) => !knownTypes.has(section.type))
    .map((section) => ({ type: section.type, title: section.title, content: section.content }));

  const json: JsonResume = {
    $schema: JSON_RESUME_SCHEMA_URL,
    basics: {
      name: text("fullName") || sanitizeText(resume.title) || undefined,
      label: text("headline") || text("jobTitle") || undefined,
      email: text("email") || undefined,
      phone: text("phone") || undefined,
      url: text("website") || undefined,
      summary: summary || undefined,
      location: Object.keys(location).length > 0 ? location : undefined,
      profiles: profiles.length > 0 ? profiles : undefined,
    },
    work: work.length > 0 ? work : undefined,
    education: education.length > 0 ? education : undefined,
    projects: projects.length > 0 ? projects : undefined,
    skills: skills.length > 0 ? skills : undefined,
    languages: languages.length > 0 ? languages : undefined,
    interests: interests.length > 0 ? interests : undefined,
    certificates: certificates.length > 0 ? certificates : undefined,
    awards: awards.length > 0 ? awards : undefined,
    references: references.length > 0 ? references : undefined,
    meta: {
      version: "v1.0.0",
      x_title: sanitizeText(resume.title) || undefined,
      ...(customSections.length > 0 ? { x_sections: customSections } : {}),
    },
  };

  return json;
}

function entryBlocks(entries: ResumeEntry[]): ResumeBlock[] {
  return entries.length > 0 ? [{ kind: "entries", entries }] : [];
}

function listBlock(items: string[]): ResumeBlock[] {
  return items.length > 0 ? [{ kind: "list", items }] : [];
}

function textBlock(text: string): ResumeBlock[] {
  return text ? [{ kind: "text", text }] : [];
}

function section(type: SectionType, blocks: ResumeBlock[], title?: string): ResumeSectionModel {
  return {
    id: `json-${type.toLowerCase()}`,
    type,
    title: sanitizeText(title) || humanizeSectionType(type),
    blocks,
  };
}

function withHighlights(summary: string | undefined, highlights: string[] | undefined): string {
  const lines = [...splitLines(summary)];
  for (const highlight of highlights ?? []) {
    const text = sanitizeText(highlight);
    if (text) lines.push(`- ${text}`);
  }
  return lines.join("\n");
}

function locationText(location: JsonResumeLocation | undefined): string {
  if (!location) return "";
  return unique([location.city, location.region, location.address, location.postalCode, location.countryCode])
    .map(sanitizeText)
    .filter(Boolean)
    .join(", ");
}

/**
 * Normalizes JSON Resume into the renderer-agnostic document used by all
 * exporters. Deterministic: output depends only on the input object.
 */
export function normalizeJsonResume(
  resume: JsonResume,
  options: { title?: string; templateId?: string } = {}
): ResumeDocument {
  const basics = resume.basics ?? {};
  const name = sanitizeText(basics.name) || sanitizeText(options.title) || "Untitled Resume";

  const contact = unique([
    sanitizeText(basics.email),
    sanitizeText(basics.phone),
    locationText(basics.location),
    sanitizeText(basics.url),
    ...(basics.profiles ?? []).map((profile) => sanitizeText(profile.url)),
  ]).filter(Boolean);

  const sections: ResumeSectionModel[] = [];

  if (sanitizeText(basics.summary)) {
    sections.push(section("SUMMARY", textBlock(sanitizeText(basics.summary))));
  }

  const work: ResumeEntry[] = (resume.work ?? []).map((item) => ({
    title: sanitizeText(item.position),
    subtitle: sanitizeText(item.name),
    period: jsonDateRange(item.startDate, item.endDate, item.x_period),
    description: withHighlights(item.summary, item.highlights),
  }));
  if (work.some((entry) => entry.title || entry.subtitle)) sections.push(section("EXPERIENCE", entryBlocks(work)));

  const education: ResumeEntry[] = (resume.education ?? []).map((item) => {
    const study = [sanitizeText(item.studyType), sanitizeText(item.area)].filter(Boolean).join(" in ");
    return {
      title: study || sanitizeText(item.area),
      subtitle: sanitizeText(item.institution),
      period: jsonDateRange(item.startDate, item.endDate, item.x_period),
      description: withHighlights(sanitizeText(item.score), item.courses),
    };
  });
  if (education.some((entry) => entry.title || entry.subtitle)) sections.push(section("EDUCATION", entryBlocks(education)));

  const skillItems = unique(
    (resume.skills ?? []).flatMap((skill) => {
      const name = sanitizeText(skill.name);
      const keywords = (skill.keywords ?? []).map(sanitizeText).filter(Boolean);
      return name && keywords.length > 0 ? [`${name}: ${keywords.join(", ")}`] : [name || keywords.join(", ")];
    })
  ).filter(Boolean);
  sections.push(...(skillItems.length > 0 ? [section("SKILLS", listBlock(skillItems))] : []));

  const languageItems = (resume.languages ?? [])
    .map((item) => {
      const language = sanitizeText(item.language);
      const fluency = sanitizeText(item.fluency);
      return language ? (fluency ? `${language} (${fluency})` : language) : "";
    })
    .filter(Boolean);
  sections.push(...(languageItems.length > 0 ? [section("LANGUAGES", listBlock(languageItems))] : []));

  const projectEntries: ResumeEntry[] = (resume.projects ?? []).map((item) => ({
    title: sanitizeText(item.name),
    subtitle: sanitizeText(item.entity) || (item.roles ?? []).map(sanitizeText).filter(Boolean).join(", "),
    period: jsonDateRange(item.startDate, item.endDate, item.x_period),
    description: withHighlights(item.description, item.highlights),
  }));
  const projectKeywords = unique((resume.projects ?? []).flatMap((item) => (item.keywords ?? []).map(sanitizeText)));
  const projectBlocks: ResumeBlock[] = [...entryBlocks(projectEntries), ...listBlock(projectKeywords)];
  sections.push(...(projectBlocks.length > 0 ? [section("PROJECTS", projectBlocks)] : []));

  const certificateItems = unique(
    (resume.certificates ?? []).map((item) => {
      const name = sanitizeText(item.name);
      const issuer = sanitizeText(item.issuer);
      return name ? (issuer ? `${name} — ${issuer}` : name) : "";
    })
  ).filter(Boolean);
  sections.push(...(certificateItems.length > 0 ? [section("CERTIFICATIONS", listBlock(certificateItems))] : []));

  const awardItems = unique(
    (resume.awards ?? []).map((item) => {
      const title = sanitizeText(item.title);
      const awarder = sanitizeText(item.awarder);
      return title ? (awarder ? `${title} — ${awarder}` : title) : "";
    })
  ).filter(Boolean);
  sections.push(...(awardItems.length > 0 ? [section("AWARDS", listBlock(awardItems))] : []));

  const volunteer: ResumeEntry[] = (resume.volunteer ?? []).map((item) => ({
    title: sanitizeText(item.position),
    subtitle: sanitizeText(item.organization),
    period: jsonDateRange(item.startDate, item.endDate, item.x_period),
    description: withHighlights(item.summary, item.highlights),
  }));
  if (volunteer.some((entry) => entry.title || entry.subtitle)) {
    sections.push(section("EXPERIENCE", entryBlocks(volunteer), "Volunteer Experience"));
  }

  const publicationItems = unique(
    (resume.publications ?? []).map((item) => {
      const name = sanitizeText(item.name);
      const publisher = sanitizeText(item.publisher);
      return name ? (publisher ? `${name} — ${publisher}` : name) : "";
    })
  ).filter(Boolean);
  if (publicationItems.length > 0) sections.push(section("PROJECTS", listBlock(publicationItems), "Publications"));

  const interestItems = unique(
    (resume.interests ?? []).flatMap((item) => {
      const name = sanitizeText(item.name);
      const keywords = (item.keywords ?? []).map(sanitizeText).filter(Boolean);
      return name ? [keywords.length > 0 ? `${name}: ${keywords.join(", ")}` : name] : keywords;
    })
  ).filter(Boolean);
  sections.push(...(interestItems.length > 0 ? [section("INTERESTS", listBlock(interestItems))] : []));

  const referenceEntries: ResumeEntry[] = (resume.references ?? []).map((item) => ({
    title: sanitizeText(item.name),
    subtitle: "",
    period: "",
    description: sanitizeText(item.reference),
  }));
  if (referenceEntries.some((entry) => entry.title || entry.description)) {
    sections.push(section("REFERENCES", entryBlocks(referenceEntries)));
  }

  return {
    title: sanitizeText(options.title) || sanitizeText(resume.meta?.x_title) || name,
    name,
    headline: sanitizeText(basics.label),
    contact,
    sections,
    templateId: sanitizeText(options.templateId) || DEFAULT_TEMPLATE_ID,
  };
}

/** Convenience: parse and normalize in one step. */
export function parseJsonResume(text: string): JsonResume {
  const value = JSON.parse(text) as unknown;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("JSON Resume must be an object");
  }
  return value as JsonResume;
}

/** Builds the editable record shape (e.g. for importing into the demo editor). */
export function jsonResumeToRecord(
  resume: JsonResume,
  options: { id?: string; templateId?: string } = {}
): Pick<ResumeWithSections, "title" | "templateId" | "data" | "sections"> {
  const document = normalizeJsonResume(resume, { templateId: options.templateId });
  const sections: ResumeSectionData[] = document.sections.map((item, index) => {
    // A section can legitimately hold both entries and a keyword list (for
    // example projects); merge every block so nothing is dropped on import.
    const entries = item.blocks.flatMap((block) => (block.kind === "entries" ? block.entries : []));
    const items = item.blocks.flatMap((block) => (block.kind === "list" ? block.items : []));
    const text = item.blocks
      .flatMap((block) => (block.kind === "text" ? [block.text] : []))
      .join("\n\n");
    const content: Record<string, unknown> = {};
    if (entries.length > 0) content.entries = entries;
    if (items.length > 0) content.items = items;
    if (text) content.text = text;

    return {
      id: `${options.id ?? "imported"}-${index}`,
      type: item.type,
      title: item.title,
      order: index,
      content,
    };
  });

  return {
    title: document.title,
    templateId: document.templateId,
    data: {
      fullName: document.name,
      headline: document.headline,
      summary: sanitizeText(resume.basics?.summary),
    },
    sections,
  };
}
