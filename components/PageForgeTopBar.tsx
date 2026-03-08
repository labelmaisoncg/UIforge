"use client";

import { useEditorStore } from "@/hooks/useEditorStore";
import { useRouter } from "next/navigation";
import { Zap, GitCommit, Sparkles, ChevronLeft, RotateCcw, RotateCw, Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { useCallback } from "react";
import { DetectedPage } from "@/lib/pageScanner";

interface PageForgeTopBarProps {
  projectId: string;
  selectedPage: DetectedPage | null;
  onCommit: () => void;
}

export default function PageForgeTopBar({ projectId, selectedPage, onCommit }: PageForgeTopBarProps) {
  const router = useRouter();
  const { toast } = useToast();
  const {
    projectName,
    pendingEdits,
    isCommitting,
    isImprovingAI,
    selectedElement,
    fileContent,
    selectedFile,
    undo,
    redo,
    applyClassChange,
    setImprovingAI,
  } = useEditorStore();

  const hasChanges = pendingEdits.size > 0;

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
      if (data.improvedClasses && fileContent && selectedElement.filePath) {
        const { findLocationForClasses, replaceClassNameAtLocation } = await import("@/lib/sourceMapper");
        const { updateClassNameInSource } = await import("@/lib/tailwindParser");
        const loc = findLocationForClasses(fileContent, selectedElement.currentClasses, selectedElement.lineNumber);
        const newContent = loc
          ? replaceClassNameAtLocation(fileContent, loc, data.improvedClasses)
          : updateClassNameInSource(fileContent, selectedElement.currentClasses, data.improvedClasses);
        applyClassChange(selectedElement.filePath, selectedElement.currentClasses, data.improvedClasses, newContent);
        toast({ title: "AI improved!", description: data.explanation });
      }
    } catch (err) {
      toast({ title: "AI failed", description: String(err), variant: "destructive" });
    } finally {
      setImprovingAI(false);
    }
  }, [selectedElement, fileContent, applyClassChange, setImprovingAI, toast]);

  return (
    <div className="h-[52px] flex items-center gap-3 px-4 bg-[#111] border-b border-white/10 text-white shrink-0">
      {/* Back */}
      <button
        onClick={() => router.push("/dashboard")}
        className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors"
      >
        <ChevronLeft className="w-4 h-4" />
        <div className="w-6 h-6 bg-indigo-500 rounded flex items-center justify-center">
          <Zap className="w-3.5 h-3.5" />
        </div>
      </button>

      {/* Project + page breadcrumb */}
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-sm font-semibold text-gray-300 truncate max-w-[120px]">
          {projectName || "…"}
        </span>
        {selectedPage && (
          <>
            <span className="text-gray-600">/</span>
            <span className="flex items-center gap-1.5 text-sm font-semibold text-white">
              <span>{selectedPage.icon}</span>
              {selectedPage.label}
            </span>
          </>
        )}
        {hasChanges && (
          <span className="text-xs text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-full shrink-0">
            {pendingEdits.size} unsaved
          </span>
        )}
      </div>

      <div className="flex-1" />

      {/* Undo / Redo */}
      <div className="flex items-center gap-1">
        <button onClick={() => { undo(); toast({ title: "Undone" }); }}
          className="p-1.5 text-gray-400 hover:text-white hover:bg-white/10 rounded transition-colors" title="Undo (⌘Z)">
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
        <button onClick={() => { redo(); toast({ title: "Redone" }); }}
          className="p-1.5 text-gray-400 hover:text-white hover:bg-white/10 rounded transition-colors" title="Redo (⌘⇧Z)">
          <RotateCw className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="w-px h-5 bg-white/10" />

      {/* AI Improve */}
      <button
        onClick={handleAIImprove}
        disabled={isImprovingAI || !selectedElement}
        className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium bg-violet-500/10 hover:bg-violet-500/20 text-violet-400 border border-violet-500/20 transition-all disabled:opacity-40 disabled:cursor-not-allowed"
      >
        <span key={isImprovingAI ? "loading" : "ready"} className="inline-flex shrink-0">
          {isImprovingAI ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
        </span>
        AI Improve
      </button>

      {/* Publish */}
      <button
        onClick={onCommit}
        disabled={isCommitting || !hasChanges}
        className="flex items-center gap-2 px-4 py-1.5 rounded-lg text-sm font-semibold bg-indigo-500 hover:bg-indigo-600 text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-sm shadow-indigo-500/30"
      >
        <span key={isCommitting ? "loading" : "ready"} className="inline-flex shrink-0">
          {isCommitting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <GitCommit className="w-3.5 h-3.5" />}
        </span>
        Publish
      </button>
    </div>
  );
}
