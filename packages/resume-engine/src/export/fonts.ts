import * as fontkitModule from "@pdf-lib/fontkit";
import { PDFDocument, PDFFont } from "pdf-lib";

/**
 * Font embedding for PDF export.
 *
 * This module is platform-neutral: callers supply font bytes (from a URL,
 * `node:fs`, a bundle, ...). Fetching and URL knowledge live in the app adapter
 * at `src/lib/export/fonts.ts`.
 *
 * All bundled fonts are Noto (SIL Open Font License).
 */

/**
 * @pdf-lib/fontkit ships an ES module with a single default export. Webpack
 * (Next.js) keeps that as `{ default: fontkit }`, while Node/Vite expose it as
 * the namespace itself. Normalize once so PDF embedding works in all of them.
 */
const fontkit = ((fontkitModule as unknown as { default?: unknown }).default ??
  fontkitModule) as Parameters<PDFDocument["registerFontkit"]>[0];

export interface PdfFontBytes {
  sans: Uint8Array;
  sansBold: Uint8Array;
  serif: Uint8Array;
  serifBold: Uint8Array;
  arabic: Uint8Array;
  arabicBold: Uint8Array;
  hebrew: Uint8Array;
  cjk?: Uint8Array;
}

export const FONT_URLS = {
  sans: "/fonts/NotoSans-Regular.ttf",
  sansBold: "/fonts/NotoSans-Bold.ttf",
  serif: "/fonts/NotoSerif-Regular.ttf",
  serifBold: "/fonts/NotoSerif-Bold.ttf",
  arabic: "/fonts/NotoSansArabic-Regular.ttf",
  arabicBold: "/fonts/NotoSansArabic-Bold.ttf",
  hebrew: "/fonts/NotoSansHebrew-Regular.ttf",
  cjk: "/fonts/NotoSansSC.ttf",
} as const;

export interface EmbeddedFonts {
  sans: PDFFont;
  sansBold: PDFFont;
  serif: PDFFont;
  serifBold: PDFFont;
  arabic: PDFFont;
  arabicBold: PDFFont;
  hebrew: PDFFont;
  cjk?: PDFFont;
  coverage: Map<PDFFont, Set<number>>;
}

export async function embedFonts(pdf: PDFDocument, bytes: PdfFontBytes): Promise<EmbeddedFonts> {
  pdf.registerFontkit(fontkit);

  const embed = async (data: Uint8Array) => pdf.embedFont(data, { subset: true });
  // Subsetting the CJK face through fontkit drops glyphs in PDF viewers
  // (verified with PDFium and PDF.js), so embed that face whole. It is a
  // large file, but only needed when the document actually contains CJK text.
  const embedWhole = async (data: Uint8Array) => pdf.embedFont(data, { subset: false });

  const [sans, sansBold, serif, serifBold, arabic, arabicBold, hebrew, cjk] = await Promise.all([
    embed(bytes.sans),
    embed(bytes.sansBold),
    embed(bytes.serif),
    embed(bytes.serifBold),
    embed(bytes.arabic),
    embed(bytes.arabicBold),
    embed(bytes.hebrew),
    bytes.cjk ? embedWhole(bytes.cjk) : Promise.resolve(undefined),
  ]);

  const fonts = { sans, sansBold, serif, serifBold, arabic, arabicBold, hebrew, cjk };
  const coverage = new Map<PDFFont, Set<number>>();
  for (const font of Object.values(fonts)) {
    if (font) coverage.set(font, new Set(font.getCharacterSet()));
  }
  return { ...fonts, coverage };
}

export function covers(fonts: EmbeddedFonts, font: PDFFont | undefined, codePoint: number): font is PDFFont {
  if (!font) return false;
  return fonts.coverage.get(font)?.has(codePoint) ?? false;
}
