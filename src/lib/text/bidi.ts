import { isArabicMark, reverseClusters, shapeArabic } from "@/lib/text/arabic";

/**
 * A small, dependency-free approximation of the Unicode bidi algorithm, enough
 * for resumes: Arabic/Hebrew runs are shaped and reversed, Latin and numbers
 * keep their order, and mixed lines read correctly.
 */

export type TextScript = "arabic" | "hebrew" | "latin" | "cjk";
export type TextDirection = "rtl" | "ltr" | "neutral";

export interface VisualRun {
  text: string;
  script: TextScript;
  rtl: boolean;
}

const ARABIC =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const HEBREW = /[\u0590-\u05FF\uFB1D-\uFB4F]/;
const CJK =
  /[\u2E80-\u2FDF\u3040-\u30FF\u3100-\u31BF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uAC00-\uD7AF\uFF01-\uFF60]/;
const LETTER_OR_NUMBER = /[\p{L}\p{N}]/u;

export function scriptOf(char: string): TextScript {
  if (ARABIC.test(char)) return "arabic";
  if (HEBREW.test(char)) return "hebrew";
  if (CJK.test(char)) return "cjk";
  return "latin";
}

function directionOf(char: string): TextDirection {
  if (ARABIC.test(char) || HEBREW.test(char)) return "rtl";
  if (LETTER_OR_NUMBER.test(char)) return "ltr";
  return "neutral";
}

export function isRtlScript(char: string): boolean {
  return ARABIC.test(char) || HEBREW.test(char);
}

interface Segment {
  text: string;
  dir: TextDirection;
}

function segmentText(text: string): Segment[] {
  const segments: Segment[] = [];
  for (const char of text) {
    const dir = directionOf(char);
    const last = segments[segments.length - 1];
    if (last && last.dir === dir) last.text += char;
    else segments.push({ text: char, dir });
  }
  return segments;
}

function resolveNeutrals(segments: Segment[], base: "rtl" | "ltr"): Segment[] {
  return segments.map((segment, index) => {
    if (segment.dir !== "neutral") return segment;
    let before: TextDirection = "neutral";
    for (let i = index - 1; i >= 0; i -= 1) {
      if (segments[i].dir !== "neutral") {
        before = segments[i].dir;
        break;
      }
    }
    let after: TextDirection = "neutral";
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

function mergeSegments(segments: Segment[]): Segment[] {
  const merged: Segment[] = [];
  for (const segment of segments) {
    if (!segment.text) continue;
    const last = merged[merged.length - 1];
    if (last && last.dir === segment.dir) last.text += segment.text;
    else merged.push({ ...segment });
  }
  return merged;
}

export function splitByScript(text: string): Array<{ text: string; script: TextScript }> {
  const parts: Array<{ text: string; script: TextScript }> = [];
  for (const char of text) {
    const script = scriptOf(char);
    const last = parts[parts.length - 1];
    if (last && last.script === script) last.text += char;
    else parts.push({ text: char, script });
  }
  return parts;
}

/** Base direction from the first strong character. */
export function baseDirection(text: string): "rtl" | "ltr" {
  for (const char of text) {
    if (isRtlScript(char)) return "rtl";
    if (LETTER_OR_NUMBER.test(char)) return "ltr";
  }
  return "ltr";
}

/**
 * Converts a logical-order line into visual-order runs. Each run is drawn left
 * to right with the font matching its script.
 */
export function toVisualRuns(line: string): VisualRun[] {
  if (!line) return [];
  const base = baseDirection(line);
  const segments = mergeSegments(resolveNeutrals(segmentText(line), base));
  const ordered = base === "rtl" ? segments.slice().reverse() : segments;

  const runs: VisualRun[] = [];

  for (const segment of ordered) {
    if (segment.dir === "ltr") {
      for (const part of splitByScript(segment.text)) {
        runs.push({ text: part.text, script: part.script, rtl: false });
      }
      continue;
    }

    // RTL: shape Arabic, keep Hebrew as-is, then reverse the visual order.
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

function mergeRuns(runs: VisualRun[]): VisualRun[] {
  const merged: VisualRun[] = [];
  for (const run of runs) {
    if (!run.text) continue;
    const last = merged[merged.length - 1];
    if (last && last.rtl === run.rtl && last.script === run.script) last.text += run.text;
    else merged.push({ ...run });
  }
  return merged;
}

/** Removes combining marks that would otherwise float after reversal. */
export function stripArabicMarks(text: string): string {
  let result = "";
  for (const char of text) {
    const codePoint = char.codePointAt(0);
    if (codePoint !== undefined && isArabicMark(codePoint)) continue;
    result += char;
  }
  return result;
}
