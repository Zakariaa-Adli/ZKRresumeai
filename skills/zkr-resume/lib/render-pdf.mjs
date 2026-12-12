// engine
import { PDFDocument, rgb } from "pdf-lib";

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
function containsCjk(text) {
  return /[\u2E80-\u2FDF\u3040-\u30FF\u3100-\u31BF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFF66-\uFF9F\uAC00-\uD7AF]/.test(
    text
  );
}

// engine
var LAM = 1604;
var TATWEEL = 1600;
var FORMS = {
  1569: [65152],
  // ء
  1570: [65153, 65154],
  // آ
  1571: [65155, 65156],
  // أ
  1572: [65157, 65158],
  // ؤ
  1573: [65159, 65160],
  // إ
  1574: [65161, 65162, 65163, 65164],
  // ئ
  1575: [65165, 65166],
  // ا
  1576: [65167, 65168, 65169, 65170],
  // ب
  1577: [65171, 65172],
  // ة
  1578: [65173, 65174, 65175, 65176],
  // ت
  1579: [65177, 65178, 65179, 65180],
  // ث
  1580: [65181, 65182, 65183, 65184],
  // ج
  1581: [65185, 65186, 65187, 65188],
  // ح
  1582: [65189, 65190, 65191, 65192],
  // خ
  1583: [65193, 65194],
  // د
  1584: [65195, 65196],
  // ذ
  1585: [65197, 65198],
  // ر
  1586: [65199, 65200],
  // ز
  1587: [65201, 65202, 65203, 65204],
  // س
  1588: [65205, 65206, 65207, 65208],
  // ش
  1589: [65209, 65210, 65211, 65212],
  // ص
  1590: [65213, 65214, 65215, 65216],
  // ض
  1591: [65217, 65218, 65219, 65220],
  // ط
  1592: [65221, 65222, 65223, 65224],
  // ظ
  1593: [65225, 65226, 65227, 65228],
  // ع
  1594: [65229, 65230, 65231, 65232],
  // غ
  1601: [65233, 65234, 65235, 65236],
  // ف
  1602: [65237, 65238, 65239, 65240],
  // ق
  1603: [65241, 65242, 65243, 65244],
  // ك
  1604: [65245, 65246, 65247, 65248],
  // ل
  1605: [65249, 65250, 65251, 65252],
  // م
  1606: [65253, 65254, 65255, 65256],
  // ن
  1607: [65257, 65258, 65259, 65260],
  // ه
  1608: [65261, 65262],
  // و
  1609: [65263, 65264],
  // ى
  1610: [65265, 65266, 65267, 65268],
  // ي
  // Persian / Urdu letters
  1657: [64358, 64359, 64360, 64361],
  // ٹ
  1662: [64342, 64343, 64344, 64345],
  // پ
  1670: [64378, 64379, 64380, 64381],
  // چ
  1672: [64392, 64393],
  // ڈ
  1681: [64396, 64397],
  // ڑ
  1688: [64394, 64395],
  // ژ
  1705: [64398, 64399, 64400, 64401],
  // ک
  1711: [64402, 64403, 64404, 64405],
  // گ
  1722: [64414, 64415],
  // ں
  1726: [64426, 64427, 64428, 64429],
  // ھ
  1729: [64422, 64423, 64424, 64425],
  // ہ
  1740: [64508, 64509, 64510, 64511],
  // ی
  1746: [64430, 64431]
  // ے
};
var LAM_ALEF = {
  1570: [65269, 65270],
  1571: [65271, 65272],
  1573: [65273, 65274],
  1575: [65275, 65276]
};
function isArabicMark(codePoint) {
  return codePoint >= 1552 && codePoint <= 1562 || codePoint >= 1611 && codePoint <= 1631 || codePoint === 1648 || codePoint >= 1750 && codePoint <= 1756 || codePoint >= 1759 && codePoint <= 1764 || codePoint >= 1767 && codePoint <= 1768 || codePoint >= 1770 && codePoint <= 1773 || codePoint >= 2259 && codePoint <= 2273 || codePoint >= 2275 && codePoint <= 2303;
}
function canJoinNext(codePoint) {
  if (codePoint === TATWEEL) return true;
  const forms = FORMS[codePoint];
  return forms !== void 0 && forms.length === 4;
}
function canJoinPrev(codePoint) {
  if (codePoint === TATWEEL) return true;
  const forms = FORMS[codePoint];
  return forms !== void 0 && forms.length >= 2;
}
function toClusters(text) {
  const clusters = [];
  for (const char of text) {
    const codePoint = char.codePointAt(0);
    if (codePoint === void 0) continue;
    if (isArabicMark(codePoint) && clusters.length > 0) {
      clusters[clusters.length - 1].marks.push(codePoint);
      continue;
    }
    clusters.push({ base: codePoint, marks: [] });
  }
  return clusters;
}
function reverseClusters(text) {
  const clusters = toClusters(text);
  let result = "";
  for (let index = clusters.length - 1; index >= 0; index -= 1) {
    const cluster = clusters[index];
    result += String.fromCodePoint(cluster.base);
    for (const mark of cluster.marks) result += String.fromCodePoint(mark);
  }
  return result;
}
function shapeArabic(text) {
  const clusters = toClusters(text);
  let result = "";
  for (let index = 0; index < clusters.length; index += 1) {
    const cluster = clusters[index];
    const nextCluster = clusters[index + 1];
    const ligature = nextCluster ? LAM_ALEF[nextCluster.base] : void 0;
    if (cluster.base === LAM && nextCluster && ligature) {
      const previousJoins2 = index > 0 && canJoinNext(clusters[index - 1].base);
      result += String.fromCodePoint(previousJoins2 ? ligature[1] : ligature[0]);
      index += 1;
      continue;
    }
    const forms = FORMS[cluster.base];
    if (!forms) {
      result += String.fromCodePoint(cluster.base);
      for (const mark of cluster.marks) result += String.fromCodePoint(mark);
      continue;
    }
    const previousJoins = index > 0 && canJoinNext(clusters[index - 1].base);
    const nextJoins = nextCluster !== void 0 && canJoinPrev(nextCluster.base);
    let form;
    if (forms.length === 1) {
      form = forms[0];
    } else if (forms.length === 2) {
      form = previousJoins ? forms[1] : forms[0];
    } else if (previousJoins && nextJoins) {
      form = forms[3];
    } else if (previousJoins) {
      form = forms[1];
    } else if (nextJoins) {
      form = forms[2];
    } else {
      form = forms[0];
    }
    result += String.fromCodePoint(form);
    for (const mark of cluster.marks) result += String.fromCodePoint(mark);
  }
  return result;
}

