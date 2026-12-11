/**
 * Resume record types are defined once, in the portable engine, and re-exported
 * here so the application has a single stable import surface.
 */
export type {
  ResumeSectionData,
  ResumeStatus,
  ResumeWithSections,
  SectionType,
} from "@zkr/resume-engine/records";
