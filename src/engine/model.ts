import type { ResumeSectionData, ResumeWithSections, SectionType } from "./records";
import { DEFAULT_TEMPLATE_ID } from "./templates";

/**
 * A renderer-agnostic view of a resume.
 *
 * The editor stores section content as loosely-typed records, which is fine for
 * form state but produces unusable exports when stringified directly. This
 * module normalizes that data once, so the preview, PDF and DOCX renderers all
 * work from the same structured document.
 */

export interface ResumeEntry {
  title: string;
  subtitle: string;
  period: string;
  description: string;
}

export type ResumeBlock =
  | { kind: "text"; text: string }
  | { kind: "list"; items: string[] }
  | { kind: "entries"; entries: ResumeEntry[] };

export interface ResumeSectionModel {
  id: string;
  type: SectionType;
  title: string;
  blocks: ResumeBlock[];
}

export interface ResumeDocument {
  /** Document title, used for the filename. */
  title: string;
  /** Person's display name. */
  name: string;
  headline: string;
  contact: string[];
  sections: ResumeSectionModel[];
  templateId: string;
}

const BULLET_PREFIXES = ["-", "–", "—", "•", "·", "*"];

/** Converts unknown input to display text without leaking `[object Object]`. */
export function toText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(toText).filter(Boolean).join(", ");
  if (typeof value === "object") {
    const record = value as Record<string, unknown>;
    // A single human-readable field is more useful than JSON in an export.
    for (const key of ["text", "name", "title", "label", "value"]) {
      if (typeof record[key] === "string" && record[key]) return record[key] as string;
    }
  }
  return "";
}

/**
 * Normalizes line endings, expands tabs and removes characters that cannot be
 * laid out (control characters, zero-width joiners). Whitespace inside a line
 * is collapsed so wrapping stays predictable.
 */
export function sanitizeText(value: unknown): string {
  return toText(value)
    .replace(/\r\n?/g, "\n")
    .replace(/\t/g, "    ")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\u00A0/g, " ")
    .split("\n")
    .map((line) => line.replace(/[ ]{2,}/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Splits text on real newlines, dropping empty entries. */
export function splitLines(value: unknown): string[] {
  return sanitizeText(value)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
}

/** Returns the text without a leading bullet marker, and whether one was present. */
export function stripBullet(line: string): { text: string; bullet: boolean } {
  const trimmed = line.trimStart();
  for (const prefix of BULLET_PREFIXES) {
    if (trimmed.startsWith(prefix)) {
      const rest = trimmed.slice(prefix.length);
      if (!rest || rest.startsWith(" ")) return { text: rest.trim(), bullet: true };
    }
  }
  return { text: trimmed, bullet: false };
}

export function humanizeKey(key: string): string {
  return key
    .replace(/[_-]+/g, " ")
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase());
}

export function humanizeSectionType(type: string): string {
  return type
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

const RTL_STRONG = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const STRONG_LETTER = /\p{L}/u;

/** True when the first strong character belongs to an RTL script. */
export function isRtlText(text: string): boolean {
  for (const char of text) {
    if (RTL_STRONG.test(char)) return true;
    if (STRONG_LETTER.test(char)) return false;
  }
  return false;
}

export function containsArabic(text: string): boolean {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
}

export function containsCjk(text: string): boolean {
  return /[\u2E80-\u2FDF\u3040-\u30FF\u3100-\u31BF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFF66-\uFF9F\uAC00-\uD7AF]/.test(
    text
  );
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function entryFromRecord(record: Record<string, unknown>): ResumeEntry {
  const title = toText(record.title ?? record.role ?? record.name ?? record.degree);
  const subtitle = toText(
    record.subtitle ?? record.organization ?? record.company ?? record.institution ?? record.issuer
  );
  const period = toText(record.period ?? record.date ?? record.dates ?? record.year);
  const description = sanitizeText(record.description ?? record.summary ?? record.details ?? record.text);
  return { title, subtitle, period, description };
}

function blocksForContent(content: Record<string, unknown>): ResumeBlock[] {
  const blocks: ResumeBlock[] = [];
  const consumed = new Set<string>();

  if (typeof content.text === "string" && sanitizeText(content.text)) {
    blocks.push({ kind: "text", text: sanitizeText(content.text) });
    consumed.add("text");
  }

  if (Array.isArray(content.items)) {
    const items = content.items.map(toText).map((item) => sanitizeText(item)).filter(Boolean);
    if (items.length > 0) blocks.push({ kind: "list", items });
    consumed.add("items");
  }

  if (Array.isArray(content.entries)) {
    const entries = content.entries
      .map(asRecord)
      .filter((entry): entry is Record<string, unknown> => entry !== null)
      .map(entryFromRecord)
      .filter((entry) => entry.title || entry.subtitle || entry.description);
    if (entries.length > 0) blocks.push({ kind: "entries", entries });
    consumed.add("entries");
  }

  // Unknown fields are rendered as readable "Label: value" lines instead of
  // raw JSON, so imported or legacy data still produces a usable document.
  for (const [key, value] of Object.entries(content)) {
    if (consumed.has(key)) continue;
    const text = sanitizeText(value);
    if (!text) continue;
    blocks.push({ kind: "text", text: `${humanizeKey(key)}: ${text}` });
  }

  return blocks;
}

export function normalizeResume(resume: Pick<ResumeWithSections, "title" | "templateId" | "data" | "sections">): ResumeDocument {
  const data = resume.data ?? {};
  const name = sanitizeText(data.fullName) || sanitizeText(resume.title) || "Untitled Resume";
  const headline = sanitizeText(data.headline ?? data.jobTitle ?? data.headlineTitle);

  const contact = [data.email, data.phone, data.location, data.website, data.linkedin, data.github]
    .map(toText)
    .map((value) => sanitizeText(value))
    .filter((value, index, all) => Boolean(value) && all.indexOf(value) === index);

  const sections = resume.sections
    .slice()
    .sort((a, b) => a.order - b.order)
    .map((section: ResumeSectionData): ResumeSectionModel => ({
      id: section.id,
      type: section.type,
      title: sanitizeText(section.title) || humanizeSectionType(section.type),
      blocks: blocksForContent(section.content ?? {}),
    }))
    .filter((section) => section.type !== "PERSONAL_INFO" && section.blocks.length > 0);

  return {
    title: sanitizeText(resume.title) || name,
    name,
    headline,
    contact,
    sections,
    templateId: resume.templateId ?? DEFAULT_TEMPLATE_ID,
  };
}

/** Section types that live in the narrow column of the sidebar template. */
export const SIDEBAR_SECTION_TYPES: SectionType[] = [
  "SKILLS",
  "LANGUAGES",
  "INTERESTS",
  "CERTIFICATIONS",
  "AWARDS",
];

export function splitSectionsForSidebar(document: ResumeDocument): {
  sidebar: ResumeSectionModel[];
  main: ResumeSectionModel[];
} {
  const sidebar = document.sections.filter((section) => SIDEBAR_SECTION_TYPES.includes(section.type));
  const main = document.sections.filter((section) => !SIDEBAR_SECTION_TYPES.includes(section.type));
  return { sidebar, main };
}
