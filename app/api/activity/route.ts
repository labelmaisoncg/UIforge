import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [projects, recentEdits] = await Promise.all([
    prisma.project.findMany({
      where: { userId: session.user.id, isActive: true },
    }),
    prisma.edit.findMany({
      where: {
        project: { userId: session.user.id },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { project: { select: { name: true, repoOwner: true, repoName: true } } },
    }),
  ]);

  const totalEdits = await prisma.edit.count({
    where: { project: { userId: session.user.id } },
  });

  const committedEdits = await prisma.edit.count({
    where: { project: { userId: session.user.id }, committed: true },
  });

  return NextResponse.json({
    stats: {
      projects: projects.length,
      totalEdits,
      committedEdits,
    },
    recentEdits,
  });
}
