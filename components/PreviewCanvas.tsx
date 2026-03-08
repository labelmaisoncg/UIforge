"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useEditorStore } from "@/hooks/useEditorStore";
import { Eye, ZoomIn, ZoomOut, RotateCcw, Layers } from "lucide-react";

interface PreviewCanvasProps {
  projectId: string;
}

/**
 * Converts raw JSX/TSX source into a renderable HTML preview.
 *
 * Strategy:
 * 1. Extract all className occurrences with their position metadata
 * 2. Render a structured "element map" preview showing the real UI hierarchy
 * 3. Inject Tailwind CDN so classes render visually
 * 4. Wire click events back to parent via postMessage
 *
 * For a production version, this would be a real sandbox build (Vite/esbuild).
 * For MVP, we extract JSX structure and render it with real Tailwind classes.
 */
function buildPreviewHTML(source: string, filePath: string): string {
  // Step 1: Extract all elements with classNames
  const elements: Array<{
    tagName: string;
    classes: string;
    line: number;
    col: number;
    uid: string;
    innerText: string;
  }> = [];

  const lines = source.split("\n");
  const tagRegex = /<([a-zA-Z][a-zA-Z0-9]*)\s[^>]*className="([^"]*)"[^>]*>([^<]*)/g;
  let m: RegExpExecArray | null;

  while ((m = tagRegex.exec(source)) !== null) {
    const beforeMatch = source.slice(0, m.index);
    const lineNum = (beforeMatch.match(/\n/g) ?? []).length + 1;
    const lastNL = beforeMatch.lastIndexOf("\n");
    const col = m.index - lastNL - 1;
    const uid = `${lineNum}:${col}`;
    elements.push({
      tagName: m[1],
      classes: m[2],
      line: lineNum,
      col,
      uid,
      innerText: m[3].trim().slice(0, 60),
    });
  }

  // Step 2: Generate interactive HTML cards for each element
  const elementCards = elements
    .filter((e) => e.classes.trim().length > 0)
    .map(
      (el) => `
      <div
        class="element-card"
        data-uid="${el.uid}"
        data-classes="${el.classes.replace(/"/g, "&quot;")}"
        data-tag="${el.tagName}"
        data-line="${el.line}"
        onclick="selectElement(this)"
        onmouseenter="hoverElement(this)"
        onmouseleave="unhoverElement(this)"
      >
        <div class="element-preview">
          <${el.tagName === "div" || el.tagName === "section" || el.tagName === "main" || el.tagName === "header" || el.tagName === "nav" || el.tagName === "footer" ? el.tagName : "div"}
            class="${el.classes} element-inner"
            style="pointer-events:none;"
          >${el.innerText || `&lt;${el.tagName}&gt;`}</${el.tagName === "div" || el.tagName === "section" || el.tagName === "main" || el.tagName === "header" || el.tagName === "nav" || el.tagName === "footer" ? el.tagName : "div"}>
        </div>
        <div class="element-meta">
          <span class="element-tag">&lt;${el.tagName}&gt;</span>
          <span class="element-line">line ${el.line}</span>
          <span class="element-classes">${el.classes.split(" ").slice(0, 5).join(" ")}${el.classes.split(" ").length > 5 ? " +" + (el.classes.split(" ").length - 5) : ""}</span>
        </div>
      </div>`
    )
    .join("");

  // Step 3: Full source view with clickable className highlights
  const highlightedSource = source
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/className="([^"]*)"/g, (match, classes, offset) => {
      const beforeMatch = source.slice(0, source.indexOf(match));
      const lineNum = (beforeMatch.match(/\n/g) ?? []).length + 1;
      const lastNL = beforeMatch.lastIndexOf("\n");
      const col = source.indexOf(match) - lastNL - 1;
      const uid = `${lineNum}:${col}`;
      return `<span
        class="tw-class-span"
        data-uid="${uid}"
        data-classes="${classes.replace(/"/g, "&quot;")}"
        data-line="${lineNum}"
        onclick="selectFromSource(this)"
      >className=&quot;<span class="tw-classes-value">${classes}</span>&quot;</span>`;
    });

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<script>(function(){var w=console.warn;console.warn=function(m){if(typeof m==='string'&&m.includes('cdn.tailwindcss.com should not be used'))return;w.apply(console,arguments);};})();</script>
<script src="https://cdn.tailwindcss.com"></script>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; background: #0f0f0f; color: #e5e7eb; font-family: system-ui, -apple-system, sans-serif; }

  /* Tab system */
  .tabs { display: flex; border-bottom: 1px solid #1f2937; background: #111; }
  .tab { padding: 8px 16px; font-size: 12px; cursor: pointer; color: #6b7280; border-bottom: 2px solid transparent; transition: all 0.15s; }
  .tab.active { color: #a78bfa; border-bottom-color: #a78bfa; }
  .tab:hover:not(.active) { color: #d1d5db; }

  /* Panel */
  .panel { display: none; height: calc(100vh - 33px); overflow: auto; }
  .panel.active { display: block; }

  /* Element cards */
  .elements-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 8px; padding: 12px; }
  .element-card {
    background: #1a1a1a;
    border: 1px solid #2a2a2a;
    border-radius: 8px;
    overflow: hidden;
    cursor: pointer;
    transition: all 0.15s;
  }
  .element-card:hover { border-color: #7c3aed; background: #1e1b2e; }
  .element-card.selected { border-color: #6366f1; background: #1e1b2e; box-shadow: 0 0 0 1px #6366f1; }
  .element-preview {
    padding: 12px;
    min-height: 52px;
    display: flex;
    align-items: center;
    border-bottom: 1px solid #2a2a2a;
    overflow: hidden;
  }
  .element-inner { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .element-meta { padding: 6px 10px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .element-tag { font-family: monospace; font-size: 11px; color: #60a5fa; background: #1e3a5f; padding: 1px 5px; border-radius: 3px; }
  .element-line { font-size: 11px; color: #4b5563; }
  .element-classes { font-family: monospace; font-size: 10px; color: #a78bfa; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; max-width: 200px; }

  /* Source view */
  .source-wrap { padding: 12px 0; }
  .source-line { display: flex; min-height: 18px; }
  .source-line:hover { background: rgba(255,255,255,0.02); }
  .ln { color: #374151; font-family: monospace; font-size: 12px; width: 40px; text-align: right; padding-right: 12px; user-select: none; flex-shrink: 0; line-height: 18px; }
  .lc { font-family: 'Menlo', 'Monaco', monospace; font-size: 12px; color: #9ca3af; white-space: pre; line-height: 18px; flex: 1; }
  .tw-class-span { cursor: pointer; border-radius: 3px; padding: 0 2px; transition: background 0.1s; }
  .tw-class-span:hover { background: rgba(99,102,241,0.15); }
  .tw-class-span.selected { background: rgba(99,102,241,0.25); outline: 1px solid #6366f1; }
  .tw-classes-value { color: #a78bfa; }

  /* Empty state */
  .empty { display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; color: #4b5563; text-align: center; gap: 8px; }
  .empty svg { opacity: 0.3; }
</style>
</head>
<body>
<div class="tabs">
  <div class="tab active" onclick="switchTab('elements')">Elements (${elements.filter(e => e.classes.trim()).length})</div>
  <div class="tab" onclick="switchTab('source')">Source</div>
</div>

<div id="panel-elements" class="panel active">
  ${elements.filter(e => e.classes.trim()).length > 0
    ? `<div class="elements-grid">${elementCards}</div>`
    : `<div class="empty">
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 9h6M9 12h6M9 15h4"/></svg>
        <p style="font-size:14px;color:#6b7280">No className attributes found in this file</p>
      </div>`
  }
</div>

<div id="panel-source" class="panel">
  <div class="source-wrap">
    ${lines.map((line, i) => `
      <div class="source-line">
        <span class="ln">${i + 1}</span>
        <span class="lc">${highlightedSource.split("\n")[i] ?? ""}</span>
      </div>`).join("")}
  </div>
</div>

<script>
  let currentSelected = null;

  function switchTab(name) {
    document.querySelectorAll('.tab').forEach((t, i) => {
      t.classList.toggle('active', (i === 0 && name === 'elements') || (i === 1 && name === 'source'));
    });
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    document.getElementById('panel-' + name).classList.add('active');
  }

  function selectElement(card) {
    document.querySelectorAll('.element-card.selected').forEach(c => c.classList.remove('selected'));
    card.classList.add('selected');
    currentSelected = card;
    postSelection({
      classes: card.dataset.classes,
      tagName: card.dataset.tag,
      line: parseInt(card.dataset.line),
      uid: card.dataset.uid,
    });
  }

  function selectFromSource(span) {
    document.querySelectorAll('.tw-class-span.selected').forEach(s => s.classList.remove('selected'));
    span.classList.add('selected');
    postSelection({
      classes: span.dataset.classes,
      tagName: 'element',
      line: parseInt(span.dataset.line),
      uid: span.dataset.uid,
    });
  }

  function hoverElement(card) {
    if (!card.classList.contains('selected')) {
      card.style.borderColor = '#7c3aed';
    }
  }

  function unhoverElement(card) {
    if (!card.classList.contains('selected')) {
      card.style.borderColor = '';
    }
  }

  function postSelection(data) {
    window.parent.postMessage({ type: 'ELEMENT_SELECTED', ...data }, '*');
  }
</script>
</body>
</html>`;
}

export default function PreviewCanvas({ projectId }: PreviewCanvasProps) {
  const {
    selectedFile,
    fileContent,
    fileContentLoading,
    selectedElement,
    setSelectedElement,
    previewKey,
  } = useEditorStore();

  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [zoom, setZoom] = useState(100);

  // Listen for messages from the iframe
  useEffect(() => {
    function handleMessage(e: MessageEvent) {
      // Only accept messages from our srcdoc iframe (origin "null") or same-origin
      if (e.origin !== "null" && e.origin !== window.location.origin) return;
      if (e.data?.type === "ELEMENT_SELECTED") {
        setSelectedElement({
          xpath: e.data.uid ?? e.data.classes,
          tagName: e.data.tagName ?? "element",
          currentClasses: e.data.classes ?? "",
          filePath: selectedFile ?? undefined,
          lineNumber: e.data.line,
        });
      }
    }
    window.addEventListener("message", handleMessage);
    return () => window.removeEventListener("message", handleMessage);
  }, [selectedFile, setSelectedElement]);

  // Rebuild preview when file changes
  useEffect(() => {
    if (!iframeRef.current || !fileContent || !selectedFile) return;
    const html = buildPreviewHTML(fileContent, selectedFile);
    iframeRef.current.srcdoc = html;
  }, [fileContent, selectedFile, previewKey]);

  return (
    <div className="flex flex-col h-full bg-[#0f0f0f]">
      {/* Toolbar */}
      <div className="flex items-center gap-2 px-3 py-2 border-b border-white/10 bg-[#111] shrink-0">
        <Layers className="w-3.5 h-3.5 text-gray-500" />
        <span className="text-xs text-gray-400 flex-1 truncate">
          {selectedElement
            ? <span><span className="text-indigo-300 font-mono">&lt;{selectedElement.tagName}&gt;</span> selected — line {selectedElement.lineNumber ?? "?"}</span>
            : selectedFile
            ? "Click an element to inspect it"
            : "Select a file from the tree"}
        </span>

        <div className="flex items-center gap-1 bg-white/5 rounded-lg px-1">
          <button onClick={() => setZoom(z => Math.max(50, z - 10))} className="p-1 text-gray-400 hover:text-white">
            <ZoomOut className="w-3 h-3" />
          </button>
          <span className="text-xs text-gray-400 w-9 text-center">{zoom}%</span>
          <button onClick={() => setZoom(z => Math.min(150, z + 10))} className="p-1 text-gray-400 hover:text-white">
            <ZoomIn className="w-3 h-3" />
          </button>
          <button onClick={() => setZoom(100)} className="p-1 text-gray-500 hover:text-white">
            <RotateCcw className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Canvas */}
      <div className="flex-1 overflow-hidden relative">
        {!selectedFile ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-8">
            <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center mb-4">
              <Eye className="w-8 h-8 text-gray-600" />
            </div>
            <p className="text-gray-400 text-sm font-medium mb-1">No file selected</p>
            <p className="text-gray-600 text-xs max-w-xs">
              Pick a .tsx or .jsx file from the file tree to preview its elements
            </p>
          </div>
        ) : fileContentLoading ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : !fileContent ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <p className="text-gray-500 text-sm">Failed to load file</p>
          </div>
        ) : (
          <iframe
            ref={iframeRef}
            className="w-full h-full border-none"
            style={{
              transform: zoom !== 100 ? `scale(${zoom / 100})` : undefined,
              transformOrigin: "top left",
              width: zoom !== 100 ? `${10000 / zoom}%` : "100%",
              height: zoom !== 100 ? `${10000 / zoom}%` : "100%",
            }}
            sandbox="allow-scripts"
            title="Component Preview"
          />
        )}
      </div>
    </div>
  );
}
