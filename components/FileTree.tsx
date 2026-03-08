"use client";

import { useState } from "react";
import { useEditorStore } from "@/hooks/useEditorStore";
import { FileNode } from "@/types";
import {
  ChevronRight,
  ChevronDown,
  File,
  Folder,
  FolderOpen,
  Search,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface FileTreeProps {
  projectId: string;
}

export default function FileTree({ projectId }: FileTreeProps) {
  const { fileTree, selectedFile, setSelectedFile, setFileTree } = useEditorStore();
  const [search, setSearch] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  async function refreshTree() {
    setRefreshing(true);
    try {
      const res = await fetch(`/api/github/files?projectId=${projectId}`);
      const data = await res.json();
      if (data.fileTree) setFileTree(data.fileTree);
    } finally {
      setRefreshing(false);
    }
  }

  function filterTree(nodes: FileNode[], query: string): FileNode[] {
    if (!query) return nodes;
    return nodes
      .map((node) => {
        if (node.type === "file") {
          return node.name.toLowerCase().includes(query.toLowerCase()) ? node : null;
        }
        const filtered = filterTree(node.children ?? [], query);
        return filtered.length > 0 ? { ...node, children: filtered } : null;
      })
      .filter(Boolean) as FileNode[];
  }

  const displayTree = search ? filterTree(fileTree, search) : fileTree;

  return (
    <div className="flex flex-col h-full bg-[#111] text-white">
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-2 border-b border-white/10">
        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Files</span>
        <button
          onClick={refreshTree}
          className="p-1 text-gray-500 hover:text-white transition-colors"
          disabled={refreshing}
        >
          <RefreshCw className={cn("w-3.5 h-3.5", refreshing && "animate-spin")} />
        </button>
      </div>

      {/* Search */}
      <div className="px-2 py-2 border-b border-white/10">
        <div className="flex items-center gap-2 bg-white/5 rounded-md px-2 py-1.5">
          <Search className="w-3.5 h-3.5 text-gray-500 shrink-0" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search files…"
            className="bg-transparent text-xs text-white placeholder-gray-500 outline-none flex-1 min-w-0"
          />
        </div>
      </div>

      {/* Tree */}
      <div className="flex-1 overflow-y-auto py-1">
        {displayTree.length === 0 ? (
          <div className="text-center py-8 text-gray-500 text-xs">
            {fileTree.length === 0 ? "Loading file tree…" : "No files found"}
          </div>
        ) : (
          displayTree.map((node) => (
            <TreeNode
              key={node.path}
              node={node}
              depth={0}
              selectedFile={selectedFile}
              onSelect={setSelectedFile}
            />
          ))
        )}
      </div>
    </div>
  );
}

function TreeNode({
  node,
  depth,
  selectedFile,
  onSelect,
}: {
  node: FileNode;
  depth: number;
  selectedFile: string | null;
  onSelect: (path: string) => void;
}) {
  const [open, setOpen] = useState(depth === 0);
  const isSelected = selectedFile === node.path;

  const isReactFile =
    node.name.endsWith(".tsx") ||
    node.name.endsWith(".jsx") ||
    node.name.endsWith(".ts") ||
    node.name.endsWith(".js");

  if (node.type === "dir") {
    return (
      <div>
        <button
          onClick={() => setOpen((o) => !o)}
          className={cn(
            "w-full flex items-center gap-1 px-2 py-[3px] text-sm text-gray-300 hover:text-white hover:bg-white/5 transition-colors",
          )}
          style={{ paddingLeft: `${depth * 12 + 8}px` }}
        >
          <span className="text-gray-500 w-3.5 h-3.5 shrink-0 flex items-center justify-center">
            {open ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
          </span>
          {open ? (
            <FolderOpen className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
          ) : (
            <Folder className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
          )}
          <span className="truncate text-xs font-medium">{node.name}</span>
        </button>
        {open &&
          node.children?.map((child) => (
            <TreeNode
              key={child.path}
              node={child}
              depth={depth + 1}
              selectedFile={selectedFile}
              onSelect={onSelect}
            />
          ))}
      </div>
    );
  }

  return (
    <button
      onClick={() => isReactFile && onSelect(node.path)}
      className={cn(
        "w-full flex items-center gap-1.5 py-[3px] text-xs transition-colors",
        isSelected
          ? "bg-indigo-500/20 text-indigo-300"
          : "text-gray-400 hover:text-white hover:bg-white/5",
        !isReactFile && "opacity-50 cursor-default"
      )}
      style={{ paddingLeft: `${depth * 12 + 8}px` }}
      disabled={!isReactFile}
      title={node.path}
    >
      <File
        className={cn(
          "w-3.5 h-3.5 shrink-0",
          isReactFile ? "text-blue-400" : "text-gray-600"
        )}
      />
      <span className="truncate">{node.name}</span>
    </button>
  );
}
