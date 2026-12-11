/**
 * Arabic shaping using Unicode presentation forms.
 *
 * PDF has no text-shaping engine: drawing U+0645 (م) directly renders an
 * isolated letter and loses the connection to its neighbours. This module maps
 * Arabic letters to their contextual presentation forms (isolated / final /
 * initial / medial) and handles the lam-alef ligatures.
 *
 * Joining classes are derived from the available forms: four forms means the
 * letter joins on both sides, two means it only joins to the previous letter,
 * and one means it never joins.
 */

const LAM = 0x0644;
const TATWEEL = 0x0640;

type Forms = readonly number[];

// Order: isolated, final, initial, medial.
const FORMS: Record<number, Forms> = {
  0x0621: [0xfe80], // ء
  0x0622: [0xfe81, 0xfe82], // آ
  0x0623: [0xfe83, 0xfe84], // أ
  0x0624: [0xfe85, 0xfe86], // ؤ
  0x0625: [0xfe87, 0xfe88], // إ
  0x0626: [0xfe89, 0xfe8a, 0xfe8b, 0xfe8c], // ئ
  0x0627: [0xfe8d, 0xfe8e], // ا
  0x0628: [0xfe8f, 0xfe90, 0xfe91, 0xfe92], // ب
  0x0629: [0xfe93, 0xfe94], // ة
  0x062a: [0xfe95, 0xfe96, 0xfe97, 0xfe98], // ت
  0x062b: [0xfe99, 0xfe9a, 0xfe9b, 0xfe9c], // ث
  0x062c: [0xfe9d, 0xfe9e, 0xfe9f, 0xfea0], // ج
  0x062d: [0xfea1, 0xfea2, 0xfea3, 0xfea4], // ح
  0x062e: [0xfea5, 0xfea6, 0xfea7, 0xfea8], // خ
  0x062f: [0xfea9, 0xfeaa], // د
  0x0630: [0xfeab, 0xfeac], // ذ
  0x0631: [0xfead, 0xfeae], // ر
  0x0632: [0xfeaf, 0xfeb0], // ز
  0x0633: [0xfeb1, 0xfeb2, 0xfeb3, 0xfeb4], // س
  0x0634: [0xfeb5, 0xfeb6, 0xfeb7, 0xfeb8], // ش
  0x0635: [0xfeb9, 0xfeba, 0xfebb, 0xfebc], // ص
  0x0636: [0xfebd, 0xfebe, 0xfebf, 0xfec0], // ض
  0x0637: [0xfec1, 0xfec2, 0xfec3, 0xfec4], // ط
  0x0638: [0xfec5, 0xfec6, 0xfec7, 0xfec8], // ظ
  0x0639: [0xfec9, 0xfeca, 0xfecb, 0xfecc], // ع
  0x063a: [0xfecd, 0xfece, 0xfecf, 0xfed0], // غ
  0x0641: [0xfed1, 0xfed2, 0xfed3, 0xfed4], // ف
  0x0642: [0xfed5, 0xfed6, 0xfed7, 0xfed8], // ق
  0x0643: [0xfed9, 0xfeda, 0xfedb, 0xfedc], // ك
  0x0644: [0xfedd, 0xfede, 0xfedf, 0xfee0], // ل
  0x0645: [0xfee1, 0xfee2, 0xfee3, 0xfee4], // م
  0x0646: [0xfee5, 0xfee6, 0xfee7, 0xfee8], // ن
  0x0647: [0xfee9, 0xfeea, 0xfeeb, 0xfeec], // ه
  0x0648: [0xfeed, 0xfeee], // و
  0x0649: [0xfeef, 0xfef0], // ى
  0x064a: [0xfef1, 0xfef2, 0xfef3, 0xfef4], // ي
  // Persian / Urdu letters
  0x0679: [0xfb66, 0xfb67, 0xfb68, 0xfb69], // ٹ
  0x067e: [0xfb56, 0xfb57, 0xfb58, 0xfb59], // پ
  0x0686: [0xfb7a, 0xfb7b, 0xfb7c, 0xfb7d], // چ
  0x0688: [0xfb88, 0xfb89], // ڈ
  0x0691: [0xfb8c, 0xfb8d], // ڑ
  0x0698: [0xfb8a, 0xfb8b], // ژ
  0x06a9: [0xfb8e, 0xfb8f, 0xfb90, 0xfb91], // ک
  0x06af: [0xfb92, 0xfb93, 0xfb94, 0xfb95], // گ
  0x06ba: [0xfb9e, 0xfb9f], // ں
  0x06be: [0xfbaa, 0xfbab, 0xfbac, 0xfbad], // ھ
  0x06c1: [0xfba6, 0xfba7, 0xfba8, 0xfba9], // ہ
  0x06cc: [0xfbfc, 0xfbfd, 0xfbfe, 0xfbff], // ی
  0x06d2: [0xfbae, 0xfbaf], // ے
};

