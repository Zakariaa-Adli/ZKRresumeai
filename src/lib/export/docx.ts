import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  Tab,
  TabStopType,
  TextRun,
} from "docx";
import {
  isRtlText,
  splitLines,
  stripBullet,
  type ResumeDocument,
  type ResumeEntry,
  type ResumeSectionModel,
} from "@/lib/resume-model";
import { getTemplateTheme, type TemplateTheme } from "@/lib/template-theme";

const PAGE_WIDTH_TWIPS = 12240;
const BODY_COLOR = "111827";
const MUTED_COLOR = "6B7280";

/**
 * Builds a real Word document: headings, hanging bullets, right-aligned dates
 * and RTL paragraphs. Word handles Unicode (including CJK and Arabic shaping)
 * natively, so no font embedding is needed here.
 */
export function buildResumeDocx(document: ResumeDocument): Document {
  const theme = getTemplateTheme(document.templateId);
  const margin = Math.round(theme.margins.left * 20);
  const contentWidth = PAGE_WIDTH_TWIPS - margin * 2;
  const font = theme.font === "serif" ? "Georgia" : "Calibri";

  const rtl = isRtlText(document.name) || isRtlText(document.headline);
  const headingColor = theme.accentHeadings ? theme.accent.replace("#", "").toUpperCase() : BODY_COLOR;

  const runsFor = (text: string, options: Partial<{ bold: boolean; size: number; color: string; italics: boolean }> = {}) =>
    new TextRun({
      text,
      font,
      bold: options.bold,
      italics: options.italics,
      size: Math.round((options.size ?? theme.bodySize) * 2),
      color: options.color ?? BODY_COLOR,
      rightToLeft: isRtlText(text),
    });

  const paragraphFor = (
    text: string,
    options: Partial<{ bold: boolean; size: number; color: string; align: "left" | "center" | "right"; spacingBefore: number; spacingAfter: number; shading: string; border: boolean }> = {}
  ) => {
    const textRtl = isRtlText(text);
    return new Paragraph({
      bidirectional: textRtl,
      alignment:
        options.align === "center"
          ? AlignmentType.CENTER
          : options.align === "right" || (options.align === undefined && textRtl)
            ? AlignmentType.RIGHT
            : AlignmentType.LEFT,
      spacing: { before: Math.round((options.spacingBefore ?? 0) * 20), after: Math.round((options.spacingAfter ?? 0) * 20) },
      shading: options.shading ? { fill: options.shading } : undefined,
      border: options.border
        ? { bottom: { color: theme.accent.replace("#", "").toUpperCase(), size: 8, style: BorderStyle.SINGLE, space: 2 } }
        : undefined,
      children: [runsFor(text, options)],
    });
  };

  const children: Paragraph[] = [];

  const addHeader = () => {
    const band = theme.layout === "band" || theme.layout === "sidebar";
    const blockShading = band ? theme.accent.replace("#", "").toUpperCase() : undefined;
    const nameColor = band ? "FFFFFF" : BODY_COLOR;
    const detailColor = band ? "E5E7EB" : MUTED_COLOR;

    children.push(
      paragraphFor(document.name, {
        bold: true,
        size: theme.nameSize,
        color: nameColor,
        align: theme.headerAlign === "center" ? "center" : "left",
        shading: blockShading,
        spacingBefore: band ? 14 : 0,
        spacingAfter: 2,
      })
    );

    if (document.headline) {
      children.push(
        paragraphFor(document.headline, {
          size: theme.headlineSize,
          color: band ? "E5E7EB" : theme.accentHeadings ? theme.accent.replace("#", "").toUpperCase() : MUTED_COLOR,
          align: theme.headerAlign === "center" ? "center" : "left",
          shading: blockShading,
          spacingAfter: 0,
        })
      );
    }

    if (document.contact.length > 0) {
      children.push(
        paragraphFor(document.contact.join("  ·  "), {
          size: 9,
          color: detailColor,
          align: theme.headerAlign === "center" ? "center" : "left",
          shading: blockShading,
          spacingAfter: band ? 14 : 6,
          border: !band && theme.layout !== "minimal",
        })
      );
    }
  };

  addHeader();

  const addHeading = (title: string) => {
    const text = theme.uppercaseHeadings ? title.toUpperCase() : title;
    children.push(
      new Paragraph({
        bidirectional: isRtlText(title),
        alignment:
          theme.headingAlign === "center"
            ? AlignmentType.CENTER
            : isRtlText(title)
              ? AlignmentType.RIGHT
              : AlignmentType.LEFT,
        spacing: { before: Math.round(theme.sectionGap * 20), after: 60 },
        border:
          theme.headingRule === "none"
            ? undefined
            : {
                bottom: {
                  color: headingColor,
                  size: theme.headingRule === "accent" ? 12 : 6,
                  style: BorderStyle.SINGLE,
                  space: 1,
                },
              },
        children: [
          new TextRun({
            text,
            font,
            bold: true,
            allCaps: theme.uppercaseHeadings,
            characterSpacing: Math.round(theme.letterSpacing * 20),
            size: Math.round((theme.bodySize + 1.6) * 2),
            color: headingColor,
            rightToLeft: isRtlText(title),
          }),
        ],
      })
    );
  };

  const addEntry = (entry: ResumeEntry) => {
    if (entry.title || entry.period) {
      children.push(
        new Paragraph({
          bidirectional: isRtlText(entry.title),
          tabStops: [{ type: TabStopType.RIGHT, position: contentWidth }],
          spacing: { before: 100, after: 10 },
          children: [
            new TextRun({
              text: entry.title,
              font,
              bold: true,
              size: Math.round((theme.bodySize + 0.2) * 2),
              rightToLeft: isRtlText(entry.title),
            }),
            ...(entry.period
              ? [
                  new TextRun({ children: [new Tab()] }),
                  new TextRun({
                    text: entry.period,
                    font,
                    size: Math.round((theme.bodySize - 0.4) * 2),
                    color: MUTED_COLOR,
                    rightToLeft: isRtlText(entry.period),
                  }),
                ]
              : []),
          ],
        })
      );
    }

    if (entry.subtitle) {
      children.push(
        paragraphFor(entry.subtitle, {
          size: theme.bodySize,
          color: theme.accentHeadings ? theme.accent.replace("#", "").toUpperCase() : MUTED_COLOR,
          spacingAfter: 30,
        })
      );
    }

    for (const raw of splitLines(entry.description)) {
      addBodyLine(raw);
    }
  };

  const addBodyLine = (raw: string) => {
    const { text, bullet } = stripBullet(raw);
    if (!text) return;
    if (bullet) {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          bidirectional: isRtlText(text),
          spacing: { after: 40 },
          children: [runsFor(text, { color: "374151" })],
        })
      );
      return;
    }
    children.push(
      paragraphFor(text, {
        size: theme.bodySize,
        color: "374151",
        spacingAfter: 50,
      })
    );
  };

  const addSection = (section: ResumeSectionModel) => {
    addHeading(section.title);
    for (const block of section.blocks) {
      if (block.kind === "text") {
        for (const line of splitLines(block.text)) addBodyLine(line);
      } else if (block.kind === "list") {
        for (const item of block.items) {
          children.push(
            new Paragraph({
              bullet: { level: 0 },
              bidirectional: isRtlText(item),
              spacing: { after: 30 },
              children: [runsFor(item, { color: "374151" })],
            })
          );
        }
      } else {
        for (const entry of block.entries) addEntry(entry);
      }
    }
    children.push(new Paragraph({ spacing: { after: 80 }, children: [] }));
  };

  for (const section of document.sections) addSection(section);

  return new Document({
    title: document.title,
    creator: "ZKR Resume",
    description: document.headline || "Resume",
    styles: {
      default: {
        document: {
          run: { font, size: Math.round(theme.bodySize * 2) },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: Math.round(theme.margins.top * 20),
              right: margin,
              bottom: Math.round(theme.margins.bottom * 20),
              left: margin,
            },
          },
        },
        children,
      },
    ],
  });
}

export async function buildResumeDocxBuffer(document: ResumeDocument): Promise<Buffer> {
  return Packer.toBuffer(buildResumeDocx(document));
}

export async function buildResumeDocxBlob(document: ResumeDocument): Promise<Blob> {
  return Packer.toBlob(buildResumeDocx(document));
}
