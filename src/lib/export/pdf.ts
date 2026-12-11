import { PDFDocument, PDFFont, PDFPage, rgb, type RGB } from "pdf-lib";
import {
  containsCjk,
  isRtlText,
  splitLines,
  stripBullet,
  type ResumeDocument,
  type ResumeEntry,
  type ResumeSectionModel,
} from "@/lib/resume-model";
import { getTemplateTheme, type TemplateTheme } from "@/lib/template-theme";
import { scriptOf, toVisualRuns } from "@/lib/text/bidi";
import { covers, embedFonts, type PdfFontBytes } from "@/lib/export/fonts";

const PAGE_WIDTH = 612;
const PAGE_HEIGHT = 792;
const BODY_COLOR = "#111827";
const MUTED_COLOR = "#6b7280";

export interface PdfBuildResult {
  bytes: Uint8Array;
  warnings: string[];
}

interface Token {
  text: string;
  font: PDFFont;
}

interface TextOptions {
  size: number;
  bold?: boolean;
  color?: string;
  spacing?: number;
  align?: "left" | "center" | "right";
}

interface Column {
  x: number;
  y: number;
  width: number;
  page: PDFPage;
}

function hexToRgb(hex: string): RGB {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? value.split("").map((c) => c + c).join("") : value;
  const number = Number.parseInt(full, 16);
  return rgb(((number >> 16) & 255) / 255, ((number >> 8) & 255) / 255, (number & 255) / 255);
}

/**
 * Creates a PDF document from the normalized resume. Rendering is deterministic
 * (fixed timestamps), which keeps exports reproducible and testable.
 */
