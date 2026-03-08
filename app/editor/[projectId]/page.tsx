"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useCallback } from "react";
import { DndProvider } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";
import { useEditorStore } from "@/hooks/useEditorStore";
import CodePolishTopBar from "@/components/CodePolishTopBar";
import PageSelector from "@/components/PageSelector";
import ComponentLibrary from "@/components/ComponentLibrary";
import ElementTree from "@/components/ElementTree";
import PageCanvas from "@/components/PageCanvas";
import DesignInspector from "@/components/DesignInspector";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { DetectedPage } from "@/lib/pageScanner";
import { DetectedElement } from "@/lib/elementDetector";
import { useToast } from "@/components/ui/use-toast";
import AIChat from "@/components/AIChat";

export default function EditorPage({ params }: { params: { projectId: string } }) {
  const projectId = params?.projectId ?? "";
  const { data: session, status } = useSession();
  const router = useRouter();
  const { toast } = useToast();

  const {
    fileContent,
    setProject,
    setSelectedElement,
    setFileContent,
    addPendingEdit,
    refreshPreview,
    pendingEdits,
    setCommitting,
    clearPendingEdits,
    undo,
    redo,
  } = useEditorStore();

  const [selectedPage, setSelectedPage] = useState<DetectedPage | null>(null);
  const [elements, setElements] = useState<DetectedElement[]>([]);
  const [pageLoading, setPageLoading] = useState(false);
  const [leftTab, setLeftTab] = useState<"pages" | "components" | "tree">("pages");

  useEffect(() => {
    if (status === "unauthenticated") router.push("/");
  }, [status, router]);

  useEffect(() => {
    if (!projectId && status !== "loading") router.push("/dashboard");
  }, [projectId, status, router]);

  // Load project metadata
  useEffect(() => {
    if (!session) return;
    fetch(`/api/projects/${projectId}`)
      .then(async (r) => {
        const text = await r.text();
        if (!r.ok) {
          if (r.status === 404) {
            router.push("/dashboard");
            return null;
          }
          try {
            return JSON.parse(text);
          } catch {
            throw new Error(r.status === 500 ? "Server error loading project" : `Request failed (${r.status})`);
          }
        }
        try {
          return JSON.parse(text);
        } catch {
          throw new Error("Invalid response from server");
        }
      })
      .then((data) => {
        if (data?.project) {
          setProject(data.project.id, data.project.name, data.project.branch);
        } else if (data === null) {
          // Already redirected
        } else {
          router.push("/dashboard");
        }
      })
      .catch((err) => {
        toast({ title: "Failed to load project", description: err?.message, variant: "destructive" });
      });
  }, [session, projectId, router, setProject, toast]);

  // Load page content + elements when a page is selected
  const handlePageSelect = useCallback(async (page: DetectedPage) => {
    setSelectedPage(page);
    setSelectedElement(null);
    setElements([]);
    setPageLoading(true);

    try {
      const res = await fetch(`/api/pages?projectId=${projectId}&pageId=${page.id}`);
      const data = await res.json();
      if (data.content) {
        setFileContent(data.content);
        setElements(data.elements ?? []);
      }
    } catch {
      toast({ title: "Failed to load page", variant: "destructive" });
    } finally {
      setPageLoading(false);
    }
  }, [projectId, setFileContent, setSelectedElement, toast]);

  const handleElementSelect = useCallback((el: DetectedElement) => {
    setSelectedElement({
      xpath: el.uid,
      tagName: el.tagName,
      currentClasses: el.classes,
      filePath: selectedPage?.filePath,
      lineNumber: el.line,
    });
  }, [selectedPage, setSelectedElement]);

  const selectedUid = useEditorStore((s) => s.selectedElement?.xpath ?? null);

  // Commit to GitHub
  const handleCommit = useCallback(async () => {
    if (pendingEdits.size === 0) {
      toast({ title: "No changes to commit" });
      return;
    }
    setCommitting(true);
    try {
      const edits = Array.from(pendingEdits.values()).map((e) => ({
        filePath: e.filePath,
        newContent: e.newContent,
      }));
      const res = await fetch("/api/github/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId: projectId,
          message: "CodePolish: Update UI styles",
          edits,
        }),
      });
      const data = await res.json();
      if (data.success) {
        clearPendingEdits();
        toast({ title: "Committed to GitHub!", description: `Commit ${data.commitSha.slice(0, 7)}` });
      } else throw new Error(data.error);
    } catch (err) {
      toast({ title: "Commit failed", description: String(err), variant: "destructive" });
    } finally {
      setCommitting(false);
    }
  }, [pendingEdits, projectId, setCommitting, clearPendingEdits, toast]);

  const handleDropComponent = useCallback(
    async (targetUid: string | null, component: { type: string; defaultClasses: string; tagName: string; placeholder?: string }) => {
      if (!selectedPage?.filePath) {
        toast({ title: "Select a page first", variant: "destructive" });
        return;
      }
      const content = fileContent;
      if (!content) {
        toast({ title: "Page content not loaded", variant: "destructive" });
        return;
      }
      const { insertComponentAtRoot, insertComponentAtLine } = await import("@/lib/jsxInserter");
      const targetEl = targetUid ? elements.find((e) => e.uid === targetUid) : null;
      const result = targetEl
        ? insertComponentAtLine(content, component, targetEl.line)
        : insertComponentAtRoot(content, component);
      if (!result.success) {
        toast({ title: "Insert failed", description: "Could not find insertion point", variant: "destructive" });
        return;
      }
      addPendingEdit({
        filePath: selectedPage.filePath,
        originalContent: content,
        newContent: result.newContent,
      });
      setFileContent(result.newContent);
      refreshPreview();
      toast({ title: "Component added", description: `${component.type} inserted — commit to save` });
    },
    [selectedPage, fileContent, elements, addPendingEdit, setFileContent, refreshPreview, toast]
  );

  // Keyboard undo/redo
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
        toast({ title: "Undone" });
      }
      if ((e.metaKey || e.ctrlKey) && (e.key === "y" || (e.key === "z" && e.shiftKey))) {
        e.preventDefault();
        redo();
        toast({ title: "Redone" });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undo, redo, toast]);

  if (status === "loading" || !projectId) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0d0d0d]">
        <div className="w-8 h-8 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <DndProvider backend={HTML5Backend}>
        <div className="h-screen flex flex-col bg-[#0d0d0d] overflow-hidden">
        {/* Top Bar */}
        <CodePolishTopBar
          projectId={projectId}
          selectedPage={selectedPage}
          onCommit={handleCommit}
        />

        {/* Main layout */}
        <div className="flex-1 flex min-h-0">
          {/* Left sidebar — Pages + Components + Element Tree */}
          <div className="w-[260px] shrink-0 border-r border-white/10 flex flex-col bg-[#111]">
            <div className="flex border-b border-white/10 shrink-0">
              {[
                { id: "pages", label: "Pages" },
                { id: "components", label: "Components" },
                { id: "tree", label: "Tree" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setLeftTab(tab.id as typeof leftTab)}
                  className={`flex-1 py-2.5 text-xs font-medium transition-colors ${
                    leftTab === tab.id
                      ? "text-white border-b-2 border-emerald-500 bg-white/5"
                      : "text-gray-500 hover:text-gray-300"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="flex-1 overflow-hidden min-h-0">
              {leftTab === "pages" && (
                <PageSelector
                  projectId={projectId}
                  onPageSelect={handlePageSelect}
                  selectedPageId={selectedPage?.id}
                />
              )}
              {leftTab === "components" && <ComponentLibrary />}
              {leftTab === "tree" && (
                <ElementTree
                  elements={elements}
                  selectedUid={selectedUid}
                  onElementSelect={handleElementSelect}
                  onDropComponent={handleDropComponent}
                />
              )}
            </div>
          </div>

          {/* Center canvas */}
          <div className="flex-1 min-w-0">
            <PageCanvas
              projectId={projectId}
              page={selectedPage}
              loading={pageLoading}
              elements={elements}
              onElementSelect={handleElementSelect}
              onDropComponent={handleDropComponent}
            />
          </div>

          {/* Right inspector */}
          <div className="w-[280px] shrink-0 border-l border-white/10">
            <DesignInspector projectId={projectId} />
          </div>
        </div>
      </div>

      {/* Floating AI Chat */}
      <AIChat />
    </DndProvider>
    </ErrorBoundary>
  );
}
