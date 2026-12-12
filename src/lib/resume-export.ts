import { buildResumeDocxBlob } from "@/lib/export/docx";
import { loadPdfFontBytes } from "@/lib/export/fonts";
import { buildResumePdf } from "@/lib/export/pdf";
import { containsCjk, normalizeResume } from "@/lib/resume-model";
import { appResumeToJsonResume } from "@zkr/resume-engine/json-resume";
import type { ResumeWithSections } from "@/types";

type ExportableResume = Pick<ResumeWithSections, "title" | "templateId" | "data" | "sections">;

export type ExportFormat = "PDF" | "DOCX" | "JSON";

export interface ExportResult {
  /** Non-fatal problems, e.g. characters the PDF engine could not render. */
  warnings: string[];
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .trim()
      .replace(/[^\p{L}\p{N}]+/gu, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 80) || "resume"
  );
}

function triggerDownload(blob: Blob, filename: string) {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

/**
 * JSON exports use the portable JSON Resume schema, not the editor's internal
 * record shape, so downloads can be consumed by other tools and the CLI.
 */
export function buildResumeJsonText(resume: ExportableResume): string {
  return `${JSON.stringify(appResumeToJsonResume(resume), null, 2)}\n`;
}

function buildResumeJsonBlob(resume: ExportableResume): Blob {
  return new Blob([buildResumeJsonText(resume)], { type: "application/json" });
}

/** Builds the requested export entirely in the browser and triggers a download. */
export async function exportResume(resume: ExportableResume, format: ExportFormat): Promise<ExportResult> {
  const filename = slugify(resume.title);
  const document = normalizeResume(resume);

  if (format === "JSON") {
    triggerDownload(buildResumeJsonBlob(resume), `${filename}.json`);
    return { warnings: [] };
  }

  if (format === "PDF") {
    const needsCjk = containsCjk(JSON.stringify(resume));
    const fontBytes = await loadPdfFontBytes({ cjk: needsCjk });
    const { bytes, warnings } = await buildResumePdf(document, fontBytes);
    triggerDownload(new Blob([new Uint8Array(bytes)], { type: "application/pdf" }), `${filename}.pdf`);
    return { warnings };
  }

  const blob = await buildResumeDocxBlob(document);
  triggerDownload(
    blob,
    `${filename}.docx`
  );
  return { warnings: [] };
}
