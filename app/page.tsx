"use client";

import { signIn, useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Github, Zap, Code2, Eye, GitCommit, Sparkles } from "lucide-react";

export default function LandingPage() {
  const { data: session, status } = useSession();
  const router = useRouter();

  useEffect(() => {
    if (session) router.push("/dashboard");
  }, [session, router]);

  if (status === "loading") {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0a0a0a]">
        <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-white">
      {/* Nav */}
      <nav className="border-b border-white/10 px-6 py-4 flex items-center justify-between max-w-7xl mx-auto">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-indigo-500 rounded-lg flex items-center justify-center">
            <Zap className="w-5 h-5 text-white" />
          </div>
          <span className="font-bold text-xl">CodePolish</span>
        </div>
        <button
          onClick={() => signIn("github")}
          className="flex items-center gap-2 bg-white text-black px-4 py-2 rounded-lg text-sm font-medium hover:bg-gray-100 transition-colors"
        >
          <Github className="w-4 h-4" />
          Sign in with GitHub
        </button>
      </nav>

      {/* Hero */}
      <main className="max-w-5xl mx-auto px-6 pt-24 pb-16 text-center">
        <div className="inline-flex items-center gap-2 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-sm px-3 py-1.5 rounded-full mb-8">
          <Sparkles className="w-3.5 h-3.5" />
          Visual UI editing for AI-generated dashboards
        </div>

        <h1 className="text-5xl sm:text-6xl font-bold leading-tight mb-6">
          Edit Tailwind UI
          <br />
          <span className="text-indigo-400">visually, not manually</span>
        </h1>

        <p className="text-lg text-gray-400 max-w-2xl mx-auto mb-12">
          Connect your GitHub repo, click any element, tweak spacing/colors/typography in a
          Figma-style panel — and CodePolish writes the Tailwind classes directly into your codebase.
        </p>

        <button
          onClick={() => signIn("github")}
          className="inline-flex items-center gap-3 bg-indigo-500 hover:bg-indigo-600 text-white px-8 py-4 rounded-xl text-lg font-semibold transition-colors shadow-lg shadow-indigo-500/25"
        >
          <Github className="w-5 h-5" />
          Connect GitHub & Start Editing
        </button>

        {/* Features */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-24 text-left">
          {[
            {
              icon: <Eye className="w-5 h-5 text-indigo-400" />,
              title: "Live Preview",
              desc: "See your changes in a sandboxed iframe as you edit. What you see is what gets committed.",
            },
            {
              icon: <Code2 className="w-5 h-5 text-indigo-400" />,
              title: "Safe Code Edits",
              desc: "CodePolish only touches className attributes. Your hooks, API calls, and logic are never modified.",
            },
            {
              icon: <GitCommit className="w-5 h-5 text-indigo-400" />,
              title: "Direct Commits",
              desc: "Push polished Tailwind classes straight to your repo with a single click. Full git history.",
            },
          ].map((f) => (
            <div
              key={f.title}
              className="bg-white/5 border border-white/10 rounded-xl p-6 hover:bg-white/8 transition-colors"
            >
              <div className="w-10 h-10 bg-indigo-500/10 rounded-lg flex items-center justify-center mb-4">
                {f.icon}
              </div>
              <h3 className="font-semibold text-white mb-2">{f.title}</h3>
              <p className="text-sm text-gray-400 leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>

        {/* Code comparison */}
        <div className="mt-24 bg-white/5 border border-white/10 rounded-2xl p-8 text-left">
          <p className="text-sm text-gray-500 uppercase tracking-wider mb-6 font-medium">AI Improve UI</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div>
              <p className="text-xs text-red-400 mb-2 font-mono">Before</p>
              <div className="bg-[#1a1a1a] rounded-lg p-4 font-mono text-sm text-gray-300">
                <span className="text-gray-500">className=</span>
                <span className="text-green-400">&quot;p-2 bg-blue-500&quot;</span>
              </div>
            </div>
            <div>
              <p className="text-xs text-green-400 mb-2 font-mono">After (AI Enhanced)</p>
              <div className="bg-[#1a1a1a] rounded-lg p-4 font-mono text-sm text-gray-300">
                <span className="text-gray-500">className=</span>
                <span className="text-green-400">
                  &quot;px-4 py-2 rounded-lg bg-blue-600<br />
                  &nbsp;hover:bg-blue-700 shadow-sm transition&quot;
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
