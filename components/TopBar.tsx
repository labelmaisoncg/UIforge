"use client";

import { useEditorStore } from "@/hooks/useEditorStore";
import { useRouter } from "next/navigation";
import { Zap, Save, GitCommit, Sparkles, ChevronLeft, RotateCcw, RotateCw, Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { useCallback } from "react";

interface TopBarProps {
  projectId: string;
  onCommit: () => void;
}

export default function TopBar({ projectId, onCommit }: TopBarProps) {
  const router = useRouter();
  const { toast } = useToast();
  const {
    projectName,
    branch,
    pendingEdits,
    isSaving,
    isCommitting,
    isImprovingAI,
    selectedElement,
    fileContent,
    selectedFile,
    undo,
    redo,
    applyClassChange,
    setImprovingAI,
    setSaving,
  } = useEditorStore();

  const hasChanges = pendingEdits.size > 0;

  const handleSave = useCallback(async () => {
    if (!hasChanges) return;
    setSaving(true);
    // In a real impl, this would save a draft to the DB
    await new Promise((r) => setTimeout(r, 500));
    setSaving(false);
    toast({ title: "Changes saved locally" });
  }, [hasChanges, setSaving, toast]);

  const handleAIImprove = useCallback(async () => {
    if (!selectedElement) {
      toast({ title: "Select an element first", variant: "destructive" });
      return;
    }

    setImprovingAI(true);
    try {
      const res = await fetch("/api/ai/improve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          currentClasses: selectedElement.currentClasses,
          tagName: selectedElement.tagName,
        }),
      });

      const data = await res.json();
      if (data.improvedClasses && fileContent && selectedFile) {
        const oldClasses = selectedElement.currentClasses;
        // Use precise location-based replacement
        const { findLocationForClasses, replaceClassNameAtLocation } = await import("@/lib/sourceMapper");
        const { updateClassNameInSource } = await import("@/lib/tailwindParser");
        const loc = findLocationForClasses(fileContent, oldClasses, selectedElement.lineNumber);
        const newContent = loc
          ? replaceClassNameAtLocation(fileContent, loc, data.improvedClasses)
          : updateClassNameInSource(fileContent, oldClasses, data.improvedClasses);
        applyClassChange(selectedFile, oldClasses, data.improvedClasses, newContent);
        toast({ title: "AI improved the classes!", description: data.explanation });
      } else {
        throw new Error(data.error ?? "No improvement generated");
      }
    } catch (err) {
      toast({ title: "AI improvement failed", description: String(err), variant: "destructive" });
    } finally {
      setImprovingAI(false);
    }
  }, [selectedElement, fileContent, selectedFile, applyClassChange, setImprovingAI, toast]);

  const handleUndo = useCallback(() => {
    const entry = undo();
    if (entry) toast({ title: "Undone" });
    else toast({ title: "Nothing to undo" });
  }, [undo, toast]);

  const handleRedo = useCallback(() => {
    const entry = redo();
    if (entry) toast({ title: "Redone" });
    else toast({ title: "Nothing to redo" });
  }, [redo, toast]);

  return (
    <div className="h-[52px] flex items-center gap-3 px-4 bg-[#111] text-white">
      {/* Left: Logo + back */}
      <button
        onClick={() => router.push("/dashboard")}
        className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors mr-2"
      >
        <ChevronLeft className="w-4 h-4" />
        <div className="w-6 h-6 bg-indigo-500 rounded flex items-center justify-center">
          <Zap className="w-3.5 h-3.5" />
        </div>
      </button>

      {/* Project name */}
      <div className="flex items-center gap-2 min-w-0">
        <span className="font-semibold text-sm truncate max-w-[180px]">
          {projectName || "Loading…"}
        </span>
        {branch && (
          <span className="text-xs text-gray-500 bg-white/5 px-2 py-0.5 rounded-full">
            {branch}
          </span>
        )}
        {hasChanges && (
          <span className="text-xs text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-full">
            {pendingEdits.size} unsaved
          </span>
        )}
      </div>

      <div className="flex-1" />

      {/* Undo / Redo */}
      <div className="flex items-center gap-1">
        <button
          onClick={handleUndo}
          title="Undo (⌘Z)"
          className="p-1.5 text-gray-400 hover:text-white hover:bg-white/10 rounded transition-colors"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
        <button
          onClick={handleRedo}
          title="Redo (⌘⇧Z)"
          className="p-1.5 text-gray-400 hover:text-white hover:bg-white/10 rounded transition-colors"
        >
          <RotateCw className="w-4 h-4" />
        </button>
      </div>

      <div className="w-px h-5 bg-white/10" />

      {/* AI Improve */}
      <button
        onClick={handleAIImprove}
        disabled={isImprovingAI || !selectedElement}
        className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium bg-violet-500/10 hover:bg-violet-500/20 text-violet-400 border border-violet-500/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {isImprovingAI ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Sparkles className="w-3.5 h-3.5" />
        )}
        AI Improve
      </button>

      {/* Save */}
      <button
        onClick={handleSave}
        disabled={isSaving || !hasChanges}
        className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium bg-white/5 hover:bg-white/10 text-gray-300 border border-white/10 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
      >
        {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
        Save
      </button>

      {/* Commit */}
      <button
        onClick={onCommit}
        disabled={isCommitting || !hasChanges}
        className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium bg-indigo-500 hover:bg-indigo-600 text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
      >
        {isCommitting ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <GitCommit className="w-3.5 h-3.5" />
        )}
        Commit
      </button>
    </div>
  );
}
