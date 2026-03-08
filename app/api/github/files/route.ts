import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getFileContent, getRepoTree } from "@/lib/github";
import { buildFileTree, filterRelevantTree } from "@/lib/reactParser";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.accessToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const projectId = searchParams.get("projectId");
  const filePath = searchParams.get("path");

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
    // If path is provided, return file content
    if (filePath) {
      const { content, sha } = await getFileContent(
        session.accessToken,
        project.repoOwner,
        project.repoName,
        filePath,
        project.branch
      );
      return NextResponse.json({ content, sha, path: filePath });
    }

    // Otherwise return the file tree
    const { tree } = await getRepoTree(
      session.accessToken,
      project.repoOwner,
      project.repoName,
      project.branch
    );

    const items = tree
      .filter((item) => item.path && item.type && item.sha)
      .map((item) => ({
        path: item.path!,
        type: item.type!,
        sha: item.sha!,
        size: item.size,
      }));

    const fileTree = buildFileTree(items);
    const filtered = filterRelevantTree(fileTree);

    // Update last synced
    await prisma.project.update({
      where: { id: projectId },
      data: { lastSyncedAt: new Date() },
    });

    return NextResponse.json({ fileTree: filtered, rawTree: items });
  } catch (err) {
    console.error("GitHub files error:", err);
    return NextResponse.json({ error: "Failed to fetch files" }, { status: 500 });
  }
}
