"use client";

import { useState, useCallback } from "react";
import { useEditorStore } from "@/hooks/useEditorStore";

/**
 * Copy / paste styles between elements.
 * Stored in module-level state so it persists across re-renders.
 */
let copiedClasses: string | null = null;

export function useStyleClipboard() {
  const [hasCopy, setHasCopy] = useState(!!copiedClasses);
  const { selectedElement, fileContent, selectedFile, applyClassChange } = useEditorStore();

  const copy = useCallback(() => {
    if (!selectedElement) return false;
    copiedClasses = selectedElement.currentClasses;
    setHasCopy(true);
    return true;
  }, [selectedElement]);

  const paste = useCallback(async () => {
    if (!copiedClasses || !selectedElement || !fileContent || !selectedFile) return false;

    const oldClasses = selectedElement.currentClasses;
    const newClasses = copiedClasses;
    if (newClasses === oldClasses) return false;

    const { findLocationForClasses, replaceClassNameAtLocation } = await import("@/lib/sourceMapper");
    const { updateClassNameInSource } = await import("@/lib/tailwindParser");

    const loc = findLocationForClasses(fileContent, oldClasses, selectedElement.lineNumber);
    const newContent = loc
      ? replaceClassNameAtLocation(fileContent, loc, newClasses)
      : updateClassNameInSource(fileContent, oldClasses, newClasses);

    applyClassChange(selectedFile, oldClasses, newClasses, newContent);
    return true;
  }, [selectedElement, fileContent, selectedFile, applyClassChange]);

  const clear = useCallback(() => {
    copiedClasses = null;
    setHasCopy(false);
  }, []);

  return { copy, paste, clear, hasCopy, copiedClasses };
}
