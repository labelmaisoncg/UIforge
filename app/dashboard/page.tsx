"use client";

import Image from "next/image";
import { useSession, signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Plus, Zap, LogOut, ExternalLink, Trash2,
  GitBranch, Layers, GitCommit, Sparkles,
  BarChart3, Clock, CheckCircle2,
} from "lucide-react";
import ConnectRepoDialog from "@/components/ConnectRepoDialog";
import { formatDate } from "@/lib/utils";

interface Project {
  id: string;
  name: string;
  repoOwner: string;
  repoName: string;
  branch: string;
  description?: string;
  lastSyncedAt?: string;
  createdAt: string;
}

interface Stats {
  projects: number;
  totalEdits: number;
  committedEdits: number;
}

interface RecentEdit {
  id: string;
  filePath: string;
  description?: string;
  committed: boolean;
  createdAt: string;
  project: { name: string; repoOwner: string; repoName: string };
}

export default function DashboardPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [recentEdits, setRecentEdits] = useState<RecentEdit[]>([]);
  const [loading, setLoading] = useState(true);
  const [showConnect, setShowConnect] = useState(false);

  useEffect(() => { if (status === "unauthenticated") router.push("/"); }, [status, router]);

  useEffect(() => {
    if (!session) return;
    Promise.all([
      fetch("/api/projects").then(r => r.json()),
      fetch("/api/activity").then(r => r.json()),
    ]).then(([projectsData, activityData]) => {
      setProjects(projectsData.projects ?? []);
      setStats(activityData.stats ?? null);
      setRecentEdits(activityData.recentEdits ?? []);
    }).finally(() => setLoading(false));
  }, [session]);

  async function deleteProject(id: string) {
    if (!confirm("Remove this project?")) return;
    await fetch(`/api/projects/${id}`, { method: "DELETE" });
    setProjects(p => p.filter(x => x.id !== id));
  }

  if (status === "loading" || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a0a0a]">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      {/* Nav */}
      <nav className="border-b border-white/10 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-indigo-500 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-500/30">
              <Zap className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-lg tracking-tight">CodePolish</span>
          </div>
          <div className="flex items-center gap-4">
            {session?.user?.image && (
              <Image src={session.user.image} alt="" width={28} height={28} className="w-7 h-7 rounded-full ring-2 ring-white/10" />
            )}
            <span className="text-sm text-gray-400 hidden sm:block">{session?.user?.name}</span>
            <button
              onClick={() => signOut({ callbackUrl: "/" })}
              className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-white transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-6xl mx-auto px-6 py-10">
        {/* Welcome */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold">
              Welcome back{session?.user?.name ? `, ${session.user.name.split(" ")[0]}` : ""} 👋
            </h1>
            <p className="text-gray-500 text-sm mt-1">
              Your visual page editor for React & Next.js apps.
            </p>
          </div>
          <button
            onClick={() => setShowConnect(true)}
            className="flex items-center gap-2 bg-indigo-500 hover:bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-semibold transition-all shadow-sm shadow-indigo-500/30"
          >
            <Plus className="w-4 h-4" />
            Add project
          </button>
        </div>

        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-3 gap-4 mb-8">
            {[
              { icon: <Layers className="w-4 h-4 text-indigo-400" />, label: "Projects", value: stats.projects, bg: "bg-indigo-500/10" },
              { icon: <Sparkles className="w-4 h-4 text-violet-400" />, label: "Total edits", value: stats.totalEdits, bg: "bg-violet-500/10" },
              { icon: <CheckCircle2 className="w-4 h-4 text-emerald-400" />, label: "Committed", value: stats.committedEdits, bg: "bg-emerald-500/10" },
            ].map((s) => (
              <div key={s.label} className="bg-white/[0.04] border border-white/10 rounded-2xl p-5">
                <div className={`w-8 h-8 ${s.bg} rounded-lg flex items-center justify-center mb-3`}>
                  {s.icon}
                </div>
                <p className="text-2xl font-bold">{s.value}</p>
                <p className="text-gray-500 text-sm mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Projects */}
          <div className="lg:col-span-2">
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Projects</h2>
            {projects.length === 0 ? (
              <div
                onClick={() => setShowConnect(true)}
                className="border border-dashed border-white/15 rounded-2xl p-12 text-center cursor-pointer hover:border-indigo-500/40 hover:bg-indigo-500/5 transition-all"
              >
                <div className="w-12 h-12 bg-white/5 rounded-xl flex items-center justify-center mx-auto mb-3">
                  <Plus className="w-6 h-6 text-gray-400" />
                </div>
                <p className="text-gray-400 text-sm font-medium">Connect your first project</p>
                <p className="text-gray-600 text-xs mt-1">Link a GitHub repo to start editing visually</p>
              </div>
            ) : (
              <div className="space-y-3">
                {projects.map(project => (
                  <div
                    key={project.id}
                    className="group flex items-center gap-4 bg-white/[0.04] border border-white/10 rounded-2xl px-5 py-4 hover:border-white/20 hover:bg-white/[0.06] transition-all"
                  >
                    <div className="w-10 h-10 bg-indigo-500/15 rounded-xl flex items-center justify-center shrink-0">
                      <Layers className="w-5 h-5 text-indigo-400" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-sm truncate">{project.repoOwner}/{project.repoName}</p>
                      <p className="text-xs text-gray-500 flex items-center gap-2 mt-0.5">
                        <span className="flex items-center gap-1">
                          <GitBranch className="w-3 h-3" />{project.branch}
                        </span>
                        {project.lastSyncedAt && (
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />{formatDate(project.lastSyncedAt)}
                          </span>
                        )}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => deleteProject(project.id)}
                        className="opacity-0 group-hover:opacity-100 p-1.5 text-gray-600 hover:text-red-400 transition-all rounded-lg hover:bg-red-400/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => router.push(`/editor/${project.id}`)}
                        className="flex items-center gap-1.5 bg-indigo-500/10 hover:bg-indigo-500 border border-indigo-500/20 hover:border-transparent text-indigo-400 hover:text-white px-3 py-1.5 rounded-xl text-xs font-semibold transition-all"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Edit
                      </button>
                    </div>
                  </div>
                ))}

                <button
                  onClick={() => setShowConnect(true)}
                  className="w-full border border-dashed border-white/10 rounded-2xl py-3 text-sm text-gray-600 hover:text-gray-400 hover:border-white/20 transition-all flex items-center justify-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Add project
                </button>
              </div>
            )}
          </div>

          {/* Recent activity */}
          <div>
            <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wider mb-4">Recent Activity</h2>
            {recentEdits.length === 0 ? (
              <div className="bg-white/[0.03] border border-white/10 rounded-2xl p-6 text-center">
                <BarChart3 className="w-6 h-6 text-gray-700 mx-auto mb-2" />
                <p className="text-gray-600 text-xs">No edits yet</p>
              </div>
            ) : (
              <div className="space-y-2">
                {recentEdits.map((edit) => (
                  <div key={edit.id} className="bg-white/[0.03] border border-white/10 rounded-xl px-4 py-3">
                    <div className="flex items-start gap-2">
                      {edit.committed
                        ? <GitCommit className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        : <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />}
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-gray-300 truncate">
                          {edit.project.repoOwner}/{edit.project.repoName}
                        </p>
                        <p className="text-xs text-gray-600 truncate font-mono mt-0.5">
                          {edit.filePath.split("/").pop()}
                        </p>
                        <p className="text-xs text-gray-700 mt-0.5">
                          {formatDate(edit.createdAt)}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>

      <ConnectRepoDialog
        open={showConnect}
        onClose={() => setShowConnect(false)}
        onConnected={project => {
          setProjects(p => [project, ...p]);
          setShowConnect(false);
          router.push(`/editor/${project.id}`);
        }}
      />
    </div>
  );
}
