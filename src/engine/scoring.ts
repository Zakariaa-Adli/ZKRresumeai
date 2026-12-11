/**
 * Deterministic, offline resume scoring and keyword matching.
 *
 * These heuristics used to live in the Next.js app's "AI tools" panel. They are
 * pure functions over text, so they live in the engine and the app simply
 * re-exports them. No network calls, no external dependency, no randomness:
 * the same input always produces the same output.
 */

const STOP_WORDS = new Set([
  "the", "a", "an", "and", "or", "of", "to", "in", "on", "for", "with", "is",
  "are", "we", "you", "our", "your", "as", "at", "by", "be", "will", "this",
  "that", "it", "from", "have", "has", "who", "which", "their", "they",
]);

/** Extracts the most frequent meaningful words, in deterministic order. */
export function extractKeywords(text: string, limit: number = 10): string[] {
  const counts = new Map<string, number>();
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9+.#\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));

  for (const word of words) {
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([word]) => word);
}

export interface AtsOptimizeResult {
  optimizedText: string;
  matchedKeywords: string[];
  missingKeywords: string[];
  score: number;
}

/** Compares a resume against a job description by keyword overlap. */
export function atsOptimize(dto: { resumeText: string; jobDescription: string }): AtsOptimizeResult {
  const jobKeywords = extractKeywords(dto.jobDescription, 15);
  const resumeLower = dto.resumeText.toLowerCase();
  const matched = jobKeywords.filter((kw) => resumeLower.includes(kw));
  const missing = jobKeywords.filter((kw) => !resumeLower.includes(kw));
  const score = Math.round((matched.length / Math.max(jobKeywords.length, 1)) * 100);

  return {
    optimizedText: dto.resumeText,
    matchedKeywords: matched,
    missingKeywords: missing.slice(0, 10),
    score,
  };
}

export interface ResumeScoreResult {
  score: number;
  feedback: Record<string, number>;
  suggestions: string[];
}

/** Lightweight, explainable resume score. Zero means "not measured". */
export function scoreResume(dto: { resumeText: string; jobDescription?: string }): ResumeScoreResult {
  const wordCount = dto.resumeText.trim().split(/\s+/).filter(Boolean).length;
  const hasNumbers = /\d/.test(dto.resumeText);
  const hasActionVerbs =
    /\b(led|built|launched|designed|managed|improved|increased|reduced|delivered|created)\b/i.test(dto.resumeText);

  const structure = Math.min(100, 60 + (wordCount > 150 ? 20 : 0) + (wordCount > 300 ? 10 : 0));
  const impact = hasNumbers ? 85 : 55;
  const formatting = wordCount > 50 ? 82 : 60;
  let keywords = 70;

  if (dto.jobDescription) {
    const jobKeywords = extractKeywords(dto.jobDescription, 15);
    const resumeLower = dto.resumeText.toLowerCase();
    const matched = jobKeywords.filter((kw) => resumeLower.includes(kw));
    keywords = Math.round((matched.length / Math.max(jobKeywords.length, 1)) * 100);
  }

  const score = Math.round((structure + impact + formatting + keywords) / 4);

  return {
    score,
    feedback: { structure, keywords, impact, formatting },
    suggestions: [
      !hasActionVerbs ? "Start bullet points with strong action verbs (Led, Built, Launched)." : null,
      !hasNumbers ? "Add measurable results and numbers to quantify your impact." : null,
      wordCount < 150 ? "Your resume looks short — consider adding more detail to key roles." : null,
    ].filter((s): s is string => !!s),
  };
}
