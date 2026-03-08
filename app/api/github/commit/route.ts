import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { commitMultipleFiles, getFileContent } from "@/lib/github";
import { prisma } from "@/lib/db";

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.accessToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { projectId, message, edits } = body as {
    projectId: string;
    message: string;
    edits: Array<{ filePath: string; newContent: string }>;
  };

  if (!projectId || !edits?.length) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const project = await prisma.project.findFirst({
    where: { id: projectId, userId: session.user.id },
  });

  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  try {
    // Fetch current SHAs for all files
    const filesWithSha = await Promise.all(
      edits.map(async (edit) => {
        const { content: originalContent, sha } = await getFileContent(
          session.accessToken!,
          project.repoOwner,
          project.repoName,
          edit.filePath,
          project.branch
        );
        return {
          path: edit.filePath,
          content: edit.newContent,
          sha,
          originalContent,
        };
      })
    );

    const commitSha = await commitMultipleFiles(
      session.accessToken,
      project.repoOwner,
      project.repoName,
      project.branch,
      message || "CodePolish: Update Tailwind styles",
      filesWithSha
    );

    // Record edits in DB
    await prisma.edit.createMany({
      data: filesWithSha.map((f) => ({
        projectId,
        filePath: f.path,
        originalContent: f.originalContent,
        newContent: f.content,
        description: message,
        committed: true,
        commitSha,
      })),
    });

    return NextResponse.json({ success: true, commitSha });
  } catch (err) {
    console.error("Commit error:", err);
    return NextResponse.json({ error: "Failed to commit changes" }, { status: 500 });
  }
}
