/**
 * Portable resume record types.
 *
 * These describe the editable record shape the demo editor stores (and the
 * shape the legacy API used). They live in the engine so the engine never has
 * to import from the Next.js application. The app re-exports them from
 * `src/types` to keep a single import surface.
 */

export type SectionType =
  | "PERSONAL_INFO"
  | "SUMMARY"
  | "EXPERIENCE"
  | "EDUCATION"
  | "SKILLS"
  | "LANGUAGES"
  | "PROJECTS"
  | "CERTIFICATIONS"
  | "AWARDS"
  | "INTERESTS"
  | "REFERENCES";

export type ResumeStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";

export interface ResumeSectionData {
  id: string;
  type: SectionType;
  title: string | null;
  content: Record<string, unknown>;
  order: number;
}

export interface ResumeWithSections {
  id: string;
  title: string;
  templateId: string | null;
  status: ResumeStatus;
  isFavorite: boolean;
  data: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  sections: ResumeSectionData[];
}