// Lam-alef ligatures: [isolated, final].
const LAM_ALEF: Record<number, readonly [number, number]> = {
  0x0622: [0xfef5, 0xfef6],
  0x0623: [0xfef7, 0xfef8],
  0x0625: [0xfef9, 0xfefa],
  0x0627: [0xfefb, 0xfefc],
};

export function isArabicMark(codePoint: number): boolean {
  return (
    (codePoint >= 0x0610 && codePoint <= 0x061a) ||
    (codePoint >= 0x064b && codePoint <= 0x065f) ||
    codePoint === 0x0670 ||
    (codePoint >= 0x06d6 && codePoint <= 0x06dc) ||
    (codePoint >= 0x06df && codePoint <= 0x06e4) ||
    (codePoint >= 0x06e7 && codePoint <= 0x06e8) ||
    (codePoint >= 0x06ea && codePoint <= 0x06ed) ||
    (codePoint >= 0x08d3 && codePoint <= 0x08e1) ||
    (codePoint >= 0x08e3 && codePoint <= 0x08ff)
  );
}

function canJoinNext(codePoint: number): boolean {
  if (codePoint === TATWEEL) return true;
  const forms = FORMS[codePoint];
  return forms !== undefined && forms.length === 4;
}

function canJoinPrev(codePoint: number): boolean {
  if (codePoint === TATWEEL) return true;
  const forms = FORMS[codePoint];
  return forms !== undefined && forms.length >= 2;
}

interface Cluster {
  base: number;
  marks: number[];
}

/** Splits text into base-letter clusters with their combining marks attached. */
export function toClusters(text: string): Cluster[] {
  const clusters: Cluster[] = [];
  for (const char of text) {
    const codePoint = char.codePointAt(0);
    if (codePoint === undefined) continue;
    if (isArabicMark(codePoint) && clusters.length > 0) {
      clusters[clusters.length - 1].marks.push(codePoint);
      continue;
    }
    clusters.push({ base: codePoint, marks: [] });
  }
  return clusters;
}

/** Reverses a shaped RTL string while keeping combining marks with their base. */
export function reverseClusters(text: string): string {
  const clusters = toClusters(text);
  let result = "";
  for (let index = clusters.length - 1; index >= 0; index -= 1) {
    const cluster = clusters[index];
    result += String.fromCodePoint(cluster.base);
    for (const mark of cluster.marks) result += String.fromCodePoint(mark);
  }
  return result;
}

/**
 * Returns text with Arabic letters replaced by their contextual presentation
 * forms. The result is still in logical order; `reverseClusters` produces the
 * visual order for an RTL run.
 */
export function shapeArabic(text: string): string {
  const clusters = toClusters(text);
  let result = "";

  for (let index = 0; index < clusters.length; index += 1) {
    const cluster = clusters[index];
    const nextCluster = clusters[index + 1];

    const ligature = nextCluster ? LAM_ALEF[nextCluster.base] : undefined;
    if (cluster.base === LAM && nextCluster && ligature) {
      const previousJoins = index > 0 && canJoinNext(clusters[index - 1].base);
      result += String.fromCodePoint(previousJoins ? ligature[1] : ligature[0]);
      index += 1; // Consume the alef.
      continue;
    }

    const forms = FORMS[cluster.base];
    if (!forms) {
      result += String.fromCodePoint(cluster.base);
      for (const mark of cluster.marks) result += String.fromCodePoint(mark);
      continue;
    }

    const previousJoins = index > 0 && canJoinNext(clusters[index - 1].base);
    const nextJoins = nextCluster !== undefined && canJoinPrev(nextCluster.base);

    let form: number;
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
