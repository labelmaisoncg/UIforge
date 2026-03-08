import { NextRequest } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import Anthropic from "@anthropic-ai/sdk";

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
  }

  const { messages, selectedElement, currentClasses } = await req.json();

  const systemPrompt = `You are an expert UI/UX designer and Tailwind CSS v3 specialist embedded inside UIForge, a visual code editor for React/Next.js apps.

Your role: help developers make their UI production-ready and visually stunning.

${
  selectedElement
    ? `Currently selected element: <${selectedElement.tagName}> with classes: "${currentClasses}"`
    : "No element is currently selected."
}

Guidelines:
- Be concise and actionable
- When suggesting Tailwind classes, wrap them in: \`\`\`classes
px-4 py-2 rounded-lg
\`\`\`
- Explain the "why" behind design decisions
- Reference modern design trends (glassmorphism, neumorphism, micro-interactions)
- Suggest specific Tailwind v3 utilities including JIT classes when relevant`;

  const stream = anthropic.messages.stream({
    model: "claude-opus-4-6",
    max_tokens: 1024,
    system: systemPrompt,
    messages: messages.map((m: { role: string; content: string }) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    })),
  });

  const encoder = new TextEncoder();
  const readable = new ReadableStream({
    async start(controller) {
      try {
        for await (const event of stream) {
          if (
            event.type === "content_block_delta" &&
            event.delta.type === "text_delta"
          ) {
            controller.enqueue(encoder.encode(event.delta.text));
          }
        }
      } catch (err) {
        controller.error(err);
      } finally {
        controller.close();
      }
    },
  });

  return new Response(readable, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "X-Accel-Buffering": "no",
      "Cache-Control": "no-cache, no-transform",
      "Transfer-Encoding": "chunked",
    },
  });
}