export async function buildResumePdf(
  document: ResumeDocument,
  fontBytes: PdfFontBytes
): Promise<PdfBuildResult> {
  const theme = getTemplateTheme(document.templateId);
  const needsCjk = containsCjk(
    [document.name, document.headline, ...document.contact, ...collectText(document.sections)].join(" ")
  );

  const pdf = await PDFDocument.create();
  pdf.setTitle(document.name);
  pdf.setAuthor(document.name);
  pdf.setSubject(document.headline || "Resume");
  pdf.setCreator("ZKR Resume");
  pdf.setProducer("ZKR Resume");
  const timestamp = new Date(0);
  pdf.setCreationDate(timestamp);
  pdf.setModificationDate(timestamp);
  pdf.setLanguage(isRtlText(document.name) ? "ar" : "en");

  const fonts = await embedFonts(pdf, needsCjk ? fontBytes : { ...fontBytes, cjk: undefined });
  const warnings = new Set<string>();
  const isSidebar = theme.layout === "sidebar";
  const sidebarWidth = isSidebar ? theme.sidebarWidth : 0;

  const mainX = isSidebar ? sidebarWidth + 22 : theme.margins.left;
  const mainWidth = PAGE_WIDTH - theme.margins.right - mainX;

  const addPage = (): PDFPage => {
    const page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    if (isSidebar) {
      page.drawRectangle({
        x: 0,
        y: 0,
        width: sidebarWidth,
        height: PAGE_HEIGHT,
        color: hexToRgb(theme.sidebarBg),
      });
    }
    return page;
  };

  const contentTop = isSidebar ? PAGE_HEIGHT - theme.margins.top : PAGE_HEIGHT;

  const resolveFont = (codePoint: number, bold: boolean): PDFFont | undefined => {
    const primary = theme.font === "serif" ? (bold ? fonts.serifBold : fonts.serif) : bold ? fonts.sansBold : fonts.sans;
    const script = scriptOf(String.fromCodePoint(codePoint));

    if (script === "arabic") return bold ? fonts.arabicBold : fonts.arabic;
    if (script === "hebrew") return fonts.hebrew;
    if (script === "cjk") return fonts.cjk;
    if (covers(fonts, primary, codePoint)) return primary;
    if (covers(fonts, fonts.sans, codePoint)) return fonts.sans;
    if (covers(fonts, fonts.arabic, codePoint)) return fonts.arabic;
    if (covers(fonts, fonts.cjk, codePoint)) return fonts.cjk;
    if (covers(fonts, fonts.hebrew, codePoint)) return fonts.hebrew;
    return undefined;
  };

  const tokensFor = (text: string, bold: boolean): Token[] => {
    const tokens: Token[] = [];
    // Bidi + Arabic shaping happen here, so every token stream is in visual
    // order and can be drawn left to right.
    for (const run of toVisualRuns(text)) {
      for (const char of run.text) {
        const codePoint = char.codePointAt(0);
        if (codePoint === undefined) continue;
        let font = resolveFont(codePoint, bold);
        let glyph = char;
        if (!font) {
          warnings.add(char);
          const hasReplacement = covers(fonts, fonts.sans, 0xfffd);
          glyph = hasReplacement ? "\uFFFD" : "?";
          font = fonts.sans;
        }
        const last = tokens[tokens.length - 1];
        if (last && last.font === font) last.text += glyph;
        else tokens.push({ text: glyph, font });
      }
    }
    return tokens;
  };

  const measure = (tokens: Token[], size: number, spacing = 0): number => {
    let width = 0;
    let count = 0;
    for (const token of tokens) {
      for (const char of token.text) {
        width += token.font.widthOfTextAtSize(char, size);
        count += 1;
      }
    }
    return width + spacing * Math.max(0, count - 1);
  };

  const drawTokens = (
    page: PDFPage,
    tokens: Token[],
    x: number,
    y: number,
    size: number,
    color: string,
    spacing = 0
  ) => {
    const tint = hexToRgb(color);
    let cursor = x;
    for (const token of tokens) {
      for (const char of token.text) {
        page.drawText(char, { x: cursor, y, size, font: token.font, color: tint });
        cursor += token.font.widthOfTextAtSize(char, size) + spacing;
      }
    }
  };

  let currentPage = addPage();
  let mainColumn: Column = { x: mainX, y: contentTop, width: mainWidth, page: currentPage };
  // Tracks where the sidebar header ends so sidebar sections start below it.
  let sidebarBottom = PAGE_HEIGHT - theme.margins.top;

  const newPage = (column: Column) => {
    column.page = addPage();
    column.y = PAGE_HEIGHT - theme.margins.top;
    if (column.x > 0 && isSidebar) {
      // Keep the main column's vertical rhythm consistent after a break.
      column.y = PAGE_HEIGHT - theme.margins.top;
    }
  };

  const ensure = (column: Column, needed: number): boolean => {
    if (column.y - needed < theme.margins.bottom) {
      newPage(column);
      return true;
    }
    return false;
  };

  const lineHeight = (size: number) => size * theme.lineHeight;

  const wrapLogical = (text: string, width: number, size: number, bold: boolean): string[] => {
    const output: string[] = [];
    for (const rawLine of splitLines(text)) {
      const words = rawLine.split(/ +/).filter(Boolean);
      let line = "";
      for (const word of words) {
        const candidate = line ? `${line} ${word}` : word;
        if (measure(tokensFor(candidate, bold), size) <= width) {
          line = candidate;
          continue;
        }
        if (line) {
          output.push(line);
          line = "";
        }
        if (measure(tokensFor(word, bold), size) <= width) {
          line = word;
          continue;
        }
        // Break an unbreakable long word by characters.
        let chunk = "";
        for (const char of word) {
          const test = chunk + char;
          if (chunk && measure(tokensFor(test, bold), size) > width) {
            output.push(chunk);
            chunk = char;
          } else {
            chunk = test;
          }
        }
        line = chunk;
      }
      if (line) output.push(line);
    }
    return output;
  };

  const drawLine = (
    text: string,
    column: Column,
    y: number,
    options: TextOptions, {
      align = "left",
    }: { align?: "left" | "center" | "right" } = {}
  ) => {
    const bold = options.bold ?? false;
    const tokens = tokensFor(text, bold);
    const spacing = options.spacing ?? 0;
    const width = measure(tokens, options.size, spacing);
    let x = column.x;
    if (align === "right") x = column.x + column.width - width;
    if (align === "center") x = column.x + (column.width - width) / 2;
    drawTokens(column.page, tokens, x, y, options.size, options.color ?? BODY_COLOR, spacing);
  };

  const drawParagraph = (
    text: string,
    column: Column,
    options: TextOptions & { indent?: number; hanging?: boolean } = { size: theme.bodySize }
  ) => {
    const bold = options.bold ?? false;
    const indent = options.indent ?? 0;
    const width = column.width - indent;
    for (const line of wrapLogical(text, width, options.size, bold)) {
      const height = lineHeight(options.size);
      ensure(column, height);
      const rtl = isRtlText(line);
      const align = options.align ?? (rtl ? "right" : "left");
      if (options.hanging) {
        // Bullet sits on the reading side; text hangs from it.
        const markerWidth = measure(tokensFor(theme.bullet, bold), options.size) + 5;
        if (rtl) {
          drawLine(theme.bullet, column, column.y, { ...options, size: options.size }, { align: "right" });
          drawLine(
            line,
            { ...column, x: column.x, width: column.width - markerWidth },
            column.y,
            { ...options, align: "right" },
            { align: "right" }
          );
        } else {
          drawLine(theme.bullet, column, column.y, { ...options, size: options.size }, { align: "left" });
          drawLine(
            line,
            { ...column, x: column.x + markerWidth, width: column.width - markerWidth },
            column.y,
            { ...options, align: "left" },
            { align: "left" }
          );
        }
      } else {
        const target = indent > 0 ? { ...column, x: column.x + (rtl ? -indent : indent), width } : column;
        drawLine(line, target, column.y, { ...options, align }, { align });
      }
      column.y -= height;
    }
  };

  const drawHeading = (title: string, column: Column) => {
    const size = theme.bodySize + 1.6;
    const color = theme.accentHeadings ? theme.accent : BODY_COLOR;
    const text = theme.uppercaseHeadings ? title.toUpperCase() : title;
    const align = isRtlText(title) ? "right" : theme.headingAlign;
    const height = lineHeight(size) + 2;
    ensure(column, height + 6);

    drawLine(text, column, column.y, { size, bold: true, color, spacing: theme.letterSpacing }, { align });
    column.y -= height;

    if (theme.headingRule !== "none") {
      const ruleColor = theme.headingRule === "accent" ? theme.accent : hexToRgb(theme.accentHeadings ? theme.accent : "#c7cdd6");
      const ruleWidth = theme.headingRule === "short" ? 46 : column.width;
      let ruleX = column.x;
      if (align === "right") ruleX = column.x + column.width - ruleWidth;
      if (align === "center") ruleX = column.x + (column.width - ruleWidth) / 2;
      column.page.drawLine({
        start: { x: ruleX, y: column.y + 3 },
        end: { x: ruleX + ruleWidth, y: column.y + 3 },
        thickness: theme.headingRule === "accent" ? 1.4 : 0.6,
        color: typeof ruleColor === "string" ? hexToRgb(ruleColor) : ruleColor,
      });
      column.y -= 6;
    }
  };

  const renderEntry = (entry: ResumeEntry, column: Column) => {
    const titleSize = theme.bodySize + 0.2;
    const headerHeight = lineHeight(titleSize);
    ensure(column, headerHeight + lineHeight(theme.bodySize) * 2);

    const rtl = isRtlText(entry.title);
    const periodTokens = tokensFor(entry.period, false);
    const periodWidth = measure(periodTokens, theme.bodySize - 0.4);
    const titleWidth = column.width - (entry.period ? periodWidth + 14 : 0);
    const titleLines = wrapLogical(entry.title || entry.subtitle, titleWidth, titleSize, true);

    titleLines.forEach((line, index) => {
      if (index > 0) ensure(column, headerHeight);
      drawLine(line, { ...column, width: titleWidth }, column.y, { size: titleSize, bold: true, color: BODY_COLOR }, { align: rtl ? "right" : "left" });
      if (index === 0 && entry.period) {
        drawLine(entry.period, column, column.y, { size: theme.bodySize - 0.4, color: MUTED_COLOR }, { align: rtl ? "left" : "right" });
      }
      column.y -= headerHeight;
    });

    if (entry.subtitle) {
      const subtitleLines = wrapLogical(entry.subtitle, column.width, theme.bodySize, false);
      for (const line of subtitleLines) {
        ensure(column, lineHeight(theme.bodySize));
        drawLine(line, column, column.y, { size: theme.bodySize, color: theme.accentHeadings ? theme.accent : MUTED_COLOR }, { align: isRtlText(line) ? "right" : "left" });
        column.y -= lineHeight(theme.bodySize);
      }
    }

    if (entry.description) {
      for (const raw of splitLines(entry.description)) {
        const { text, bullet } = stripBullet(raw);
        if (!text) continue;
        drawParagraph(text, column, {
          size: theme.bodySize,
          color: "#374151",
          hanging: bullet,
          indent: bullet ? 0 : 0,
        });
      }
    }
    column.y -= theme.entryGap;
  };

  const renderList = (items: string[], column: Column) => {
    for (const item of items) {
      drawParagraph(item, column, { size: theme.bodySize, color: "#374151", hanging: true });
    }
  };

  const renderSection = (section: ResumeSectionModel, column: Column) => {
    // Keep a heading with at least a couple of lines of its first block.
    ensure(column, lineHeight(theme.bodySize + 1.6) + lineHeight(theme.bodySize) * 4 + 30);
    const gapBefore = theme.sectionGap * 0.35;
    column.y -= gapBefore;
    drawHeading(section.title, column);
    column.y -= 3;

    for (const block of section.blocks) {
      if (block.kind === "text") {
        drawParagraph(block.text, column, { size: theme.bodySize, color: "#374151", hanging: false });
      } else if (block.kind === "list") {
        renderList(block.items, column);
      } else {
        for (const entry of block.entries) renderEntry(entry, column);
      }
    }
    column.y -= theme.sectionGap - gapBefore;
  };

  const drawHeader = () => {
    const accent = hexToRgb(theme.accent);

    if (theme.layout === "band") {
      const bandHeight = 116;
      currentPage.drawRectangle({ x: 0, y: PAGE_HEIGHT - bandHeight, width: PAGE_WIDTH, height: bandHeight, color: accent });
      const column: Column = {
        x: theme.margins.left,
        y: 0,
        width: PAGE_WIDTH - theme.margins.left - theme.margins.right,
        page: currentPage,
      };
      const align = isRtlText(document.name) ? "right" : "left";
      let y = PAGE_HEIGHT - 36;
      for (const line of wrapLogical(document.name, column.width, theme.nameSize, true)) {
        drawLine(line, column, y, { size: theme.nameSize, bold: true, color: "#ffffff" }, { align });
        y -= theme.nameSize + 6;
      }
      if (document.headline) {
        for (const line of wrapLogical(document.headline, column.width, theme.headlineSize, false)) {
          drawLine(line, column, y, { size: theme.headlineSize, color: "#e5edff" }, { align });
          y -= theme.headlineSize + 7;
        }
      }
      if (document.contact.length > 0) {
        for (const line of wrapLogical(document.contact.join("   ·   "), column.width, 8.6, false)) {
          drawLine(line, column, y, { size: 8.6, color: "#dbeafe" }, { align });
          y -= 12;
        }
      }
      mainColumn.y = PAGE_HEIGHT - bandHeight - 22;
      return;
    }

    if (theme.layout === "sidebar") {
      const x = 16;
      const width = sidebarWidth - 32;
      const sidebarRtl = isRtlText(document.name);
      const drawSide = (text: string, atY: number, size: number, color: string, bold: boolean) => {
        const tokens = tokensFor(text, bold);
        const tokenWidth = measure(tokens, size);
        drawTokens(currentPage, tokens, sidebarRtl ? sidebarWidth - 16 - tokenWidth : x, atY, size, color);
      };
      let y = PAGE_HEIGHT - 42;
      for (const line of wrapLogical(document.name, width, theme.nameSize, true)) {
        drawSide(line, y, theme.nameSize, "#ffffff", true);
        y -= theme.nameSize + 2;
      }
      if (document.headline) {
        for (const line of wrapLogical(document.headline, width, theme.headlineSize, false)) {
          drawSide(line, y, theme.headlineSize, "#f5d0fe", false);
          y -= theme.headlineSize + 3;
        }
      }
      y -= 8;
      currentPage.drawLine({
        start: { x, y: y + 4 },
        end: { x: x + width, y: y + 4 },
        thickness: 0.8,
        color: rgb(1, 1, 1),
        opacity: 0.45,
      });
      y -= 10;
      for (const item of document.contact) {
        for (const line of wrapLogical(item, width, 8.4, false)) {
          drawSide(line, y, 8.4, "#faf5ff", false);
          y -= 11.5;
        }
      }
      mainColumn.y = PAGE_HEIGHT - theme.margins.top;
      sidebarBottom = y;
      return;
    }

    const column = { ...mainColumn };
    let y = PAGE_HEIGHT - theme.margins.top;

    if (theme.layout === "centered") {
      for (const line of wrapLogical(document.name, column.width, theme.nameSize, true)) {
        drawLine(line, column, y, { size: theme.nameSize, bold: true, spacing: theme.letterSpacing }, { align: "center" });
        y -= theme.nameSize + 3;
      }
      if (document.headline) {
        for (const line of wrapLogical(document.headline, column.width, theme.headlineSize, false)) {
          drawLine(line, column, y, { size: theme.headlineSize, color: MUTED_COLOR }, { align: "center" });
          y -= theme.headlineSize + 4;
        }
      }
      if (document.contact.length > 0) {
        for (const line of wrapLogical(document.contact.join("   ·   "), column.width, 9, false)) {
          drawLine(line, column, y, { size: 9, color: MUTED_COLOR }, { align: "center" });
          y -= 13;
        }
      }
      y -= 5;
      column.page.drawLine({
        start: { x: column.x + column.width / 2 - 34, y },
        end: { x: column.x + column.width / 2 + 34, y },
        thickness: 1.2,
        color: accent,
      });
      mainColumn.y = y - 20;
      return;
    }

    // classic / dense / minimal share a masthead with different rules.
    const align = isRtlText(document.name) ? "right" : "left";
    for (const line of wrapLogical(document.name, column.width, theme.nameSize, true)) {
      drawLine(line, column, y, { size: theme.nameSize, bold: true, spacing: theme.letterSpacing }, { align });
      y -= theme.nameSize + 2;
    }
    if (document.headline) {
      for (const line of wrapLogical(document.headline, column.width, theme.headlineSize, false)) {
        drawLine(line, column, y, { size: theme.headlineSize, color: theme.layout === "dense" ? theme.accent : MUTED_COLOR }, { align });
        y -= theme.headlineSize + 4;
      }
    }
    if (document.contact.length > 0) {
      for (const line of wrapLogical(document.contact.join("   ·   "), column.width, 9, false)) {
        drawLine(line, column, y, { size: 9, color: MUTED_COLOR }, { align });
        y -= 13;
      }
    }

    if (theme.layout !== "minimal") {
      y -= 2;
      column.page.drawLine({
        start: { x: column.x, y },
        end: { x: column.x + column.width, y },
        thickness: theme.layout === "classic" ? 1 : 0.8,
        color: theme.layout === "dense" ? accent : hexToRgb("#d1d5db"),
      });
      y -= 16;
    } else {
      y -= 22;
    }
    mainColumn.y = y;
  };

  drawHeader();

  if (isSidebar) {
    const sideColumn: Column = {
      x: 16,
      y: sidebarBottom - 10,
      width: sidebarWidth - 32,
      page: currentPage,
    };
    const mainSections = document.sections.filter((section) => !["SKILLS", "LANGUAGES", "INTERESTS", "CERTIFICATIONS", "AWARDS"].includes(section.type));
    const sideSections = document.sections.filter((section) => ["SKILLS", "LANGUAGES", "INTERESTS", "CERTIFICATIONS", "AWARDS"].includes(section.type));

    for (const section of sideSections) {
      if (sideColumn.y < 90) break;
      const heading = section.title.toUpperCase();
      const size = theme.bodySize - 0.2;
      drawLine(heading, sideColumn, sideColumn.y, { size, bold: true, color: "#fdf4ff" }, { align: isRtlText(heading) ? "right" : "left" });
      sideColumn.y -= 15;
      for (const block of section.blocks) {
        const items = block.kind === "list" ? block.items : block.kind === "text" ? splitLines(block.text) : block.entries.flatMap((entry) => [entry.title, entry.subtitle].filter(Boolean));
        for (const item of items) {
          for (const line of wrapLogical(item, sideColumn.width, theme.bodySize - 0.4, false)) {
            if (sideColumn.y < 70) break;
            drawLine(line, sideColumn, sideColumn.y, { size: theme.bodySize - 0.4, color: "#faf5ff" }, { align: isRtlText(line) ? "right" : "left" });
            sideColumn.y -= lineHeight(theme.bodySize - 0.4);
          }
        }
        sideColumn.y -= 4;
      }
      sideColumn.y -= 10;
    }

    for (const section of mainSections) renderSection(section, mainColumn);
  } else {
    for (const section of document.sections) renderSection(section, mainColumn);
  }

  const bytes = await pdf.save();
  return { bytes, warnings: formatWarnings(warnings) };
}

function collectText(sections: ResumeSectionModel[]): string[] {
  const parts: string[] = [];
  for (const section of sections) {
    parts.push(section.title);
    for (const block of section.blocks) {
      if (block.kind === "text") parts.push(block.text);
      else if (block.kind === "list") parts.push(...block.items);
      else {
        for (const entry of block.entries) parts.push(entry.title, entry.subtitle, entry.period, entry.description);
      }
    }
  }
  return parts;
}

function formatWarnings(chars: Set<string>): string[] {
  if (chars.size === 0) return [];
  const sample = Array.from(chars).slice(0, 12).join(" ");
  return [
    `Some characters can't be rendered in PDF (${sample}). DOCX keeps the original text; use it if these characters matter.`,
  ];
}
