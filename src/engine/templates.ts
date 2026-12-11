/**
 * Visual definitions for the six resume templates.
 *
 * These values drive every renderer — the on-screen preview, the PDF and the
 * DOCX — so choosing a template actually changes the output instead of only
 * storing an id. Measurements are in PDF points (1/72 inch).
 */

export type TemplateLayout = "band" | "sidebar" | "centered" | "classic" | "dense" | "minimal";
export type TemplateFont = "sans" | "serif";
export type HeadingRule = "none" | "full" | "short" | "accent";

export interface TemplateTheme {
  id: string;
  layout: TemplateLayout;
  font: TemplateFont;
  accent: string;
  sidebarBg: string;
  sidebarText: string;
  headerAlign: "left" | "center";
  headingAlign: "left" | "center";
  uppercaseHeadings: boolean;
  accentHeadings: boolean;
  headingRule: HeadingRule;
  /** Letter spacing in points. */
  letterSpacing: number;
  margins: { top: number; bottom: number; left: number; right: number };
  nameSize: number;
  headlineSize: number;
  bodySize: number;
  /** Multiplier applied to the body size for line height. */
  lineHeight: number;
  sectionGap: number;
  entryGap: number;
  sidebarWidth: number;
  bullet: string;
}

const BASE: Omit<TemplateTheme, "id" | "layout" | "font" | "accent" | "sidebarBg" | "headerAlign"> = {
  sidebarText: "#ffffff",
  headingAlign: "left",
  uppercaseHeadings: true,
  accentHeadings: false,
  headingRule: "none",
  letterSpacing: 0,
  margins: { top: 54, bottom: 54, left: 54, right: 54 },
  nameSize: 22,
  headlineSize: 10.5,
  bodySize: 10,
  lineHeight: 1.38,
  sectionGap: 14,
  entryGap: 7,
  sidebarWidth: 190,
  bullet: "•",
};

export const TEMPLATE_THEMES: Record<string, TemplateTheme> = {
  modern: {
    ...BASE,
    id: "modern",
    layout: "band",
    font: "sans",
    accent: "#2563eb",
    sidebarBg: "#2563eb",
    headerAlign: "left",
    accentHeadings: true,
    headingRule: "short",
    nameSize: 25,
    headlineSize: 10.5,
    bodySize: 10,
    sectionGap: 15,
  },
  corporate: {
    ...BASE,
    id: "corporate",
    layout: "classic",
    font: "serif",
    accent: "#1e293b",
    sidebarBg: "#1e293b",
    headerAlign: "left",
    uppercaseHeadings: true,
    accentHeadings: false,
    headingRule: "full",
    letterSpacing: 0.4,
    margins: { top: 48, bottom: 48, left: 48, right: 48 },
    nameSize: 20,
    bodySize: 9.8,
    lineHeight: 1.32,
    sectionGap: 12,
    entryGap: 6,
  },
  elegant: {
    ...BASE,
    id: "elegant",
    layout: "centered",
    font: "serif",
    accent: "#9f1239",
    sidebarBg: "#9f1239",
    headerAlign: "center",
    headingAlign: "center",
    uppercaseHeadings: true,
    accentHeadings: true,
    headingRule: "short",
    letterSpacing: 1.6,
    margins: { top: 58, bottom: 58, left: 62, right: 62 },
    nameSize: 23,
    headlineSize: 10.5,
    bodySize: 10.2,
    lineHeight: 1.42,
    sectionGap: 17,
    entryGap: 8,
  },
  creative: {
    ...BASE,
    id: "creative",
    layout: "sidebar",
    font: "sans",
    accent: "#a21caf",
    sidebarBg: "#a21caf",
    headerAlign: "left",
    accentHeadings: true,
    headingRule: "none",
    margins: { top: 44, bottom: 48, left: 30, right: 42 },
    nameSize: 22,
    headlineSize: 10,
    bodySize: 9.8,
    lineHeight: 1.36,
    sectionGap: 14,
    entryGap: 7,
    sidebarWidth: 186,
    bullet: "•",
  },
  executive: {
    ...BASE,
    id: "executive",
    layout: "dense",
    font: "serif",
    accent: "#047857",
    sidebarBg: "#047857",
    headerAlign: "left",
    uppercaseHeadings: true,
    accentHeadings: true,
    headingRule: "accent",
    letterSpacing: 1.1,
    margins: { top: 46, bottom: 46, left: 54, right: 54 },
    nameSize: 21,
    headlineSize: 10,
    bodySize: 9.8,
    lineHeight: 1.3,
    sectionGap: 11,
    entryGap: 5,
  },
  minimal: {
    ...BASE,
    id: "minimal",
    layout: "minimal",
    font: "sans",
    accent: "#475569",
    sidebarBg: "#475569",
    headerAlign: "left",
    uppercaseHeadings: false,
    accentHeadings: false,
    headingRule: "none",
    letterSpacing: 0,
    margins: { top: 66, bottom: 60, left: 66, right: 66 },
    nameSize: 23,
    headlineSize: 10.5,
    bodySize: 10.4,
    lineHeight: 1.55,
    sectionGap: 20,
    entryGap: 9,
    bullet: "–",
  },
};

export const DEFAULT_TEMPLATE_ID = "modern";

export const TEMPLATE_IDS = Object.keys(TEMPLATE_THEMES);

export function isTemplateId(id: string | null | undefined): id is string {
  return Boolean(id && TEMPLATE_THEMES[id]);
}

export function getTemplateTheme(templateId: string | null | undefined): TemplateTheme {
  return (templateId && TEMPLATE_THEMES[templateId]) || TEMPLATE_THEMES[DEFAULT_TEMPLATE_ID];
}
