import type { PdfFontBytes } from "@zkr/resume-engine/export/fonts";

/**
 * Browser font loader for PDF export.
 *
 * The renderer and the embedding logic live in the portable engine; this
 * adapter knows where the app serves the bundled Noto fonts and fetches them
 * on demand. Fonts are cached per URL, and the large CJK face is only fetched
 * when the document actually contains CJK text.
 */

export { FONT_URLS, covers, embedFonts } from "@zkr/resume-engine/export/fonts";
export type { EmbeddedFonts, PdfFontBytes } from "@zkr/resume-engine/export/fonts";

import { FONT_URLS } from "@zkr/resume-engine/export/fonts";

const cache = new Map<string, Promise<Uint8Array>>();

export async function fetchFont(url: string): Promise<Uint8Array> {
  const cached = cache.get(url);
  if (cached) return cached;
  const promise = fetch(url).then(async (response) => {
    if (!response.ok) throw new Error(`Could not load font ${url} (HTTP ${response.status})`);
    return new Uint8Array(await response.arrayBuffer());
  });
  cache.set(url, promise);
  return promise;
}

export async function loadPdfFontBytes(options: { cjk?: boolean } = {}): Promise<PdfFontBytes> {
  const [sans, sansBold, serif, serifBold, arabic, arabicBold, hebrew, cjk] = await Promise.all([
    fetchFont(FONT_URLS.sans),
    fetchFont(FONT_URLS.sansBold),
    fetchFont(FONT_URLS.serif),
    fetchFont(FONT_URLS.serifBold),
    fetchFont(FONT_URLS.arabic),
    fetchFont(FONT_URLS.arabicBold),
    fetchFont(FONT_URLS.hebrew),
    options.cjk ? fetchFont(FONT_URLS.cjk) : Promise.resolve(undefined),
  ]);
  return { sans, sansBold, serif, serifBold, arabic, arabicBold, hebrew, cjk };
}
