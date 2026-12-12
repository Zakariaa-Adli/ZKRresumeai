// engine
import {
  AlignmentType,
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  Tab,
  TabStopType,
  TextRun
} from "docx";

// engine
var BASE = {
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
  bullet: "\u2022"
};
var TEMPLATE_THEMES = {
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
    sectionGap: 15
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
    entryGap: 6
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
    entryGap: 8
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
    bullet: "\u2022"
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
    entryGap: 5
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
    bullet: "\u2013"
  }
};
var DEFAULT_TEMPLATE_ID = "modern";
var TEMPLATE_IDS = Object.keys(TEMPLATE_THEMES);
function getTemplateTheme(templateId) {
  return templateId && TEMPLATE_THEMES[templateId] || TEMPLATE_THEMES[DEFAULT_TEMPLATE_ID];
}

// engine
var BULLET_PREFIXES = ["-", "\u2013", "\u2014", "\u2022", "\xB7", "*"];
function toText(value) {
  if (value === null || value === void 0) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(toText).filter(Boolean).join(", ");
  if (typeof value === "object") {
    const record = value;
    for (const key of ["text", "name", "title", "label", "value"]) {
      if (typeof record[key] === "string" && record[key]) return record[key];
    }
  }
  return "";
}
function sanitizeText(value) {
  return toText(value).replace(/\r\n?/g, "\n").replace(/\t/g, "    ").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/[\u200B-\u200D\uFEFF]/g, "").replace(/\u00A0/g, " ").split("\n").map((line) => line.replace(/[ ]{2,}/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
function splitLines(value) {
  return sanitizeText(value).split("\n").map((line) => line.trim()).filter(Boolean);
}
function stripBullet(line) {
  const trimmed = line.trimStart();
  for (const prefix of BULLET_PREFIXES) {
    if (trimmed.startsWith(prefix)) {
      const rest = trimmed.slice(prefix.length);
      if (!rest || rest.startsWith(" ")) return { text: rest.trim(), bullet: true };
    }
  }
  return { text: trimmed, bullet: false };
}
var RTL_STRONG = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
var STRONG_LETTER = new RegExp("\\p{L}", "u");
function isRtlText(text) {
  for (const char of text) {
    if (RTL_STRONG.test(char)) return true;
    if (STRONG_LETTER.test(char)) return false;
  }
  return false;
}

// engine
var PAGE_WIDTH_TWIPS = 12240;
var BODY_COLOR = "111827";
var MUTED_COLOR = "6B7280";
function buildResumeDocx(document) {
  const theme = getTemplateTheme(document.templateId);
  const margin = Math.round(theme.margins.left * 20);
  const contentWidth = PAGE_WIDTH_TWIPS - margin * 2;
  const font = theme.font === "serif" ? "Georgia" : "Calibri";
  const rtl = isRtlText(document.name) || isRtlText(document.headline);
  const headingColor = theme.accentHeadings ? theme.accent.replace("#", "").toUpperCase() : BODY_COLOR;
  const runsFor = (text, options = {}) => new TextRun({
    text,
    font,
    bold: options.bold,
    italics: options.italics,
    size: Math.round((options.size ?? theme.bodySize) * 2),
    color: options.color ?? BODY_COLOR,
    rightToLeft: isRtlText(text)
  });
  const paragraphFor = (text, options = {}) => {
    const textRtl = isRtlText(text);
    return new Paragraph({
      bidirectional: textRtl,
      alignment: options.align === "center" ? AlignmentType.CENTER : options.align === "right" || options.align === void 0 && textRtl ? AlignmentType.RIGHT : AlignmentType.LEFT,
      spacing: { before: Math.round((options.spacingBefore ?? 0) * 20), after: Math.round((options.spacingAfter ?? 0) * 20) },
      shading: options.shading ? { fill: options.shading } : void 0,
      border: options.border ? { bottom: { color: theme.accent.replace("#", "").toUpperCase(), size: 8, style: BorderStyle.SINGLE, space: 2 } } : void 0,
      children: [runsFor(text, options)]
    });
  };
  const children = [];
  const addHeader = () => {
    const band = theme.layout === "band" || theme.layout === "sidebar";
    const blockShading = band ? theme.accent.replace("#", "").toUpperCase() : void 0;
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
        spacingAfter: 2
      })
    );
    if (document.headline) {
      children.push(
        paragraphFor(document.headline, {
          size: theme.headlineSize,
          color: band ? "E5E7EB" : theme.accentHeadings ? theme.accent.replace("#", "").toUpperCase() : MUTED_COLOR,
          align: theme.headerAlign === "center" ? "center" : "left",
          shading: blockShading,
          spacingAfter: 0
        })
      );
    }
    if (document.contact.length > 0) {
      children.push(
        paragraphFor(document.contact.join("  \xB7  "), {
          size: 9,
          color: detailColor,
          align: theme.headerAlign === "center" ? "center" : "left",
          shading: blockShading,
          spacingAfter: band ? 14 : 6,
          border: !band && theme.layout !== "minimal"
        })
      );
    }
  };
  addHeader();
  const addHeading = (title) => {
    const text = theme.uppercaseHeadings ? title.toUpperCase() : title;
    children.push(
      new Paragraph({
        bidirectional: isRtlText(title),
        alignment: theme.headingAlign === "center" ? AlignmentType.CENTER : isRtlText(title) ? AlignmentType.RIGHT : AlignmentType.LEFT,
        spacing: { before: Math.round(theme.sectionGap * 20), after: 60 },
        border: theme.headingRule === "none" ? void 0 : {
          bottom: {
            color: headingColor,
            size: theme.headingRule === "accent" ? 12 : 6,
            style: BorderStyle.SINGLE,
            space: 1
          }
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
            rightToLeft: isRtlText(title)
          })
        ]
      })
    );
  };
  const addEntry = (entry) => {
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
              rightToLeft: isRtlText(entry.title)
            }),
            ...entry.period ? [
              new TextRun({ children: [new Tab()] }),
              new TextRun({
                text: entry.period,
                font,
                size: Math.round((theme.bodySize - 0.4) * 2),
                color: MUTED_COLOR,
                rightToLeft: isRtlText(entry.period)
              })
            ] : []
          ]
        })
      );
    }
    if (entry.subtitle) {
      children.push(
        paragraphFor(entry.subtitle, {
          size: theme.bodySize,
          color: theme.accentHeadings ? theme.accent.replace("#", "").toUpperCase() : MUTED_COLOR,
          spacingAfter: 30
        })
      );
    }
    for (const raw of splitLines(entry.description)) {
      addBodyLine(raw);
    }
  };
  const addBodyLine = (raw) => {
    const { text, bullet } = stripBullet(raw);
    if (!text) return;
    if (bullet) {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          bidirectional: isRtlText(text),
          spacing: { after: 40 },
          children: [runsFor(text, { color: "374151" })]
        })
      );
      return;
    }
    children.push(
      paragraphFor(text, {
        size: theme.bodySize,
        color: "374151",
        spacingAfter: 50
      })
    );
  };
  const addSection = (section) => {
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
              children: [runsFor(item, { color: "374151" })]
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
          run: { font, size: Math.round(theme.bodySize * 2) }
        }
      }
    },
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: Math.round(theme.margins.top * 20),
              right: margin,
              bottom: Math.round(theme.margins.bottom * 20),
              left: margin
            }
          }
        },
        children
      }
    ]
  });
}
async function buildResumeDocxBuffer(document) {
  return Packer.toBuffer(buildResumeDocx(document));
}
export {
  buildResumeDocxBuffer
};
