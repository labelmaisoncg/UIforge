"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useDrop } from "react-dnd";
import { useEditorStore } from "@/hooks/useEditorStore";
import { DetectedPage } from "@/lib/pageScanner";
import { DetectedElement } from "@/lib/elementDetector";
import { DND_TYPE } from "@/components/ComponentLibrary";
import { buildClassesFromDimensions } from "@/lib/dimensionMapper";
import {
  Loader2, ZoomIn, ZoomOut, RotateCcw,
  Monitor, Tablet, Smartphone, RefreshCw,
  MousePointer2, Compass, Plus, ChevronDown, ChevronUp,
  AlertTriangle, CheckCircle2, Circle, Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface PageCanvasProps {
  projectId: string;
  page: DetectedPage | null;
  loading: boolean;
  elements: DetectedElement[];
  onElementSelect: (el: DetectedElement) => void;
  onDropComponent?: (targetUid: string | null, component: { type: string; defaultClasses: string; tagName: string; placeholder?: string }) => void;
}

type ViewportSize = "desktop" | "tablet" | "mobile";
type PreviewPhase = "idle" | "cloning" | "installing" | "starting" | "ready" | "error";

const VIEWPORTS: Record<ViewportSize, { width: string; label: string }> = {
  desktop: { width: "100%",  label: "Desktop" },
  tablet:  { width: "768px", label: "Tablet" },
  mobile:  { width: "375px", label: "Mobile" },
};

const STEPS: { id: PreviewPhase; label: string; description: string }[] = [
  { id: "cloning",    label: "Preparing environment", description: "Cloning repository"     },
  { id: "installing", label: "Installing packages",   description: "Setting up dependencies" },
  { id: "starting",   label: "Launching preview",     description: "Starting dev server"     },
  { id: "ready",      label: "Preview ready",         description: "Your app is live"        },
];

function phaseToIndex(phase: PreviewPhase): number {
  return STEPS.findIndex((s) => s.id === phase);
}

function ViewportIcon({ size }: { size: ViewportSize }) {
  const cls = "w-3.5 h-3.5";
  if (size === "desktop") return <Monitor className={cls} />;
  if (size === "tablet")  return <Tablet className={cls} />;
  return <Smartphone className={cls} />;
}

// ── Website skeleton shown behind the engine loader ──
function PreviewSkeleton() {
  return (
    <div className="w-full h-full bg-[#1a1a1a] overflow-hidden select-none">
      <div className="h-14 bg-[#222] border-b border-white/5 flex items-center px-6 gap-4">
        <div className="w-24 h-4 rounded-md skel" />
        <div className="flex-1" />
        <div className="flex gap-3">
          <div className="w-14 h-3 rounded skel" />
          <div className="w-14 h-3 rounded skel" />
          <div className="w-14 h-3 rounded skel" />
        </div>
        <div className="w-20 h-7 rounded-lg skel" />
      </div>
      <div className="h-56 bg-[#1e1e1e] flex flex-col items-center justify-center gap-4 px-8">
        <div className="w-1/3 h-8 rounded-lg skel" />
        <div className="w-1/2 h-4 rounded skel" />
        <div className="w-2/5 h-3 rounded skel" />
        <div className="flex gap-3 mt-3">
          <div className="w-28 h-9 rounded-lg skel" />
          <div className="w-24 h-9 rounded-lg skel opacity-50" />
        </div>
      </div>
      <div className="p-5 grid grid-cols-3 gap-4">
        {[0,1,2].map((i) => (
          <div key={i} className="bg-[#222] rounded-xl p-4 border border-white/5 space-y-3">
            <div className="w-8 h-8 rounded-lg skel" />
            <div className="w-3/4 h-3.5 rounded skel" />
            <div className="w-full h-3 rounded skel" />
            <div className="w-5/6 h-3 rounded skel" />
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Collapsible live logs panel ──
function LogsPanel({ logs }: { logs: string[] }) {
  const bottomRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useEffect(() => { if (open) bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [logs, open]);
  if (!logs.length) return null;
  return (
    <div className="w-full max-w-xs mt-3">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-1.5 text-xs text-gray-600 hover:text-gray-400 transition-colors"
      >
        {open ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        {open ? "Hide logs" : "Show logs"}
        <span className="ml-1 text-[10px] bg-white/5 px-1.5 py-0.5 rounded font-mono">{logs.length}</span>
      </button>
      {open && (
        <div className="mt-2 bg-black/60 border border-white/10 rounded-xl overflow-hidden">
          <div className="flex items-center gap-2 px-3 py-1.5 border-b border-white/5">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span className="text-[10px] text-gray-500 font-mono uppercase tracking-wider">Live logs</span>
          </div>
          <pre className="p-3 text-[10px] text-gray-400 font-mono overflow-auto max-h-32 leading-relaxed whitespace-pre-wrap">
            {logs.slice(-30).join("\n")}
            <div ref={bottomRef} />
          </pre>
        </div>
      )}
    </div>
  );
}

// ── Modern Preview Engine overlay ──
function PreviewEngine({
  phase, logs, error, pageLabel, onRetry,
}: {
  phase: PreviewPhase;
  logs: string[];
  error: string | null;
  pageLabel: string;
  onRetry: () => void;
}) {
  const currentIdx = phaseToIndex(phase);
  const progressPct = phase === "ready" ? 100 : phase === "error" ? 0 : ((currentIdx + 1) / STEPS.length) * 85;

  return (
    <div className="absolute inset-0 z-10 flex flex-col bg-[#141414]/96 rounded-xl overflow-hidden">
      {/* skeleton background */}
      <div className="absolute inset-0 opacity-[0.15] pointer-events-none"><PreviewSkeleton /></div>

      <style>{`
        .skel{background:linear-gradient(90deg,rgba(255,255,255,.03) 25%,rgba(255,255,255,.07) 50%,rgba(255,255,255,.03) 75%);background-size:200% 100%;animation:sk 2s linear infinite;}
        @keyframes sk{from{background-position:200% 0}to{background-position:-200% 0}}
      `}</style>

      <div className="relative z-10 flex flex-col items-center justify-center flex-1 px-6 pb-6 w-full">
        {phase === "error" ? (
          /* Error state */
          <div className="flex flex-col items-center gap-4 text-center">
            <div className="w-14 h-14 rounded-2xl bg-red-500/10 border border-red-500/20 flex items-center justify-center">
              <AlertTriangle className="w-7 h-7 text-red-400" />
            </div>
            <div>
              <p className="text-white font-semibold mb-1">Preview failed to start</p>
              <p className="text-gray-500 text-xs leading-relaxed max-w-[260px]">{error}</p>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-500 hover:bg-indigo-600 text-white text-sm font-semibold rounded-xl transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry
            </button>
            <LogsPanel logs={logs} />
          </div>
        ) : (
          /* Loading state */
          <div className="flex flex-col items-center gap-5 w-full max-w-[280px]">
            {/* Icon */}
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500/20 to-violet-500/20 border border-indigo-500/20 flex items-center justify-center">
              <Zap className="w-7 h-7 text-indigo-400" />
            </div>

            {/* Title */}
            <div className="text-center">
              <p className="text-white font-semibold">{STEPS[Math.max(0, currentIdx)]?.label ?? "Preparing…"}</p>
              <p className="text-gray-500 text-xs mt-0.5">{pageLabel}</p>
            </div>

            {/* Progress bar */}
            <div className="w-full">
              <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-indigo-500 to-violet-500 rounded-full transition-all duration-700 ease-out"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <p className="text-right text-[10px] text-gray-600 mt-0.5 font-mono">{Math.round(progressPct)}%</p>
            </div>

            {/* Steps */}
            <div className="w-full space-y-1.5">
              {STEPS.map((step, idx) => {
                const done    = currentIdx > idx;
                const active  = currentIdx === idx;
                const pending = currentIdx < idx;
                return (
                  <div
                    key={step.id}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all duration-300",
                      active  && "bg-indigo-500/10 border border-indigo-500/20",
                      done    && "opacity-50",
                      pending && "opacity-25"
                    )}
                  >
                    {done   ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    : active ? <Loader2 className="w-4 h-4 text-indigo-400 shrink-0 animate-spin" />
                    :          <Circle className="w-4 h-4 text-gray-600 shrink-0" />}
                    <div className="min-w-0 flex-1">
                      <p className={cn(
                        "text-xs font-medium leading-none",
                        active ? "text-white" : done ? "text-gray-400" : "text-gray-600"
                      )}>
                        {step.label}
                      </p>
                      {active && <p className="text-[10px] text-indigo-400/70 mt-0.5">{step.description}…</p>}
                    </div>
                    {active && (
                      <div className="flex gap-0.5 shrink-0">
                        {[0,1,2].map((i) => (
                          <div key={i} className="w-1 h-1 rounded-full bg-indigo-400 animate-bounce" style={{ animationDelay: `${i*150}ms` }} />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <LogsPanel logs={logs} />
          </div>
        )}
      </div>
    </div>
  );
}

// ── Main PageCanvas ────────────────────────────────────────────────────────────
export default function PageCanvas({ projectId, page, loading, elements, onElementSelect, onDropComponent }: PageCanvasProps) {
  const iframeRef  = useRef<HTMLIFrameElement>(null);
  const selectedUid = useEditorStore((s) => s.selectedElement?.xpath ?? null);

  const [{ isOver, canDrop }, dropRef] = useDrop({
    accept: DND_TYPE,
    drop: (item: { component: { type: string; defaultClasses: string; tagName: string; placeholder?: string } }) => {
      onDropComponent?.(selectedUid, item.component);
    },
    collect: (m) => ({ isOver: m.isOver(), canDrop: m.canDrop() }),
  });

  const [viewport,     setViewport]     = useState<ViewportSize>("desktop");
  const [zoom,         setZoom]         = useState(100);
  const [iframeKey,    setIframeKey]    = useState(0);
  const [iframeLoaded, setIframeLoaded] = useState(false);

  const [selectMode, setSelectModeState] = useState<"nav" | "select">(() => {
    if (typeof window === "undefined") return "nav";
    try { return sessionStorage.getItem("uiforge-select-mode") === "select" ? "select" : "nav"; } catch { return "nav"; }
  });
  const setSelectMode = useCallback((mode: "nav" | "select") => {
    setSelectModeState(mode);
    try { sessionStorage.setItem("uiforge-select-mode", mode); } catch {}
  }, []);

  const [previewUrl,   setPreviewUrl]   = useState<string | null>(null);
  const [previewPhase, setPreviewPhase] = useState<PreviewPhase>("idle");
  const [previewLogs,  setPreviewLogs]  = useState<string[]>([]);
  const [previewError, setPreviewError] = useState<string | null>(null);

  const esRef = useRef<EventSource | null>(null);

  const { setSelectedElement, selectedElement, fileContent, applyClassChange } = useEditorStore();

  /** Probe proxy until the dev server is reachable, then mark ready */
  const waitForProxy = useCallback(async (url: string, route: string): Promise<boolean> => {
    const proxyUrl = `/api/preview?url=${encodeURIComponent(url + route)}`;
    for (let i = 0; i < 10; i++) {
      if (await fetch(proxyUrl).then((r) => r.ok).catch(() => false)) return true;
      await new Promise((r) => setTimeout(r, 700));
    }
    return false;
  }, []);

  const startPreview = useCallback(async () => {
    if (!page || !projectId) return;

    // Close any existing SSE stream
    esRef.current?.close();
    esRef.current = null;

    setPreviewError(null);
    setPreviewPhase("cloning");
    setPreviewLogs([]);
    setIframeLoaded(false);

    try {
      // 1. Kick off the dev server
      const startRes  = await fetch("/api/preview/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId }),
      });
      const startData = await startRes.json().catch(() => ({}));
      if (!startRes.ok) throw new Error(startData.error || `Request failed (${startRes.status})`);

      // 2. Already ready (cached)
      if (startData.status === "ready") {
        const reachable = await waitForProxy(startData.url, page.route ?? "/");
        if (reachable) { setPreviewUrl(startData.url); setPreviewPhase("ready"); return; }
        throw new Error("Preview server is not reachable. Try retrying.");
      }

      if (startData.logs?.length) setPreviewLogs(startData.logs);

      // 3. Open SSE stream — replaces the old poll() loop
      const es = new EventSource(`/api/preview/stream?projectId=${projectId}`);
      esRef.current = es;

      es.onmessage = async (e) => {
        try {
          const data: {
            status: string;
            newLogs?: string[];
            url?: string;
            error?: string;
          } = JSON.parse(e.data);

          if (data.newLogs?.length) {
            setPreviewLogs((prev) => [...prev, ...data.newLogs!]);
          }

          if (["cloning","installing","starting"].includes(data.status)) {
            setPreviewPhase(data.status as PreviewPhase);
          }

          if (data.status === "ready" && data.url) {
            es.close();
            esRef.current = null;
            const reachable = await waitForProxy(data.url, page?.route ?? "/");
            if (reachable) {
              setPreviewUrl(data.url);
              setPreviewPhase("ready");
            } else {
              setPreviewError("Preview started but is not reachable.");
              setPreviewPhase("error");
            }
          }

          if (data.status === "error") {
            es.close();
            esRef.current = null;
            setPreviewError(data.error || "Dev server failed to start.");
            setPreviewPhase("error");
          }
        } catch {
          // ignore parse errors
        }
      };

      es.onerror = () => {
        es.close();
        esRef.current = null;
        // Only surface error if we're still loading
        setPreviewPhase((prev) => {
          if (prev !== "ready") {
            setPreviewError("Lost connection to preview stream. Try retrying.");
            return "error";
          }
          return prev;
        });
      };

    } catch (err) {
      setPreviewError(err instanceof Error ? err.message : String(err));
      setPreviewPhase("error");
    }
  }, [projectId, page, waitForProxy]);

  useEffect(() => {
    if (!page) {
      esRef.current?.close();
      esRef.current = null;
      setPreviewUrl(null);
      setPreviewPhase("idle");
      setPreviewError(null);
      setPreviewLogs([]);
      setIframeLoaded(false);
      return;
    }
    startPreview();
    return () => { esRef.current?.close(); esRef.current = null; };
  }, [page?.id, projectId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onClasses = (e: CustomEvent<{ newClasses: string }>) => {
      iframeRef.current?.contentWindow?.postMessage({ type: "PF_UPDATE_CLASSES", newClasses: e.detail?.newClasses ?? "" }, "*");
    };
    window.addEventListener("uiforge:updateClasses", onClasses as EventListener);
    return () => window.removeEventListener("uiforge:updateClasses", onClasses as EventListener);
  }, []);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== window.location.origin && e.origin !== "null") return;
      if (e.data?.type === "CP_RESIZE") {
        const { oldClasses, width, height } = e.data;
        if (!selectedElement || !fileContent || !page?.filePath || width == null || height == null) return;
        if (selectedElement.currentClasses !== oldClasses) return;
        (async () => {
          const { findLocationForClasses, replaceClassNameAtLocation } = await import("@/lib/sourceMapper");
          const { updateClassNameInSource } = await import("@/lib/tailwindParser");
          const filePath   = selectedElement.filePath ?? page.filePath;
          const newClasses = buildClassesFromDimensions(oldClasses, { width, height });
          if (newClasses === oldClasses) return;
          const loc        = findLocationForClasses(fileContent, oldClasses, selectedElement.lineNumber);
          const newContent = loc ? replaceClassNameAtLocation(fileContent, loc, newClasses) : updateClassNameInSource(fileContent, oldClasses, newClasses);
          applyClassChange(filePath, oldClasses, newClasses, newContent);
        })();
        return;
      }
      if (e.data?.type !== "ELEMENT_SELECTED") return;
      const { tagName, classes, text } = e.data;
      const safeClasses = typeof classes === "string" ? classes : "";
      const matched = elements.find((el) => el.tagName.toLowerCase() === (tagName||"div").toLowerCase() && el.classes.trim() === safeClasses.trim());
      const syn: DetectedElement = {
        uid: matched?.uid ?? `dom:${tagName}:${safeClasses.slice(0,20)}`,
        kind: matched?.kind ?? "unknown",
        label: matched?.label ?? `<${tagName}>`,
        icon: matched?.icon ?? "◻️",
        classes: safeClasses,
        line: matched?.line ?? 0,
        tagName: tagName || "div",
      };
      onElementSelect(syn);
      setSelectedElement({ xpath: syn.uid, tagName: tagName||"div", currentClasses: safeClasses, filePath: page?.filePath, lineNumber: matched?.line, innerText: text });
    };
    window.addEventListener("message", onMsg);
    return () => window.removeEventListener("message", onMsg);
  }, [page, elements, onElementSelect, setSelectedElement, selectedElement, fileContent, applyClassChange]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest("input,textarea,[contenteditable]")) return;
      if (e.key === "b" && !e.ctrlKey && !e.metaKey) { e.preventDefault(); setSelectMode("nav"); }
      if (e.key === "s" && !e.ctrlKey && !e.metaKey) { e.preventDefault(); setSelectMode("select"); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setSelectMode]);

  if (!page) {
    return (
      <div className="flex flex-col h-full bg-[#141414] items-center justify-center gap-3">
        <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center">
          <Monitor className="w-6 h-6 text-gray-600" />
        </div>
        <p className="text-gray-500 text-sm">Select a page to start the preview</p>
      </div>
    );
  }

  const vp            = VIEWPORTS[viewport];
  const route         = page.route ?? "/";
  const targetFullUrl = previewUrl ? previewUrl + route : "";
  const iframeSrc     = targetFullUrl
    ? `/api/preview?url=${encodeURIComponent(targetFullUrl)}&select=${selectMode==="select"?"1":"0"}&_=${iframeKey}`
    : "";
  const showEngine    = loading || previewPhase !== "ready" || !iframeLoaded;

  return (
    <div className="flex flex-col h-full bg-[#141414]">
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-4 py-2.5 border-b border-white/10 bg-[#111] shrink-0">
        {/* Viewport buttons */}
        <div className="flex items-center gap-0.5 bg-white/5 rounded-lg p-0.5">
          {(Object.keys(VIEWPORTS) as ViewportSize[]).map((v) => (
            <button type="button" key={v} onClick={() => setViewport(v)} title={VIEWPORTS[v].label}
              className={cn("p-1.5 rounded-md transition-colors", viewport===v ? "bg-indigo-500 text-white" : "text-gray-500 hover:text-white")}
            ><ViewportIcon size={v} /></button>
          ))}
        </div>

        {/* Mode buttons */}
        <div className="flex gap-0.5 bg-white/5 rounded-lg p-0.5">
          <button type="button" onClick={() => setSelectMode("nav")} title="Parcourir (B)"
            className={cn("flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs transition-colors", selectMode==="nav" ? "bg-indigo-500 text-white" : "text-gray-500 hover:text-white")}
          ><Compass className="w-3.5 h-3.5" /> Parcourir <kbd className="hidden sm:inline text-[10px] opacity-70">B</kbd></button>
          <button type="button" onClick={() => setSelectMode("select")} title="Sélectionner (S)"
            className={cn("flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs transition-colors", selectMode==="select" ? "bg-indigo-500 text-white" : "text-gray-500 hover:text-white")}
          >
            <MousePointer2 className="w-3.5 h-3.5" /> Sélectionner <kbd className="hidden sm:inline text-[10px] opacity-70">S</kbd>
            {selectMode==="select" && <span className="hidden sm:inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />}
          </button>
        </div>

        {/* Live status badge */}
        <div className="flex items-center gap-1.5 min-w-0">
          {previewPhase === "ready" && iframeLoaded ? (
            <span className="flex items-center gap-1 text-[11px] text-emerald-400"><div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />Live</span>
          ) : previewPhase === "error" ? (
            <span className="flex items-center gap-1 text-[11px] text-red-400"><div className="w-1.5 h-1.5 rounded-full bg-red-400" />Error</span>
          ) : previewPhase !== "idle" ? (
            <span className="flex items-center gap-1 text-[11px] text-indigo-400"><Loader2 className="w-3 h-3 animate-spin" />
              {previewPhase==="cloning"?"Preparing…":previewPhase==="installing"?"Installing…":"Starting…"}
            </span>
          ) : null}
        </div>

        <div className="flex-1" />

        <button type="button" onClick={() => setIframeKey((k)=>k+1)}
          className="p-1.5 text-gray-500 hover:text-white hover:bg-white/10 rounded-lg transition-colors" title="Refresh">
          <RefreshCw className="w-3.5 h-3.5" />
        </button>

        {/* Zoom */}
        <div className="flex items-center gap-0.5 bg-white/5 rounded-lg px-1.5 py-1">
          <button type="button" onClick={() => setZoom((z)=>Math.max(33,z-10))} className="p-0.5 text-gray-500 hover:text-white"><ZoomOut className="w-3 h-3" /></button>
          <span className="text-xs text-gray-500 w-9 text-center select-none">{zoom}%</span>
          <button type="button" onClick={() => setZoom((z)=>Math.min(150,z+10))} className="p-0.5 text-gray-500 hover:text-white"><ZoomIn className="w-3 h-3" /></button>
          <button type="button" onClick={() => setZoom(100)} className="p-0.5 text-gray-600 hover:text-white" title="Reset"><RotateCcw className="w-3 h-3" /></button>
        </div>
      </div>

      {/* Canvas */}
      <div ref={(el)=>{ dropRef(el); }} className="flex-1 overflow-auto flex items-start justify-center p-6 min-h-0 relative">
        {canDrop && (
          <div className={cn("absolute inset-6 z-20 rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-2 transition-all",
            isOver ? "border-emerald-500 bg-emerald-500/10" : "border-white/20 bg-white/5")}>
            <Plus className="w-8 h-8 text-emerald-400" />
            <p className="text-sm font-medium text-gray-300">Drop to add component</p>
            <p className="text-xs text-gray-500">Insert at selected element or end of page</p>
          </div>
        )}

        <div key={page.id} className="relative bg-white rounded-xl overflow-hidden shadow-2xl shadow-black/50 transition-all duration-300"
          style={{ width: vp.width, minWidth: viewport==="desktop"?"100%":undefined, transform: zoom!==100?`scale(${zoom/100})`:undefined, transformOrigin:"top center" }}>

          {/* Engine overlay — fades out when iframe is loaded */}
          <div className="absolute inset-0 z-10 rounded-xl overflow-hidden transition-opacity duration-500"
            style={{ opacity: showEngine ? 1 : 0, pointerEvents: showEngine ? "auto" : "none" }}>
            {loading ? (
              <div className="flex flex-col items-center justify-center h-full bg-[#141414] gap-3">
                <Loader2 className="w-7 h-7 text-indigo-400 animate-spin" />
                <p className="text-gray-400 text-sm">Loading {page.label}…</p>
              </div>
            ) : (
              <PreviewEngine
                phase={previewPhase}
                logs={previewLogs}
                error={previewError}
                pageLabel={page.label}
                onRetry={() => { setPreviewError(null); setPreviewPhase("cloning"); startPreview(); }}
              />
            )}
          </div>

          {/* Browser chrome */}
          <div className="flex items-center gap-2 px-4 py-2.5 bg-[#1e1e1e] border-b border-white/10 shrink-0">
            <div className="flex gap-1.5">
              <div className="w-3 h-3 rounded-full bg-red-500/70" />
              <div className="w-3 h-3 rounded-full bg-amber-500/70" />
              <div className="w-3 h-3 rounded-full bg-green-500/70" />
            </div>
            <div className="flex-1 bg-white/5 rounded-md px-3 py-1 text-xs text-gray-500 font-mono text-center truncate">
              {previewUrl ? previewUrl.replace(/^https?:\/\//,"") : "localhost"}{route}
            </div>
          </div>

          {/* Iframe */}
          <iframe
            ref={iframeRef}
            src={iframeSrc || undefined}
            onLoad={() => { if (iframeSrc) setIframeLoaded(true); }}
            className="w-full border-none block"
            style={{ height: viewport==="mobile"?"812px":viewport==="tablet"?"1024px":"calc(100vh - 200px)", minHeight:"600px" }}
            sandbox="allow-scripts allow-forms allow-popups"
            title={`${page.label} preview`}
          />
        </div>
      </div>
    </div>
  );
}
