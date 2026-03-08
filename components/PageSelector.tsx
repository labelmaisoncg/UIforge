"use client";

import { useEffect, useRef, useState } from "react";
import { DetectedPage } from "@/lib/pageScanner";
import { Loader2, RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";

interface PageSelectorProps {
  projectId: string;
  onPageSelect: (page: DetectedPage) => void;
  selectedPageId?: string;
}

export default function PageSelector({ projectId, onPageSelect, selectedPageId }: PageSelectorProps) {
  const [pages, setPages] = useState<DetectedPage[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [truncated, setTruncated] = useState(false);
  const autoLaunched = useRef(false); // prevent double auto-launch

  async function fetchPages(isRefresh = false) {
    if (isRefresh) {
      setRefreshing(true);
      await fetch(`/api/pages?projectId=${projectId}`, { method: "DELETE" }).catch(() => {});
    } else {
      setLoading(true);
    }
    setError(null);
    try {
      const res = await fetch(`/api/pages?projectId=${projectId}`);
      const data = await res.json();
      if (data.error) {
        setError(data.detail ?? data.error);
        setPages([]);
      } else {
        const detected: DetectedPage[] = data.pages ?? [];
        setPages(detected);
        setTruncated(data.truncated ?? false);
        // Auto-launch once: select the homepage (or first page) on initial load
        if (!isRefresh && detected.length > 0 && !autoLaunched.current) {
          autoLaunched.current = true;
          const homepage = detected.find((p) => p.id === "index") ?? detected[0];
          onPageSelect(homepage);
        }
      }
    } catch {
      setError("Network error — check your connection");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    autoLaunched.current = false;
    fetchPages();
  }, [projectId]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="flex flex-col h-full bg-[#111]">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-widest">Pages</span>
        <button
          onClick={() => fetchPages(true)}
          className="p-1 text-gray-500 hover:text-white transition-colors"
          disabled={refreshing}
        >
          <RefreshCw className={cn("w-3.5 h-3.5", refreshing && "animate-spin")} />
        </button>
      </div>

      {/* Pages list */}
      <div className="flex-1 overflow-y-auto py-2 px-2">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />
          </div>
        ) : error ? (
          <div className="px-4 py-8 text-center space-y-2">
            <p className="text-red-400 text-xs font-semibold">Error loading pages</p>
            <p className="text-gray-600 text-xs font-mono break-all">{error}</p>
            <button onClick={() => fetchPages(true)} className="text-xs text-indigo-400 hover:underline mt-2">
              Retry
            </button>
          </div>
        ) : pages.length === 0 ? (
          <div className="text-center py-10 px-4 space-y-2">
            <p className="text-gray-400 text-xs font-semibold">No pages detected</p>
            <p className="text-gray-600 text-xs leading-relaxed">
              Supported: Next.js (app/ or pages/), Remix (routes/), React (views/ or screens/)
            </p>
            <button onClick={() => fetchPages(true)} className="text-xs text-indigo-400 hover:underline mt-1">
              Scan again
            </button>
          </div>
        ) : (
          <div className="space-y-1">
            {truncated && (
              <div className="mx-1 mb-2 px-3 py-1.5 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                <p className="text-amber-400 text-xs">Large repo — some pages may be missing. Use Scan again.</p>
              </div>
            )}
            {pages.map((page) => (
              <button
                key={page.id}
                onClick={() => onPageSelect(page)}
                className={cn(
                  "w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-all",
                  selectedPageId === page.id
                    ? "bg-indigo-500/20 border border-indigo-500/30 text-white"
                    : "text-gray-300 hover:bg-white/5 hover:text-white border border-transparent"
                )}
              >
                <span className="text-lg leading-none">{page.icon}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{page.label}</p>
                  <p className="text-xs text-gray-600 truncate mt-0.5">
                    {page.framework === "nextjs-app" ? "App Router" : page.framework === "nextjs-pages" ? "Pages Router" : "React"}
                  </p>
                </div>
                {selectedPageId === page.id && (
                  <div className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0" />
                )}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
