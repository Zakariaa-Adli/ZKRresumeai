import { describe, expect, it } from "vitest";
import { shapeArabic } from "@/lib/text/arabic";
import { baseDirection, scriptOf, toVisualRuns } from "@/lib/text/bidi";

const PRESENTATION_FORM = /[\uFE70-\uFEFF]/;

describe("Arabic shaping", () => {
  it("replaces letters with contextual presentation forms", () => {
    const shaped = shapeArabic("محمد");
    expect(shaped).toHaveLength(4);
    for (const char of shaped) {
      expect(char).toMatch(PRESENTATION_FORM);
    }
  });

  it("uses initial, medial and final forms according to neighbours", () => {
    // م(initial) ح(medial) م(medial) د(final)
    expect(shapeArabic("محمد")).toBe("\uFEE3\uFEA4\uFEE4\uFEAA");
  });

  it("forms the lam-alef ligature", () => {
    const shaped = shapeArabic("سلام");
    expect(Array.from(shaped).some((char) => ["\uFEFB", "\uFEFC"].includes(char))).toBe(true);
  });

  it("leaves Latin text untouched", () => {
    expect(shapeArabic("Alex Rivera")).toBe("Alex Rivera");
  });
});

describe("bidi runs", () => {
  it("keeps Latin text in logical order", () => {
    const runs = toVisualRuns("Hello world");
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({ text: "Hello world", rtl: false, script: "latin" });
  });

  it("returns an RTL run for Arabic", () => {
    const runs = toVisualRuns("محمد");
    expect(runs).toHaveLength(1);
    expect(runs[0].rtl).toBe(true);
    expect(runs[0].script).toBe("arabic");
    expect(runs[0].text).toMatch(PRESENTATION_FORM);
  });

  it("keeps digits readable in an Arabic sentence", () => {
    const runs = toVisualRuns("خبرة 2024");
    expect(runs[0]).toMatchObject({ text: "2024", rtl: false, script: "latin" });
    expect(runs.some((run) => run.script === "arabic" && run.rtl)).toBe(true);
  });

  it("reverses Hebrew without shaping", () => {
    const runs = toVisualRuns("שלום");
    expect(runs[0].text).toBe("םולש");
  });

  it("keeps CJK in its original order", () => {
    const runs = toVisualRuns("李雷");
    expect(runs[0]).toMatchObject({ text: "李雷", rtl: false, script: "cjk" });
  });

  it("detects base direction from the first strong character", () => {
    expect(baseDirection("محمد")).toBe("rtl");
    expect(baseDirection("Alex")).toBe("ltr");
    expect(scriptOf("م")).toBe("arabic");
    expect(scriptOf("李")).toBe("cjk");
    expect(scriptOf("é")).toBe("latin");
  });
});
