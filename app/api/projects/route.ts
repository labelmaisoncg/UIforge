import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const projects = await prisma.project.findMany({
    where: { userId: session.user.id, isActive: true },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ projects });
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const { repoOwner, repoName, branch = "main", name, description } = body;

  if (!repoOwner || !repoName) {
    return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
  }

  const project = await prisma.project.upsert({
    where: {
      userId_repoOwner_repoName: {
        userId: session.user.id,
        repoOwner,
        repoName,
      },
    },
    create: {
      userId: session.user.id,
      name: name ?? `${repoOwner}/${repoName}`,
      repoOwner,
      repoName,
      branch,
      description,
    },
    update: {
      branch,
      isActive: true,
      lastSyncedAt: new Date(),
    },
  });

  return NextResponse.json({ project });
}
