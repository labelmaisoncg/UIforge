"use client";

import dynamic from "next/dynamic";
import { useEditorStore } from "@/hooks/useEditorStore";
import { useState, useCallback } from "react";
import { Code2, Copy, Check, ChevronDown, ChevronUp } from "lucide-react";

const MonacoEditor = dynamic(() => import("@monaco-editor/react"), { ssr: false });

export default function CodeViewer() {
  const {
    fileContent,
    selectedFile,
    fileContentLoading,
    selectedElement,
    pendingEdits,
  } = useEditorStore();

  const [collapsed, setCollapsed] = useState(false);
  const [copied, setCopied] = useState(false);

  const hasPendingEdit = selectedFile ? pendingEdits.has(selectedFile) : false;

  const handleCopy = useCallback(async () => {
    if (!fileContent) return;
    await navigator.clipboard.writeText(fileContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [fileContent]);

  // Compute highlight lines from selected element's class position
  const highlightLines = useCallback((): number[] => {
    if (!selectedElement?.currentClasses || !fileContent) return [];
    const lines = fileContent.split("\n");
    const result: number[] = [];
    lines.forEach((line, idx) => {
      if (line.includes(selectedElement.currentClasses)) {
        result.push(idx + 1);
      }
    });
    return result;
  }, [selectedElement, fileContent]);

  function editorDidMount(editor: any, monaco: any) {
    // Highlight lines with changed classes
    const lines = highlightLines();
    if (lines.length > 0) {
      editor.revealLineInCenter(lines[0]);
      editor.deltaDecorations(
        [],
        lines.map((line) => ({
          range: new monaco.Range(line, 1, line, 1),
          options: {
            isWholeLine: true,
            className: "highlighted-line",
            linesDecorationsClassName: "highlighted-line-gutter",
          },
        }))
      );
    }
  }

  return (
    <div className="flex flex-col h-full bg-[#0d0d0d] text-white">
      {/* Code viewer header */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-white/10 bg-[#111] shrink-0">
        <Code2 className="w-3.5 h-3.5 text-gray-500" />
        <span className="text-xs text-gray-400 flex-1 truncate font-mono">
          {selectedFile ?? "No file selected"}
          {hasPendingEdit && (
            <span className="ml-2 text-amber-400">● modified</span>
          )}
        </span>

        <div className="flex items-center gap-1">
          {fileContent && (
            <button
              onClick={handleCopy}
              className="p-1 text-gray-500 hover:text-white transition-colors"
              title="Copy file content"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          )}
          <button
            onClick={() => setCollapsed((c) => !c)}
            className="p-1 text-gray-500 hover:text-white transition-colors"
          >
            {collapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Monaco Editor */}
      {!collapsed && (
        <div className="flex-1 min-h-0">
          {fileContentLoading ? (
            <div className="flex items-center justify-center h-full">
              <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : !fileContent ? (
            <div className="flex items-center justify-center h-full text-gray-600 text-xs">
              Select a file to view its source code
            </div>
          ) : (
            <MonacoEditor
              height="100%"
              language={selectedFile?.endsWith(".tsx") || selectedFile?.endsWith(".jsx") ? "typescript" : "javascript"}
              theme="vs-dark"
              value={fileContent}
              onMount={editorDidMount}
              options={{
                readOnly: true,
                minimap: { enabled: false },
                fontSize: 12,
                lineHeight: 18,
                scrollBeyondLastLine: false,
                renderLineHighlight: "line",
                wordWrap: "on",
                folding: true,
                scrollbar: {
                  verticalScrollbarSize: 6,
                  horizontalScrollbarSize: 6,
                },
              }}
            />
          )}
        </div>
      )}
    </div>
  );
}
