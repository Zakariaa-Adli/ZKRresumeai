import { normalizeResume, splitLines, type ResumeDocument } from "./model";
import type { ResumeSectionData } from "./records";

/**
 * Flattens a normalized document into clean plain text for scoring, keyword
 * matching, cover-letter drafts and other writing tools.
 *
 * Both entry points below share the same traversal, so browser and Node callers
 * always see identical text for the same resume.
 */
export function documentToPlainText(document: ResumeDocument): string {
  const lines: string[] = [];

  lines.push(document.name);
  if (document.headline) lines.push(document.headline);
  if (document.contact.length > 0) lines.push(document.contact.join(" · "));

  for (const section of document.sections) {
    lines.push(`\n${section.title}`);
    for (const block of section.blocks) {
      if (block.kind === "text") {
        lines.push(...splitLines(block.text));
      } else if (block.kind === "list") {
        lines.push(block.items.join(", "));
      } else {
        for (const entry of block.entries) {
          lines.push([entry.title, entry.subtitle, entry.period].filter(Boolean).join(" — "));
          if (entry.description) lines.push(...splitLines(entry.description));
        }
      }
    }
  }

  return lines.join("\n").trim();
}

/** Convenience wrapper for callers that still hold the editable record shape. */
export function buildResumePlainText(data: Record<string, unknown>, sections: ResumeSectionData[]): string {
  return documentToPlainText(normalizeResume({ title: "", templateId: null, data, sections }));
}