// engine
var ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
var HEBREW = /[\u0590-\u05FF\uFB1D-\uFB4F]/;
var CJK = /[\u2E80-\u2FDF\u3040-\u30FF\u3100-\u31BF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uAC00-\uD7AF\uFF01-\uFF60]/;
var LETTER_OR_NUMBER = /[\p{L}\p{N}]/u;
function scriptOf(char) {
  if (ARABIC.test(char)) return "arabic";
  if (HEBREW.test(char)) return "hebrew";
  if (CJK.test(char)) return "cjk";
  return "latin";
}
function directionOf(char) {
  if (ARABIC.test(char) || HEBREW.test(char)) return "rtl";
  if (LETTER_OR_NUMBER.test(char)) return "ltr";
  return "neutral";
}
function isRtlScript(char) {
  return ARABIC.test(char) || HEBREW.test(char);
}
function segmentText(text) {
  const segments = [];
  for (const char of text) {
    const dir = directionOf(char);
    const last = segments[segments.length - 1];
    if (last && last.dir === dir) last.text += char;
    else segments.push({ text: char, dir });
  }
  return segments;
}
function resolveNeutrals(segments, base) {
  return segments.map((segment, index) => {
    if (segment.dir !== "neutral") return segment;
    let before = "neutral";
    for (let i = index - 1; i >= 0; i -= 1) {
      if (segments[i].dir !== "neutral") {
        before = segments[i].dir;
        break;
      }
    }
    let after = "neutral";
    for (let i = index + 1; i < segments.length; i += 1) {
      if (segments[i].dir !== "neutral") {
        after = segments[i].dir;
        break;
      }
    }
    const dir = before === after && before !== "neutral" ? before : base;
    return { ...segment, dir };
  });
}
function mergeSegments(segments) {
  const merged = [];
  for (const segment of segments) {
    if (!segment.text) continue;
    const last = merged[merged.length - 1];
    if (last && last.dir === segment.dir) last.text += segment.text;
    else merged.push({ ...segment });
  }
  return merged;
}
function splitByScript(text) {
  const parts = [];
  for (const char of text) {
    const script = scriptOf(char);
    const last = parts[parts.length - 1];
    if (last && last.script === script) last.text += char;
    else parts.push({ text: char, script });
  }
  return parts;
}
function baseDirection(text) {
  for (const char of text) {
    if (isRtlScript(char)) return "rtl";
    if (LETTER_OR_NUMBER.test(char)) return "ltr";
  }
  return "ltr";
}
function toVisualRuns(line) {
  if (!line) return [];
  const base = baseDirection(line);
  const segments = mergeSegments(resolveNeutrals(segmentText(line), base));
  const ordered = base === "rtl" ? segments.slice().reverse() : segments;
  const runs = [];
  for (const segment of ordered) {
    if (segment.dir === "ltr") {
      for (const part of splitByScript(segment.text)) {
        runs.push({ text: part.text, script: part.script, rtl: false });
      }
      continue;
    }
    let shaped = "";
    for (const part of splitByScript(segment.text)) {
      shaped += part.script === "arabic" ? shapeArabic(part.text) : part.text;
    }
    const reversed = reverseClusters(shaped);
    for (const part of splitByScript(reversed)) {
      runs.push({ text: part.text, script: part.script, rtl: true });
    }
  }
  return mergeRuns(runs);
}
function mergeRuns(runs) {
  const merged = [];
  for (const run of runs) {
    if (!run.text) continue;
    const last = merged[merged.length - 1];
    if (last && last.rtl === run.rtl && last.script === run.script) last.text += run.text;
    else merged.push({ ...run });
  }
  return merged;
}

