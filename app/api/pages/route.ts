import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getRepoTree, getFileContent } from "@/lib/github";
import { detectPages, DetectedPage } from "@/lib/pageScanner";
import { detectElements } from "@/lib/elementDetector";

// Persist cache across Next.js Hot Module Replacement reloads
// (module-level Maps are reset on every HMR; globalThis survives)
const g = globalThis as typeof globalThis & {
  _pfPageCache?: Map<string, { pages: DetectedPage[]; expiresAt: number }>;
};
if (!g._pfPageCache) g._pfPageCache = new Map();
const pageCache = g._pfPageCache;
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.accessToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");
  const pageId = searchParams.get("pageId");

  if (!projectId) {
    return NextResponse.json({ error: "Missing projectId" }, { status: 400 });
  }

  const project = await prisma.project.findFirst({
    where: { id: projectId, userId: session.user.id },
  });

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  try {
    // Use cache if available and not expired
    let pages: DetectedPage[];
    let truncated = false;
    const cached = pageCache.get(projectId);

    if (cached && cached.expiresAt > Date.now()) {
      pages = cached.pages;
      console.log(`[pages] Cache hit for ${project.repoOwner}/${project.repoName} (${pages.length} pages)`);
    } else {
      const { tree, truncated: t } = await getRepoTree(
        session.accessToken,
        project.repoOwner,
        project.repoName,
        project.branch
      );
      truncated = t;

      const filePaths = tree
        .filter((i) => i.type === "blob" && i.path)
        .map((i) => i.path!);

      pages = detectPages(filePaths);
      console.log(
        `[pages] ${project.repoOwner}/${project.repoName} — ${filePaths.length} files, ${pages.length} pages detected${truncated ? " (tree truncated)" : ""}`,
        pages.map((p) => `${p.id}:${p.filePath}`)
      );

      // Store in cache
      pageCache.set(projectId, { pages, expiresAt: Date.now() + CACHE_TTL });
    }

    if (pageId) {
      const page = pages.find((p) => p.id === pageId);
      if (!page) {
        return NextResponse.json({ error: "Page not found" }, { status: 404 });
      }

      const { content, sha } = await getFileContent(
        session.accessToken,
        project.repoOwner,
        project.repoName,
        page.filePath,
        project.branch
      );

      const elements = detectElements(content);
      const normalizedPage = { ...page, route: page.route ?? (page.id === "index" ? "/" : `/${page.id}`) };
      return NextResponse.json({ page: normalizedPage, content, sha, elements });
    }

    const normalizedPages = pages.map((p) => ({
      ...p,
      route: p.route ?? (p.id === "index" ? "/" : `/${p.id}`),
    }));
    return NextResponse.json({ pages: normalizedPages, truncated });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[pages] Error:", message);
    return NextResponse.json(
      { error: "Failed to scan repository", detail: message },
      { status: 500 }
    );
  }
}

// DELETE /api/pages?projectId=xxx — invalidate cache (triggered by "Scan again")
export async function DELETE(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");
  if (projectId) pageCache.delete(projectId);
  return NextResponse.json({ ok: true });
}
