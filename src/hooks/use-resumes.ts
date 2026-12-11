"use client";

import { useShallow } from "zustand/react/shallow";
import { useResumesStore } from "@/stores/resumes.store";

export function useResumes() {
  return useResumesStore((s) => s.resumes);
}

export function useResume(id: string | undefined) {
  return useResumesStore((s) => (id ? s.resumes.find((r) => r.id === id) : undefined));
}

/**
 * Returns a stable actions object.
 *
 * Returning a fresh object literal from a zustand selector makes
 * `useSyncExternalStore` see a new snapshot on every render, which sends React
 * into an infinite update loop (error #185). `useShallow` compares the fields,
 * so the object identity only changes when an action actually does.
 */
export function useResumesActions() {
  return useResumesStore(
    useShallow((s) => ({
      createResume: s.createResume,
      updateResume: s.updateResume,
      deleteResume: s.deleteResume,
      addSection: s.addSection,
      updateSection: s.updateSection,
      deleteSection: s.deleteSection,
    }))
  );
}