// engine
import * as fontkitModule from "@pdf-lib/fontkit";
var fontkit = fontkitModule.default ?? fontkitModule;
async function embedFonts(pdf, bytes) {
  pdf.registerFontkit(fontkit);
  const embed = async (data) => pdf.embedFont(data, { subset: true });
  const embedWhole = async (data) => pdf.embedFont(data, { subset: false });
  const [sans, sansBold, serif, serifBold, arabic, arabicBold, hebrew, cjk] = await Promise.all([
    embed(bytes.sans),
    embed(bytes.sansBold),
    embed(bytes.serif),
    embed(bytes.serifBold),
    embed(bytes.arabic),
    embed(bytes.arabicBold),
    embed(bytes.hebrew),
    bytes.cjk ? embedWhole(bytes.cjk) : Promise.resolve(void 0)
  ]);
  const fonts = { sans, sansBold, serif, serifBold, arabic, arabicBold, hebrew, cjk };
  const coverage = /* @__PURE__ */ new Map();
  for (const font of Object.values(fonts)) {
    if (font) coverage.set(font, new Set(font.getCharacterSet()));
  }
  return { ...fonts, coverage };
}
function covers(fonts, font, codePoint) {
  if (!font) return false;
  return fonts.coverage.get(font)?.has(codePoint) ?? false;
}

