"use client";

import { useEffect } from "react";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import Link from "next/link";

export default function EditorError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("[EditorError]", error);
  }, [error]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-6 p-8 bg-[#0d0d0d]">
      <div className="flex flex-col items-center gap-4 max-w-md text-center">
        <AlertTriangle className="w-16 h-16 text-red-500" />
        <h1 className="text-xl font-semibold text-white">Editor failed to load</h1>
        <p className="text-sm text-gray-400">
          {error.message || "Something went wrong while loading the editor."}
        </p>
      </div>
      <div className="flex gap-3">
        <button
          onClick={reset}
          className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors"
        >
          <RefreshCw className="w-4 h-4" />
          Try again
        </button>
        <Link
          href="/dashboard"
          className="flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-gray-300 hover:text-white bg-white/10 hover:bg-white/15 rounded-lg transition-colors"
        >
          <Home className="w-4 h-4" />
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
