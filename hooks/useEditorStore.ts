import { create } from "zustand";
import { SelectedElement, FileNode } from "@/types";

interface HistoryEntry {
  filePath: string;
  originalClasses: string;
  newClasses: string;
  timestamp: number;
}

interface PendingEdit {
  filePath: string;
  originalContent: string;
  newContent: string;
}

interface EditorState {
  // Project
  projectId: string | null;
  projectName: string;
  branch: string;

  // File tree
  fileTree: FileNode[];
  selectedFile: string | null;
  fileContent: string | null;
  fileContentLoading: boolean;

  // Selected element
  selectedElement: SelectedElement | null;

  // Pending edits (uncommitted)
  pendingEdits: Map<string, PendingEdit>;

  // History for undo/redo
  history: HistoryEntry[];
  historyIndex: number;

  // UI state
  isSaving: boolean;
  isCommitting: boolean;
  isImprovingAI: boolean;
  previewKey: number;

  // Actions
  setProject: (id: string, name: string, branch: string) => void;
  setFileTree: (tree: FileNode[]) => void;
  setSelectedFile: (path: string | null) => void;
  setFileContent: (content: string | null, loading?: boolean) => void;
  setSelectedElement: (el: SelectedElement | null) => void;
  applyClassChange: (filePath: string, oldClasses: string, newClasses: string, content: string) => void;
  addPendingEdit: (edit: PendingEdit) => void;
  clearPendingEdits: () => void;
  undo: () => HistoryEntry | null;
  redo: () => HistoryEntry | null;
  refreshPreview: () => void;
  setSaving: (v: boolean) => void;
  setCommitting: (v: boolean) => void;
  setImprovingAI: (v: boolean) => void;
}

export const useEditorStore = create<EditorState>((set, get) => ({
  projectId: null,
  projectName: "",
  branch: "main",
  fileTree: [],
  selectedFile: null,
  fileContent: null,
  fileContentLoading: false,
  selectedElement: null,
  pendingEdits: new Map(),
  history: [],
  historyIndex: -1,
  isSaving: false,
  isCommitting: false,
  isImprovingAI: false,
  previewKey: 0,

  setProject: (id, name, branch) =>
    set({ projectId: id, projectName: name, branch }),

  setFileTree: (tree) => set({ fileTree: tree }),

  setSelectedFile: (path) =>
    set({ selectedFile: path, selectedElement: null }),

  setFileContent: (content, loading = false) =>
    set((s) => ({ fileContent: content, fileContentLoading: loading, previewKey: s.previewKey + 1 })),

  setSelectedElement: (el) => set({ selectedElement: el }),

  applyClassChange: (filePath, oldClasses, newClasses, content) => {
    const { history, historyIndex, pendingEdits, selectedElement } = get();

    // Truncate forward history
    const newHistory = history.slice(0, historyIndex + 1);
    newHistory.push({ filePath, originalClasses: oldClasses, newClasses, timestamp: Date.now() });

    // Update pending edits — preserve the very first originalContent so undo has full baseline
    const existing = pendingEdits.get(filePath);
    const newEdits = new Map(pendingEdits);
    newEdits.set(filePath, {
      filePath,
      originalContent: existing?.originalContent ?? content,
      newContent: content,
    });

    // Keep selectedElement in sync with new classes so inspector reflects reality
    const updatedElement = selectedElement
      ? { ...selectedElement, currentClasses: newClasses }
      : null;

    set({
      history: newHistory,
      historyIndex: newHistory.length - 1,
      pendingEdits: newEdits,
      fileContent: content,
      selectedElement: updatedElement,
      // Do NOT increment previewKey — real-time updates go via PF_UPDATE_CLASSES postMessage
    });
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("uiforge:updateClasses", { detail: { newClasses } }));
    }
  },

  addPendingEdit: (edit) => {
    const { pendingEdits } = get();
    const newEdits = new Map(pendingEdits);
    newEdits.set(edit.filePath, edit);
    set({ pendingEdits: newEdits });
  },

  clearPendingEdits: () => set({ pendingEdits: new Map() }),

  undo: () => {
    const { history, historyIndex } = get();
    if (historyIndex < 0) return null;
    const entry = history[historyIndex];
    set({ historyIndex: historyIndex - 1 });
    return entry;
  },

  redo: () => {
    const { history, historyIndex } = get();
    if (historyIndex >= history.length - 1) return null;
    const entry = history[historyIndex + 1];
    set({ historyIndex: historyIndex + 1 });
    return entry;
  },

  refreshPreview: () => set((s) => ({ previewKey: s.previewKey + 1 })),

  setSaving: (v) => set({ isSaving: v }),
  setCommitting: (v) => set({ isCommitting: v }),
  setImprovingAI: (v) => set({ isImprovingAI: v }),
}));
