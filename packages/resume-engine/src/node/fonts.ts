import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";

import { FONT_URLS, type PdfFontBytes } from "../export/fonts";

/**
 * Node font adapter for the CLI.
 *
 * The engine renderer only needs bytes. This module finds the bundled Noto TTFs
 * on disk and reads them; it is deliberately outside the portable core so the
 * browser bundle never sees `node:fs`.
 */

export const REQUIRED_FONTS = {
  sans: path.basename(FONT_URLS.sans),
  sansBold: path.basename(FONT_URLS.sansBold),
  serif: path.basename(FONT_URLS.serif),
  serifBold: path.basename(FONT_URLS.serifBold),
  arabic: path.basename(FONT_URLS.arabic),
  arabicBold: path.basename(FONT_URLS.arabicBold),
  hebrew: path.basename(FONT_URLS.hebrew),
  cjk: path.basename(FONT_URLS.cjk),
} as const;

const PACKAGE_ROOT = path.resolve(__dirname, "..");
const REPO_ROOT = path.resolve(PACKAGE_ROOT, "..", "..");

/** Returns the first font directory that exists, or undefined with candidates for the error message. */
export function resolveFontDirectory(explicit?: string): { dir?: string; candidates: string[] } {
  // An explicit directory is authoritative: never silently fall back to a
  // different font set when the caller chose one.
  if (explicit) {
    return existsSync(path.join(explicit, REQUIRED_FONTS.sans))
      ? { dir: explicit, candidates: [explicit] }
      : { candidates: [explicit] };
  }
  const candidates = [
    process.env.ZKR_FONT_DIR,
    path.join(PACKAGE_ROOT, "assets", "fonts"),
    path.join(REPO_ROOT, "public", "fonts"),
    path.join(process.cwd(), "public", "fonts"),
  ].filter((value): value is string => Boolean(value));

  for (const candidate of candidates) {
    if (existsSync(path.join(candidate, REQUIRED_FONTS.sans))) return { dir: candidate, candidates };
  }
  return { candidates: [...new Set(candidates)] };
}

/** Reads the font bytes needed for a document, including CJK only when requested. */
export async function loadNodeFontBytes(dir: string, options: { cjk?: boolean } = {}): Promise<PdfFontBytes> {
  const names = Object.entries(REQUIRED_FONTS).filter(([key]) => key !== "cjk" || options.cjk);
  const entries = await Promise.all(
    names.map(async ([key, filename]) => {
      const file = path.join(dir, filename);
      try {
        const buffer = await readFile(file);
        return [key, new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength)] as const;
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        throw new Error(`Cannot read font ${file}: ${detail}`);
      }
    })
  );
  return Object.fromEntries(entries) as unknown as PdfFontBytes;
}
