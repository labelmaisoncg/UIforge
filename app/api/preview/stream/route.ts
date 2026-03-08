import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getStatus } from "@/lib/devServerManager";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return new Response("Unauthorized", { status: 401 });
  }

  const projectId = new URL(req.url).searchParams.get("projectId");
  if (!projectId) return new Response("Missing projectId", { status: 400 });

  const encoder = new TextEncoder();
  let closed = false;

  const stream = new ReadableStream({
    async start(controller) {
      const send = (data: Record<string, unknown>) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
        } catch {
          closed = true;
        }
      };

      let prevLogCount = 0;

      const tick = async () => {
        if (closed) return;
        try {
          const st = await getStatus(projectId);
          const newLogs = (st.logs ?? []).slice(prevLogCount);
          prevLogCount = st.logs?.length ?? 0;

          send({
            status: st.status,
            newLogs,
            url: (st as { url?: string }).url,
            error: (st as { error?: string }).error,
          });

          if (st.status === "ready" || st.status === "error") {
            closed = true;
            controller.close();
            return;
          }
        } catch (err) {
          send({ status: "error", error: String(err) });
          closed = true;
          controller.close();
          return;
        }
        setTimeout(tick, 600);
      };

      // Small initial delay so the start() response is already sent
      setTimeout(tick, 400);
    },
    cancel() {
      closed = true;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
      Connection: "keep-alive",
    },
  });
}
