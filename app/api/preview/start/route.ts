import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { startProjectInBackground, getStatus } from "@/lib/devServerManager";

export async function POST(req: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!session.accessToken) {
      return NextResponse.json({ error: "GitHub token required. Reconnect your account." }, { status: 400 });
    }

    const body = await req.json().catch(() => ({}));
    const projectId = body.projectId as string | undefined;

    if (!projectId) {
      return NextResponse.json({ error: "Missing projectId" }, { status: 400 });
    }

    const project = await prisma.project.findFirst({
      where: { id: projectId, userId: session.user.id },
    });

    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const status = await getStatus(projectId);
    if (status.status === "ready") {
      return NextResponse.json({ status: "ready", url: status.url, port: status.port });
    }
    if (status.status === "cloning" || status.status === "installing" || status.status === "starting") {
      return NextResponse.json({ status: status.status, logs: status.logs });
    }

    startProjectInBackground(
      projectId,
      project.repoOwner,
      project.repoName,
      project.branch,
      session.accessToken
    );

    return NextResponse.json({ status: "starting", message: "Preview is starting..." });
  } catch (err) {
    console.error("[preview/start]", err);
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
