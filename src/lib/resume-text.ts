import { normalizeResume, splitLines } from "@/lib/resume-model";
import type { ResumeSectionData } from "@/types";

/**
 * Flattens a resume into clean plain text for the local writing tools
 * (scoring, keyword matching, cover-letter drafts). Uses the same normalized
 * document as the exporters, so tools never see raw JSON or field names.
 */
export function buildResumePlainText(data: Record<string, unknown>, sections: ResumeSectionData[]): string {
  const document = normalizeResume({ title: "", templateId: null, data, sections });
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
