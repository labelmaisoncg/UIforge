"use client";

import { useState, useEffect } from "react";
import { X, Search, GitBranch, Github, Loader2, Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface Repo {
  id: number;
  name: string;
  fullName: string;
  owner: string;
  description?: string;
  private: boolean;
  defaultBranch: string;
  language?: string;
}

interface ConnectRepoDialogProps {
  open: boolean;
  onClose: () => void;
  onConnected: (project: any) => void;
}

export default function ConnectRepoDialog({ open, onClose, onConnected }: ConnectRepoDialogProps) {
  const [repos, setRepos] = useState<Repo[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Repo | null>(null);
  const [branches, setBranches] = useState<string[]>([]);
  const [branch, setBranch] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [loadingBranches, setLoadingBranches] = useState(false);

  useEffect(() => {
    if (open && repos.length === 0) {
      fetchRepos();
    }
  }, [open, repos.length]);

  useEffect(() => {
    if (selected) fetchBranches(selected);
  }, [selected]);

  async function fetchRepos() {
    setLoading(true);
    try {
      const res = await fetch("/api/github/repos");
      const data = await res.json();
      setRepos(data.repos ?? []);
    } finally {
      setLoading(false);
    }
  }

  async function fetchBranches(repo: Repo) {
    setLoadingBranches(true);
    setBranches([]);
    setBranch(repo.defaultBranch);
    try {
      const res = await fetch(`/api/github/branches?owner=${repo.owner}&repo=${repo.name}`);
      const data = await res.json();
      setBranches(data.branches ?? [repo.defaultBranch]);
    } finally {
      setLoadingBranches(false);
    }
  }

  async function handleConnect() {
    if (!selected) return;
    setConnecting(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          repoOwner: selected.owner,
          repoName: selected.name,
          branch: branch || selected.defaultBranch,
          name: selected.fullName,
          description: selected.description,
        }),
      });
      const data = await res.json();
      if (data.project) {
        onConnected(data.project);
        setSelected(null);
        setSearch("");
      }
    } finally {
      setConnecting(false);
    }
  }

  const filtered = repos.filter(
    (r) =>
      r.name.toLowerCase().includes(search.toLowerCase()) ||
      r.fullName.toLowerCase().includes(search.toLowerCase())
  );

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-[#1a1a1a] border border-white/15 rounded-2xl w-full max-w-lg shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div>
            <h2 className="font-semibold text-white">Connect Repository</h2>
            <p className="text-xs text-gray-400 mt-0.5">Choose a React/Next.js repo to edit</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search */}
        <div className="px-6 py-3 border-b border-white/10">
          <div className="flex items-center gap-2 bg-white/5 border border-white/10 rounded-lg px-3 py-2">
            <Search className="w-4 h-4 text-gray-500 shrink-0" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search repositories…"
              className="bg-transparent text-sm text-white placeholder-gray-500 outline-none flex-1"
              autoFocus
            />
          </div>
        </div>

        {/* Repo list */}
        <div className="max-h-64 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 text-indigo-400 animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-8 text-center text-gray-500 text-sm">No repositories found</div>
          ) : (
            filtered.map((repo) => (
              <button
                key={repo.id}
                onClick={() => setSelected(repo)}
                className={cn(
                  "w-full flex items-center gap-3 px-6 py-3 text-left hover:bg-white/5 transition-colors",
                  selected?.id === repo.id && "bg-indigo-500/10 border-r-2 border-indigo-500"
                )}
              >
                <Github className="w-4 h-4 text-gray-400 shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-white truncate">{repo.fullName}</span>
                    {repo.private && (
                      <span className="text-xs bg-white/10 text-gray-400 px-1.5 py-0.5 rounded shrink-0">
                        private
                      </span>
                    )}
                    {repo.language && (
                      <span className="text-xs text-gray-500 shrink-0">{repo.language}</span>
                    )}
                  </div>
                  {repo.description && (
                    <p className="text-xs text-gray-500 truncate mt-0.5">{repo.description}</p>
                  )}
                </div>
                {selected?.id === repo.id && (
                  <Check className="w-4 h-4 text-indigo-400 shrink-0" />
                )}
              </button>
            ))
          )}
        </div>

        {/* Branch selector + connect */}
        {selected && (
          <div className="px-6 py-4 border-t border-white/10 space-y-3">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2 text-sm text-gray-400">
                <GitBranch className="w-4 h-4" />
                Branch:
              </div>
              {loadingBranches ? (
                <Loader2 className="w-4 h-4 animate-spin text-gray-500" />
              ) : (
                <select
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  className="flex-1 bg-white/5 border border-white/10 rounded-lg text-sm text-white px-3 py-1.5 outline-none focus:border-indigo-500"
                >
                  {branches.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <button
              onClick={handleConnect}
              disabled={connecting}
              className="w-full flex items-center justify-center gap-2 bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
            >
              {connecting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Github className="w-4 h-4" />
              )}
              Connect {selected.fullName}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