// engine
var PAGE_WIDTH = 612;
var PAGE_HEIGHT = 792;
var BODY_COLOR = "#111827";
var MUTED_COLOR = "#6b7280";
function hexToRgb(hex) {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? value.split("").map((c) => c + c).join("") : value;
  const number = Number.parseInt(full, 16);
  return rgb((number >> 16 & 255) / 255, (number >> 8 & 255) / 255, (number & 255) / 255);
}
async function buildResumePdf(document, fontBytes) {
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
  const timestamp = /* @__PURE__ */ new Date(0);
  pdf.setCreationDate(timestamp);
  pdf.setModificationDate(timestamp);
  pdf.setLanguage(isRtlText(document.name) ? "ar" : "en");
  const fonts = await embedFonts(pdf, needsCjk ? fontBytes : { ...fontBytes, cjk: void 0 });
  const warnings = /* @__PURE__ */ new Set();
  const isSidebar = theme.layout === "sidebar";
  const sidebarWidth = isSidebar ? theme.sidebarWidth : 0;
  const mainX = isSidebar ? sidebarWidth + 22 : theme.margins.left;
  const mainWidth = PAGE_WIDTH - theme.margins.right - mainX;
  const addPage = () => {
    const page = pdf.addPage([PAGE_WIDTH, PAGE_HEIGHT]);
    if (isSidebar) {
      page.drawRectangle({
        x: 0,
        y: 0,
        width: sidebarWidth,
        height: PAGE_HEIGHT,
        color: hexToRgb(theme.sidebarBg)
      });
    }
    return page;
  };
  const contentTop = isSidebar ? PAGE_HEIGHT - theme.margins.top : PAGE_HEIGHT;
  const resolveFont = (codePoint, bold) => {
    const primary = theme.font === "serif" ? bold ? fonts.serifBold : fonts.serif : bold ? fonts.sansBold : fonts.sans;
    const script = scriptOf(String.fromCodePoint(codePoint));
    if (script === "arabic") return bold ? fonts.arabicBold : fonts.arabic;
    if (script === "hebrew") return fonts.hebrew;
    if (script === "cjk") return fonts.cjk;
    if (covers(fonts, primary, codePoint)) return primary;
    if (covers(fonts, fonts.sans, codePoint)) return fonts.sans;
    if (covers(fonts, fonts.arabic, codePoint)) return fonts.arabic;
    if (covers(fonts, fonts.cjk, codePoint)) return fonts.cjk;
    if (covers(fonts, fonts.hebrew, codePoint)) return fonts.hebrew;
    return void 0;
  };
  const tokensFor = (text, bold) => {
    const tokens = [];
    for (const run of toVisualRuns(text)) {
      for (const char of run.text) {
        const codePoint = char.codePointAt(0);
        if (codePoint === void 0) continue;
        let font = resolveFont(codePoint, bold);
        let glyph = char;
        if (!font) {
          warnings.add(char);
          const hasReplacement = covers(fonts, fonts.sans, 65533);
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
  const measure = (tokens, size, spacing = 0) => {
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
  const drawTokens = (page, tokens, x, y, size, color, spacing = 0) => {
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
  let mainColumn = { x: mainX, y: contentTop, width: mainWidth, page: currentPage };
  let sidebarBottom = PAGE_HEIGHT - theme.margins.top;
  const newPage = (column) => {
    column.page = addPage();
    column.y = PAGE_HEIGHT - theme.margins.top;
    if (column.x > 0 && isSidebar) {
      column.y = PAGE_HEIGHT - theme.margins.top;
    }
  };
  const ensure = (column, needed) => {
    if (column.y - needed < theme.margins.bottom) {
      newPage(column);
      return true;
    }
    return false;
  };
  const lineHeight = (size) => size * theme.lineHeight;
  const wrapLogical = (text, width, size, bold) => {
    const output = [];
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
  const drawLine = (text, column, y, options, {
    align = "left"
  } = {}) => {
    const bold = options.bold ?? false;
    const tokens = tokensFor(text, bold);
    const spacing = options.spacing ?? 0;
    const width = measure(tokens, options.size, spacing);
    let x = column.x;
    if (align === "right") x = column.x + column.width - width;
    if (align === "center") x = column.x + (column.width - width) / 2;
    drawTokens(column.page, tokens, x, y, options.size, options.color ?? BODY_COLOR, spacing);
  };
  const drawParagraph = (text, column, options = { size: theme.bodySize }) => {
    const bold = options.bold ?? false;
    const indent = options.indent ?? 0;
    const width = column.width - indent;
    for (const line of wrapLogical(text, width, options.size, bold)) {
      const height = lineHeight(options.size);
      ensure(column, height);
      const rtl = isRtlText(line);
      const align = options.align ?? (rtl ? "right" : "left");
      if (options.hanging) {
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
  const drawHeading = (title, column) => {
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
        color: typeof ruleColor === "string" ? hexToRgb(ruleColor) : ruleColor
      });
      column.y -= 6;
    }
  };
  const renderEntry = (entry, column) => {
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
          indent: bullet ? 0 : 0
        });
      }
    }
    column.y -= theme.entryGap;
  };
  const renderList = (items, column) => {
    for (const item of items) {
      drawParagraph(item, column, { size: theme.bodySize, color: "#374151", hanging: true });
    }
  };
  const renderSection = (section, column) => {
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
      const column2 = {
        x: theme.margins.left,
        y: 0,
        width: PAGE_WIDTH - theme.margins.left - theme.margins.right,
        page: currentPage
      };
      const align2 = isRtlText(document.name) ? "right" : "left";
      let y2 = PAGE_HEIGHT - 36;
      for (const line of wrapLogical(document.name, column2.width, theme.nameSize, true)) {
        drawLine(line, column2, y2, { size: theme.nameSize, bold: true, color: "#ffffff" }, { align: align2 });
        y2 -= theme.nameSize + 6;
      }
      if (document.headline) {
        for (const line of wrapLogical(document.headline, column2.width, theme.headlineSize, false)) {
          drawLine(line, column2, y2, { size: theme.headlineSize, color: "#e5edff" }, { align: align2 });
          y2 -= theme.headlineSize + 7;
        }
      }
      if (document.contact.length > 0) {
        for (const line of wrapLogical(document.contact.join("   \xB7   "), column2.width, 8.6, false)) {
          drawLine(line, column2, y2, { size: 8.6, color: "#dbeafe" }, { align: align2 });
          y2 -= 12;
        }
      }
      mainColumn.y = PAGE_HEIGHT - bandHeight - 22;
      return;
    }
    if (theme.layout === "sidebar") {
      const x = 16;
      const width = sidebarWidth - 32;
      const sidebarRtl = isRtlText(document.name);
      const drawSide = (text, atY, size, color, bold) => {
        const tokens = tokensFor(text, bold);
        const tokenWidth = measure(tokens, size);
        drawTokens(currentPage, tokens, sidebarRtl ? sidebarWidth - 16 - tokenWidth : x, atY, size, color);
      };
      let y2 = PAGE_HEIGHT - 42;
      for (const line of wrapLogical(document.name, width, theme.nameSize, true)) {
        drawSide(line, y2, theme.nameSize, "#ffffff", true);
        y2 -= theme.nameSize + 2;
      }
      if (document.headline) {
        for (const line of wrapLogical(document.headline, width, theme.headlineSize, false)) {
          drawSide(line, y2, theme.headlineSize, "#f5d0fe", false);
          y2 -= theme.headlineSize + 3;
        }
      }
      y2 -= 8;
      currentPage.drawLine({
        start: { x, y: y2 + 4 },
        end: { x: x + width, y: y2 + 4 },
        thickness: 0.8,
        color: rgb(1, 1, 1),
        opacity: 0.45
      });
      y2 -= 10;
      for (const item of document.contact) {
        for (const line of wrapLogical(item, width, 8.4, false)) {
          drawSide(line, y2, 8.4, "#faf5ff", false);
          y2 -= 11.5;
        }
      }
      mainColumn.y = PAGE_HEIGHT - theme.margins.top;
      sidebarBottom = y2;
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
        for (const line of wrapLogical(document.contact.join("   \xB7   "), column.width, 9, false)) {
          drawLine(line, column, y, { size: 9, color: MUTED_COLOR }, { align: "center" });
          y -= 13;
        }
      }
      y -= 5;
      column.page.drawLine({
        start: { x: column.x + column.width / 2 - 34, y },
        end: { x: column.x + column.width / 2 + 34, y },
        thickness: 1.2,
        color: accent
      });
      mainColumn.y = y - 20;
      return;
    }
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
      for (const line of wrapLogical(document.contact.join("   \xB7   "), column.width, 9, false)) {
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
        color: theme.layout === "dense" ? accent : hexToRgb("#d1d5db")
      });
      y -= 16;
    } else {
      y -= 22;
    }
    mainColumn.y = y;
  };
  drawHeader();
  if (isSidebar) {
    const sideColumn = {
      x: 16,
      y: sidebarBottom - 10,
      width: sidebarWidth - 32,
      page: currentPage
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
function collectText(sections) {
  const parts = [];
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
function formatWarnings(chars) {
  if (chars.size === 0) return [];
  const sample = Array.from(chars).slice(0, 12).join(" ");
  return [
    `Some characters can't be rendered in PDF (${sample}). DOCX keeps the original text; use it if these characters matter.`
  ];
}
export {
  buildResumePdf
};
