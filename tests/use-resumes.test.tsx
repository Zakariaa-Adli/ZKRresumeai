import { fireEvent, render, renderHook, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { useResume, useResumes, useResumesActions } from "@/hooks/use-resumes";
import { useResumesStore } from "@/stores/resumes.store";
import { createDemoResume } from "@/data/demo-resume";

function resetStore() {
  useResumesStore.setState({ resumes: [createDemoResume()] });
}

describe("resume store hooks", () => {
  beforeEach(resetStore);

  it("returns a stable actions object across renders (React #185 regression)", () => {
    const { result, rerender } = renderHook(() => useResumesActions());
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
    rerender();
    expect(result.current).toBe(first);
  });

  it("returns a stable resume list when nothing changes", () => {
    const { result, rerender } = renderHook(() => useResumes());
    const first = result.current;
    rerender();
    expect(result.current).toBe(first);
  });

  it("renders and updates a resume without looping", () => {
    function Harness() {
      const resume = useResume("demo-resume-1");
      const { updateResume } = useResumesActions();
      if (!resume) return <p>missing</p>;
      return (
        <button type="button" onClick={() => updateResume("demo-resume-1", { title: "Renamed Resume" })}>
          {resume.title}
        </button>
      );
    }

    render(<Harness />);
    expect(screen.getByRole("button").textContent).toBe("Product Designer Resume");
    fireEvent.click(screen.getByRole("button"));
    expect(screen.getByRole("button").textContent).toBe("Renamed Resume");
    expect(useResumesStore.getState().getResume("demo-resume-1")?.title).toBe("Renamed Resume");
  });

  it("keeps the selected resume available by id", () => {
    const { result } = renderHook(() => useResume("demo-resume-1"));
    expect(result.current?.title).toBe("Product Designer Resume");
  });
});
